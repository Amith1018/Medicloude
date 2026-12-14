from datetime import date, time
from django.db import transaction
from django.utils import timezone
from apps.appointments.models import Appointment, Consultation
from apps.departments.models import Department
from apps.doctors.models import Doctor
from apps.notifications.services import AuditService
from apps.patients.services import PatientService
from common.utils import LambdaDispatcher


def _parse_date(val) -> date:
    if isinstance(val, date):
        return val
    return date.fromisoformat(str(val))


def _parse_time(val) -> time:
    if isinstance(val, time):
        return val
    parts = str(val).strip().split(":")
    return time(int(parts[0]), int(parts[1]))


def serialize_appointment(appt: Appointment, include_consultation: bool = False) -> dict:
    data = {
        "id": appt.id,
        "hospital_id": appt.hospital_id,
        "hospital_name": appt.hospital.name if appt.hospital else None,
        "patient_id": appt.patient_id,
        "patient_name": appt.patient.full_name,
        "patient_mrn": appt.patient.mrn,
        "doctor_id": appt.doctor_id,
        "doctor_name": appt.doctor.user.full_name,
        "department_id": appt.department_id,
        "department_name": appt.department.name if appt.department else None,
        "appointment_date": appt.appointment_date.isoformat(),
        "start_time": appt.start_time.strftime("%H:%M"),
        "end_time": appt.end_time.strftime("%H:%M"),
        "status": appt.status,
        "reason": appt.reason,
        "cancellation_reason": appt.cancellation_reason,
        "created_at": appt.created_at.isoformat(),
    }
    if include_consultation and hasattr(appt, "consultation"):
        c = appt.consultation
        data["consultation"] = {
            "id": c.id,
            "chief_complaint": c.chief_complaint,
            "clinical_notes": c.clinical_notes,
            "diagnosis": c.diagnosis,
            "vitals": c.vitals_json or {},
            "follow_up_date": c.follow_up_date.isoformat() if c.follow_up_date else None,
            "created_at": c.created_at.isoformat(),
        }
    return data


class AppointmentService:
    @staticmethod
    def check_slot_availability(
        hospital_id: int,
        doctor_id: int,
        appt_date: date,
        start_t: time,
        end_t: time,
        exclude_appt_id: int | None = None,
        for_update: bool = False,
    ) -> bool:
        if start_t >= end_t:
            raise ValueError("Appointment end_time must be after start_time")

        qs = Appointment.objects.filter(
            hospital_id=hospital_id,
            doctor_id=doctor_id,
            appointment_date=appt_date,
            is_deleted=False,
            start_time__lt=end_t,
            end_time__gt=start_t,
        ).exclude(status="CANCELLED")
        if exclude_appt_id:
            qs = qs.exclude(id=exclude_appt_id)
        if for_update:
            qs = qs.select_for_update()
        return not qs.exists()

    @staticmethod
    @transaction.atomic
    def book_appointment(hospital_id: int, actor_user, actor_role: str, data: dict) -> Appointment:
        patient = PatientService.verify_patient_in_hospital(int(data["patient_id"]), hospital_id)
        doctor = (
            Doctor.objects.select_for_update()
            .select_related("user")
            .filter(id=int(data["doctor_id"]), hospital_id=hospital_id, is_deleted=False)
            .first()
        )
        if not doctor:
            raise ValueError("Doctor not found in this hospital")
        if not doctor.is_available:
            raise ValueError("Doctor is currently unavailable for booking")

        department_id = data.get("department_id") or doctor.department_id
        if department_id:
            if not Department.objects.filter(id=int(department_id), hospital_id=hospital_id, is_deleted=False).exists():
                raise ValueError("Department does not belong to this hospital")

        appt_date = _parse_date(data["appointment_date"])
        start_t = _parse_time(data["start_time"])
        end_t = _parse_time(data["end_time"])

        if not AppointmentService.check_slot_availability(
            hospital_id, doctor.id, appt_date, start_t, end_t, for_update=True
        ):
            raise ValueError("Selected time slot is already booked for this doctor")

        appt = Appointment.objects.create(
            hospital_id=hospital_id,
            patient=patient,
            doctor=doctor,
            department_id=department_id,
            appointment_date=appt_date,
            start_time=start_t,
            end_time=end_t,
            status="SCHEDULED",
            reason=data.get("reason"),
            booked_by_user=actor_user,
        )

        if patient.email:
            LambdaDispatcher.send_email(
                template="appointment_confirmation",
                recipient=patient.email,
                subject="MediCloude Appointment Confirmation",
                variables={
                    "patient_name": patient.full_name,
                    "doctor_name": doctor.user.full_name,
                    "appointment_date": appt_date.isoformat(),
                    "start_time": start_t.strftime("%H:%M"),
                },
            )
        if patient.user_id:
            LambdaDispatcher.send_operational_event(
                event_type="APPOINTMENT_BOOKED",
                hospital_id=hospital_id,
                user_id=patient.user_id,
                title="Appointment Confirmed",
                message=f"Appointment scheduled on {appt_date.isoformat()} at {start_t.strftime('%H:%M')}.",
                idempotency_key=f"appt-booked-{appt.id}",
                metadata={"appointment_id": appt.id},
            )

        AuditService.log(
            action="BOOK_APPOINTMENT",
            resource_type="APPOINTMENT",
            resource_id=appt.id,
            hospital_id=hospital_id,
            actor_user=actor_user,
            actor_role=actor_role,
        )
        return appt

    @staticmethod
    @transaction.atomic
    def reschedule_appointment(hospital_id: int, appt_id: int, actor_user, actor_role: str, new_date, new_start, new_end) -> Appointment:
        appt = Appointment.objects.select_for_update().filter(id=appt_id, hospital_id=hospital_id, is_deleted=False).first()
        if not appt:
            raise ValueError("Appointment not found")
        if appt.status in {"COMPLETED", "CANCELLED"}:
            raise ValueError("Cannot reschedule a completed or cancelled appointment")

        appt_date = _parse_date(new_date)
        start_t = _parse_time(new_start)
        end_t = _parse_time(new_end)

        if not AppointmentService.check_slot_availability(
            hospital_id, appt.doctor_id, appt_date, start_t, end_t, exclude_appt_id=appt.id, for_update=True
        ):
            raise ValueError("Selected time slot is already booked")

        appt.appointment_date = appt_date
        appt.start_time = start_t
        appt.end_time = end_t
        appt.status = "RESCHEDULED"
        appt.save()

        AuditService.log(
            action="RESCHEDULE_APPOINTMENT",
            resource_type="APPOINTMENT",
            resource_id=appt.id,
            hospital_id=hospital_id,
            actor_user=actor_user,
            actor_role=actor_role,
        )
        return appt

    @staticmethod
    @transaction.atomic
    def update_status(hospital_id: int, appt_id: int, new_status: str, actor_user, actor_role: str, cancellation_reason: str | None = None) -> Appointment:
        valid = {"SCHEDULED", "CHECKED_IN", "IN_PROGRESS", "COMPLETED", "CANCELLED", "NO_SHOW"}
        if new_status not in valid:
            raise ValueError("Invalid appointment status")
        appt = Appointment.objects.select_related("patient").filter(id=appt_id, hospital_id=hospital_id, is_deleted=False).first()
        if not appt:
            raise ValueError("Appointment not found")
        appt.status = new_status
        if new_status == "CANCELLED" and cancellation_reason:
            appt.cancellation_reason = cancellation_reason
        appt.save()

        if new_status == "CANCELLED" and appt.patient.email:
            LambdaDispatcher.send_email(
                template="appointment_cancellation",
                recipient=appt.patient.email,
                subject="MediCloude Appointment Cancelled",
                variables={
                    "patient_name": appt.patient.full_name,
                    "appointment_date": appt.appointment_date.isoformat(),
                    "reason": cancellation_reason or "Cancelled by clinic",
                },
            )
        if appt.patient.user_id:
            LambdaDispatcher.send_operational_event(
                event_type=f"APPOINTMENT_{new_status}",
                hospital_id=hospital_id,
                user_id=appt.patient.user_id,
                title=f"Appointment {new_status.replace('_', ' ').title()}",
                message=f"Appointment #{appt.id} status updated to {new_status}.",
                idempotency_key=f"appt-status-{appt.id}-{new_status}-{int(timezone.now().timestamp())}",
                metadata={"appointment_id": appt.id, "status": new_status},
            )
        AuditService.log(
            action="UPDATE_APPOINTMENT_STATUS",
            resource_type="APPOINTMENT",
            resource_id=appt.id,
            hospital_id=hospital_id,
            actor_user=actor_user,
            actor_role=actor_role,
            details={"status": new_status},
        )
        return appt

    @staticmethod
    @transaction.atomic
    def upsert_consultation(hospital_id: int, appt_id: int, doctor: Doctor, actor_user, data: dict) -> Consultation:
        appt = Appointment.objects.filter(id=appt_id, hospital_id=hospital_id, is_deleted=False).first()
        if not appt:
            raise ValueError("Appointment not found")
        if appt.doctor_id != doctor.id:
            raise PermissionError("Only the assigned doctor can document this consultation")

        consultation, _ = Consultation.objects.get_or_create(
            appointment=appt,
            defaults={
                "hospital_id": hospital_id,
                "patient_id": appt.patient_id,
                "doctor_id": doctor.id,
            },
        )
        if "chief_complaint" in data:
            consultation.chief_complaint = data["chief_complaint"]
        if "clinical_notes" in data:
            consultation.clinical_notes = data["clinical_notes"]
        if "diagnosis" in data:
            consultation.diagnosis = data["diagnosis"]
        if "vitals" in data:
            consultation.vitals_json = data["vitals"] or {}
        if data.get("follow_up_date"):
            consultation.follow_up_date = _parse_date(data["follow_up_date"])
        consultation.save()

        if data.get("complete_appointment", True):
            appt.status = "COMPLETED"
            appt.save(update_fields=["status"])

        AuditService.log(
            action="SAVE_CONSULTATION",
            resource_type="CONSULTATION",
            resource_id=consultation.id,
            hospital_id=hospital_id,
            actor_user=actor_user,
            actor_role="DOCTOR",
        )
        return consultation
