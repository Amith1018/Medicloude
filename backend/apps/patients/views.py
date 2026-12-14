from django.db.models import Q
from django.utils import timezone
from rest_framework.views import APIView

from apps.appointments.models import Appointment, Consultation
from apps.laboratory.models import LabTest
from apps.patients.models import Patient, PatientHospitalLink, PatientSharingConsent
from apps.patients.services import PatientService, serialize_patient
from apps.prescriptions.models import Prescription
from common.pagination import MediCloudePagination
from common.permissions import get_active_hospital_id, get_active_role, require_roles
from common.utils import api_error, api_success


class PatientListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [require_roles("HOSPITAL_ADMIN", "DOCTOR", "RECEPTIONIST", "LAB_TECHNICIAN", "PHARMACIST", "ACCOUNTANT")()]
        return [require_roles("HOSPITAL_ADMIN", "RECEPTIONIST", "DOCTOR")()]

    def get(self, request):
        hid = get_active_hospital_id(request)
        role = get_active_role(request)
        qs = Patient.objects.filter(
            hospital_links__hospital_id=hid,
            hospital_links__status="VERIFIED",
            is_deleted=False,
        ).distinct().order_by("-id")

        search = request.query_params.get("search")
        if search:
            qs = qs.filter(Q(full_name__icontains=search) | Q(mrn__icontains=search) | Q(phone__icontains=search))

        paginator = MediCloudePagination()
        page = paginator.paginate_queryset(qs, request)
        include_clinical = role in {"HOSPITAL_ADMIN", "DOCTOR", "LAB_TECHNICIAN", "PHARMACIST"}
        return paginator.get_paginated_response([serialize_patient(p, include_clinical=include_clinical) for p in page])

    def post(self, request):
        if not request.data.get("full_name") or not request.data.get("phone"):
            return api_error("full_name and phone are required", status_code=400)
        patient = PatientService.register_patient_by_staff(
            hospital_id=get_active_hospital_id(request),
            actor_user=request.user,
            actor_role=get_active_role(request),
            data=request.data,
        )
        return api_success(serialize_patient(patient), message="Patient registered", status_code=201)


class PatientDetailView(APIView):
    permission_classes = [require_roles("HOSPITAL_ADMIN", "DOCTOR", "RECEPTIONIST", "LAB_TECHNICIAN", "PHARMACIST", "ACCOUNTANT", "PATIENT")]

    def get(self, request, patient_id: int):
        hid = get_active_hospital_id(request)
        role = get_active_role(request)
        patient = PatientService.verify_patient_in_hospital(patient_id, hid)
        if role == "PATIENT" and patient.user_id != request.user.id:
            return api_error("Forbidden: cannot access another patient's record", status_code=403)

        include_clinical = role in {"DOCTOR", "HOSPITAL_ADMIN", "PATIENT"}
        data = serialize_patient(patient, include_clinical=include_clinical)
        if role in {"DOCTOR", "PATIENT"}:
            appts = Appointment.objects.select_related("doctor__user", "department").filter(
                hospital_id=hid, patient=patient, is_deleted=False
            )[:20]
            data["appointments"] = [
                {
                    "id": a.id,
                    "appointment_date": a.appointment_date.isoformat(),
                    "start_time": a.start_time.strftime("%H:%M"),
                    "doctor_name": a.doctor.user.full_name,
                    "status": a.status,
                    "consultation": (
                        {
                            "diagnosis": a.consultation.diagnosis,
                            "clinical_notes": a.consultation.clinical_notes,
                            "chief_complaint": a.consultation.chief_complaint,
                        }
                        if hasattr(a, "consultation")
                        else None
                    ),
                }
                for a in appts
            ]
            data["prescriptions"] = [
                {"id": p.id, "diagnosis": p.diagnosis, "status": p.status, "created_at": p.created_at.isoformat()}
                for p in Prescription.objects.filter(hospital_id=hid, patient=patient, is_deleted=False)[:20]
            ]
            data["lab_tests"] = [
                {"id": t.id, "test_name": t.test_name, "status": t.status, "created_at": t.created_at.isoformat()}
                for t in LabTest.objects.filter(hospital_id=hid, patient=patient, is_deleted=False)[:20]
            ]
        return api_success(data)

    def put(self, request, patient_id: int):
        return self._update(request, patient_id)

    def patch(self, request, patient_id: int):
        return self._update(request, patient_id)

    def _update(self, request, patient_id: int):
        hid = get_active_hospital_id(request)
        role = get_active_role(request)
        if role not in {"HOSPITAL_ADMIN", "RECEPTIONIST", "DOCTOR"}:
            return api_error("Forbidden", status_code=403)
        patient = PatientService.verify_patient_in_hospital(patient_id, hid)
        for field in ("full_name", "phone", "gender", "blood_group", "address", "emergency_contact_name", "emergency_contact_phone"):
            if field in request.data:
                setattr(patient, field, request.data[field])
        if role == "DOCTOR":
            for field in ("allergies", "chronic_conditions"):
                if field in request.data:
                    setattr(patient, field, request.data[field])
        patient.save()
        return api_success(serialize_patient(patient), message="Patient updated")

    def delete(self, request, patient_id: int):
        hid = get_active_hospital_id(request)
        if get_active_role(request) != "HOSPITAL_ADMIN":
            return api_error("Forbidden", status_code=403)
        patient = PatientService.verify_patient_in_hospital(patient_id, hid)
        patient.is_deleted = True
        patient.deleted_at = timezone.now()
        patient.save(update_fields=["is_deleted", "deleted_at"])
        return api_success(None, message="Patient archived")


class PatientMeView(APIView):
    allow_no_hospital_for_patient = True
    permission_classes = [require_roles("PATIENT")]

    def get(self, request):
        patient = Patient.objects.filter(user=request.user, is_deleted=False).first()
        if not patient:
            return api_error("Patient profile not found", status_code=404)
        data = serialize_patient(patient, include_clinical=True)
        links = PatientHospitalLink.objects.select_related("hospital").filter(patient=patient)
        data["hospitals"] = [
            {
                "id": l.id,
                "hospital_id": l.hospital_id,
                "hospital_name": l.hospital.name,
                "hospital_patient_code": l.hospital_patient_code,
                "status": l.status,
            }
            for l in links
        ]
        return api_success(data)

    def put(self, request):
        patient = Patient.objects.filter(user=request.user, is_deleted=False).first()
        if not patient:
            return api_error("Patient profile not found", status_code=404)
        for field in ("full_name", "phone", "address", "blood_group", "emergency_contact_name", "emergency_contact_phone"):
            if field in request.data and request.data[field] is not None:
                setattr(patient, field, request.data[field])
                if field in ("full_name", "phone"):
                    setattr(request.user, field, request.data[field])
        patient.save()
        request.user.save()
        return api_success(serialize_patient(patient), message="Profile updated")


class PatientLinkHospitalView(APIView):
    allow_no_hospital_for_patient = True
    permission_classes = [require_roles("PATIENT")]

    def post(self, request):
        patient = Patient.objects.filter(user=request.user, is_deleted=False).first()
        if not patient:
            return api_error("Patient profile not found", status_code=404)
        hospital_id = request.data.get("hospital_id")
        if not hospital_id:
            return api_error("hospital_id is required", status_code=400)
        link = PatientService.link_patient_to_hospital(
            patient_id=patient.id,
            hospital_id=int(hospital_id),
            actor_user=request.user,
            actor_role="PATIENT",
        )
        return api_success(
            {
                "id": link.id,
                "patient_id": link.patient_id,
                "hospital_id": link.hospital_id,
                "hospital_name": link.hospital.name,
                "status": link.status,
            },
            message="Linked to hospital",
            status_code=201,
        )


class PatientShareConsentView(APIView):
    permission_classes = [require_roles("HOSPITAL_ADMIN", "DOCTOR", "PATIENT")]

    def post(self, request, patient_id: int):
        hid = get_active_hospital_id(request)
        role = get_active_role(request)
        patient = PatientService.verify_patient_in_hospital(patient_id, hid)
        if role == "PATIENT" and patient.user_id != request.user.id:
            return api_error("Forbidden", status_code=403)
        target_hid = request.data.get("target_hospital_id")
        if not target_hid:
            return api_error("target_hospital_id is required", status_code=400)
        consent = PatientService.grant_sharing_consent(
            patient_id=patient.id,
            source_hospital_id=hid,
            target_hospital_id=int(target_hid),
            actor_user=request.user,
            actor_role=role,
            scope=request.data.get("scope", "CLINICAL_SUMMARY"),
        )
        return api_success(
            {
                "id": consent.id,
                "patient_id": consent.patient_id,
                "source_hospital_id": consent.source_hospital_id,
                "target_hospital_id": consent.target_hospital_id,
                "status": consent.status,
            },
            message="Cross-hospital sharing consent granted",
            status_code=201,
        )


class PatientSharedSummaryView(APIView):
    permission_classes = [require_roles("DOCTOR", "HOSPITAL_ADMIN")]

    def get(self, request, patient_id: int):
        hid = get_active_hospital_id(request)
        consent = PatientSharingConsent.objects.filter(
            patient_id=patient_id, target_hospital_id=hid, status="GRANTED"
        ).first()
        if not consent:
            return api_error("No authorized cross-hospital sharing consent exists for this patient", status_code=403)
        patient = Patient.objects.filter(id=patient_id, is_deleted=False).first()
        if not patient:
            return api_error("Patient not found", status_code=404)
        consultations = Consultation.objects.filter(hospital_id=consent.source_hospital_id, patient=patient)
        return api_success(
            {
                "patient": serialize_patient(patient, include_clinical=True),
                "source_hospital_id": consent.source_hospital_id,
                "consultations": [
                    {
                        "id": c.id,
                        "chief_complaint": c.chief_complaint,
                        "diagnosis": c.diagnosis,
                        "clinical_notes": c.clinical_notes,
                    }
                    for c in consultations
                ],
            }
        )
