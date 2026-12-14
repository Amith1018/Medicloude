from datetime import date
from django.utils import timezone
from rest_framework import serializers
from rest_framework.views import APIView

from apps.appointments.models import Appointment
from apps.appointments.services import AppointmentService, _parse_date, _parse_time, serialize_appointment
from apps.doctors.models import Doctor
from apps.hospitals.models import Hospital
from apps.patients.models import Patient
from apps.patients.services import PatientService
from common.pagination import MediCloudePagination
from common.permissions import get_active_hospital_id, get_active_role, require_roles
from common.utils import api_error, api_success


class AppointmentBookSerializer(serializers.Serializer):
    patient_id = serializers.IntegerField()
    hospital_id = serializers.IntegerField(required=False, allow_null=True)
    doctor_id = serializers.IntegerField()
    department_id = serializers.IntegerField(required=False, allow_null=True)
    appointment_date = serializers.DateField()
    start_time = serializers.CharField()
    end_time = serializers.CharField()
    reason = serializers.CharField(required=False, allow_blank=True, allow_null=True)


class AppointmentListCreateView(APIView):
    allow_no_hospital_for_patient = True
    permission_classes = [require_roles("HOSPITAL_ADMIN", "DOCTOR", "RECEPTIONIST", "PATIENT")]

    def get(self, request):
        hid = get_active_hospital_id(request)
        role = get_active_role(request)
        qs = Appointment.objects.select_related("hospital", "patient", "doctor__user", "department").filter(
            is_deleted=False
        )
        if hid:
            qs = qs.filter(hospital_id=hid)

        if role == "DOCTOR":
            doc = Doctor.objects.filter(hospital_id=hid, user=request.user, is_deleted=False).first()
            if not doc:
                return api_success([], meta={"page": 1, "per_page": 20, "total": 0, "pages": 0})
            qs = qs.filter(doctor=doc)
        elif role == "PATIENT":
            pat = Patient.objects.filter(user=request.user, is_deleted=False).first()
            if not pat:
                return api_success([], meta={"page": 1, "per_page": 20, "total": 0, "pages": 0})
            qs = qs.filter(patient=pat)

        for param, field in (("status", "status"), ("doctor_id", "doctor_id")):
            val = request.query_params.get(param)
            if val:
                qs = qs.filter(**{field: val})
        if request.query_params.get("date"):
            qs = qs.filter(appointment_date=date.fromisoformat(request.query_params["date"]))

        paginator = MediCloudePagination()
        page = paginator.paginate_queryset(qs.order_by("-appointment_date", "-start_time"), request)
        include_consultation = role in {"DOCTOR", "PATIENT"}
        return paginator.get_paginated_response(
            [serialize_appointment(a, include_consultation=include_consultation) for a in page]
        )

    def post(self, request):
        hid = get_active_hospital_id(request)
        role = get_active_role(request)
        raw = dict(request.data)
        if role == "PATIENT":
            pat = Patient.objects.filter(user=request.user, is_deleted=False).first()
            if not pat:
                return api_error("Patient profile not found", status_code=404)
            raw["patient_id"] = pat.id
            if raw.get("hospital_id"):
                hid = int(raw["hospital_id"])
            if not hid:
                return api_error("Please select a hospital to book your appointment", status_code=400)
            if not Hospital.objects.filter(id=hid, is_deleted=False, status="ACTIVE").exists():
                return api_error("Selected hospital is invalid or inactive", status_code=400)
            # Link patient to the selected active hospital automatically upon booking
            PatientService.link_patient_to_hospital(
                patient_id=pat.id, hospital_id=hid, actor_user=request.user, actor_role="PATIENT"
            )

        ser = AppointmentBookSerializer(data=raw)
        ser.is_valid(raise_exception=True)
        appt = AppointmentService.book_appointment(hid, request.user, role, ser.validated_data)
        return api_success(serialize_appointment(appt), message="Appointment booked", status_code=201)


class AppointmentDetailView(APIView):
    allow_no_hospital_for_patient = True
    permission_classes = [require_roles("HOSPITAL_ADMIN", "DOCTOR", "RECEPTIONIST", "PATIENT")]

    def _get_appt(self, request, appt_id: int):
        hid = get_active_hospital_id(request)
        role = get_active_role(request)
        qs = Appointment.objects.select_related("hospital", "patient", "doctor__user", "department").filter(
            id=appt_id, is_deleted=False
        )
        if role != "PATIENT" or hid:
            qs = qs.filter(hospital_id=hid)
        return qs.first()

    def get(self, request, appt_id: int):
        role = get_active_role(request)
        appt = self._get_appt(request, appt_id)
        if not appt:
            return api_error("Appointment not found", status_code=404)
        if role == "PATIENT" and appt.patient.user_id != request.user.id:
            return api_error("Forbidden", status_code=403)
        return api_success(serialize_appointment(appt, include_consultation=(role in {"DOCTOR", "PATIENT"})))

    def patch(self, request, appt_id: int):
        role = get_active_role(request)
        appt = self._get_appt(request, appt_id)
        if not appt:
            return api_error("Appointment not found", status_code=404)
        if "status" in request.data:
            if role == "PATIENT" and request.data["status"] != "CANCELLED":
                return api_error("Patients may only cancel their own appointments", status_code=403)
            if role == "PATIENT" and appt.patient.user_id != request.user.id:
                return api_error("Forbidden", status_code=403)
            appt = AppointmentService.update_status(
                appt.hospital_id, appt_id, request.data["status"], request.user, role, request.data.get("cancellation_reason")
            )
            return api_success(serialize_appointment(appt), message="Appointment updated")
        return api_error("No updatable fields provided", status_code=400)

    def delete(self, request, appt_id: int):
        role = get_active_role(request)
        appt = self._get_appt(request, appt_id)
        if not appt:
            return api_error("Appointment not found", status_code=404)
        if role == "PATIENT" and appt.patient.user_id != request.user.id:
            return api_error("Forbidden", status_code=403)
        appt.is_deleted = True
        appt.deleted_at = timezone.now()
        appt.status = "CANCELLED"
        appt.save(update_fields=["is_deleted", "deleted_at", "status"])
        return api_success(None, message="Appointment cancelled")


class AppointmentAvailabilityView(APIView):
    allow_no_hospital_for_patient = True
    permission_classes = [require_roles("HOSPITAL_ADMIN", "DOCTOR", "RECEPTIONIST", "PATIENT")]

    def get(self, request):
        hid = get_active_hospital_id(request)
        if get_active_role(request) == "PATIENT" and request.query_params.get("target_hospital_id"):
            hid = int(request.query_params["target_hospital_id"])
            if not Hospital.objects.filter(id=hid, is_deleted=False, status="ACTIVE").exists():
                return api_error("Selected hospital not found or inactive", status_code=404)
        doctor_id = request.query_params.get("doctor_id")
        appt_date = request.query_params.get("date")
        start_time = request.query_params.get("start_time")
        end_time = request.query_params.get("end_time")
        if not all([hid, doctor_id, appt_date, start_time, end_time]):
            return api_error("hospital_id, doctor_id, date, start_time, end_time are required", status_code=400)

        available = AppointmentService.check_slot_availability(
            hid, int(doctor_id), _parse_date(appt_date), _parse_time(start_time), _parse_time(end_time)
        )
        return api_success({"available": available})


class AppointmentStatusView(APIView):
    allow_no_hospital_for_patient = True
    permission_classes = [require_roles("HOSPITAL_ADMIN", "DOCTOR", "RECEPTIONIST", "PATIENT")]

    def patch(self, request, appt_id: int):
        hid = get_active_hospital_id(request)
        role = get_active_role(request)
        new_status = request.data.get("status")
        if not new_status:
            return api_error("status is required", status_code=400)
        appt = Appointment.objects.filter(id=appt_id, is_deleted=False).first()
        if not appt:
            return api_error("Appointment not found", status_code=404)
        if role != "PATIENT" and appt.hospital_id != hid:
            return api_error("Appointment not found", status_code=404)
        if role == "PATIENT":
            if new_status != "CANCELLED":
                return api_error("Patients may only cancel their own appointments", status_code=403)
            if appt.patient.user_id != request.user.id:
                return api_error("Forbidden", status_code=403)
            hid = appt.hospital_id

        appt = AppointmentService.update_status(
            hid, appt_id, new_status, request.user, role, request.data.get("cancellation_reason")
        )
        return api_success(serialize_appointment(appt), message="Appointment status updated")


class AppointmentRescheduleView(APIView):
    allow_no_hospital_for_patient = True
    permission_classes = [require_roles("HOSPITAL_ADMIN", "RECEPTIONIST", "DOCTOR", "PATIENT")]

    def patch(self, request, appt_id: int):
        hid = get_active_hospital_id(request)
        role = get_active_role(request)
        if not all([request.data.get("appointment_date"), request.data.get("start_time"), request.data.get("end_time")]):
            return api_error("appointment_date, start_time, and end_time are required", status_code=400)
        appt = Appointment.objects.filter(id=appt_id, is_deleted=False).first()
        if not appt:
            return api_error("Appointment not found", status_code=404)
        if role != "PATIENT" and appt.hospital_id != hid:
            return api_error("Appointment not found", status_code=404)
        if role == "PATIENT":
            if appt.patient.user_id != request.user.id:
                return api_error("Forbidden", status_code=403)
            hid = appt.hospital_id

        appt = AppointmentService.reschedule_appointment(
            hid,
            appt_id,
            request.user,
            role,
            request.data["appointment_date"],
            request.data["start_time"],
            request.data["end_time"],
        )
        return api_success(serialize_appointment(appt), message="Appointment rescheduled")


class AppointmentConsultationView(APIView):
    allow_no_hospital_for_patient = True
    permission_classes = [require_roles("DOCTOR", "PATIENT")]

    def get(self, request, appt_id: int):
        hid = get_active_hospital_id(request)
        role = get_active_role(request)
        qs = Appointment.objects.filter(id=appt_id, is_deleted=False)
        if role != "PATIENT" or hid:
            qs = qs.filter(hospital_id=hid)
        appt = qs.first()
        if not appt:
            return api_error("Appointment not found", status_code=404)
        if role == "PATIENT" and appt.patient.user_id != request.user.id:
            return api_error("Forbidden", status_code=403)
        if not hasattr(appt, "consultation"):
            return api_success(None)
        c = appt.consultation
        return api_success(
            {
                "id": c.id,
                "hospital_id": c.hospital_id,
                "appointment_id": c.appointment_id,
                "patient_id": c.patient_id,
                "doctor_id": c.doctor_id,
                "chief_complaint": c.chief_complaint,
                "clinical_notes": c.clinical_notes,
                "diagnosis": c.diagnosis,
                "vitals": c.vitals_json or {},
                "follow_up_date": c.follow_up_date.isoformat() if c.follow_up_date else None,
                "created_at": c.created_at.isoformat(),
            }
        )

    def post(self, request, appt_id: int):
        return self._save(request, appt_id)

    def put(self, request, appt_id: int):
        return self._save(request, appt_id)

    def _save(self, request, appt_id: int):
        if get_active_role(request) != "DOCTOR":
            return api_error("Only doctors can write consultation notes", status_code=403)
        hid = get_active_hospital_id(request)
        doctor = Doctor.objects.filter(hospital_id=hid, user=request.user, is_deleted=False).first()
        if not doctor:
            return api_error("Doctor profile not found", status_code=404)
        c = AppointmentService.upsert_consultation(hid, appt_id, doctor, request.user, request.data)
        return api_success(
            {
                "id": c.id,
                "appointment_id": c.appointment_id,
                "chief_complaint": c.chief_complaint,
                "clinical_notes": c.clinical_notes,
                "diagnosis": c.diagnosis,
                "vitals": c.vitals_json or {},
            },
            message="Consultation saved",
        )
