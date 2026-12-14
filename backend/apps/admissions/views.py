from django.db import transaction
from django.utils import timezone
from rest_framework.views import APIView

from apps.admissions.models import Admission, Bed
from apps.doctors.models import Doctor
from apps.notifications.services import AuditService
from apps.patients.services import PatientService
from common.pagination import MediCloudePagination
from common.permissions import get_active_hospital_id, get_active_role, require_roles
from common.utils import api_error, api_success


def serialize_bed(bed: Bed) -> dict:
    return {
        "id": bed.id,
        "hospital_id": bed.hospital_id,
        "department_id": bed.department_id,
        "department_name": bed.department.name if bed.department else None,
        "ward_name": bed.ward_name,
        "bed_number": bed.bed_number,
        "bed_type": bed.bed_type,
        "daily_rate": float(bed.daily_rate or 0),
        "status": bed.status,
        "created_at": bed.created_at.isoformat(),
    }


def serialize_admission(adm: Admission) -> dict:
    return {
        "id": adm.id,
        "hospital_id": adm.hospital_id,
        "patient_id": adm.patient_id,
        "patient_name": adm.patient.full_name,
        "patient_mrn": adm.patient.mrn,
        "bed_id": adm.bed_id,
        "bed_number": adm.bed.bed_number,
        "ward_name": adm.bed.ward_name,
        "admitting_doctor_id": adm.admitting_doctor_id,
        "admitting_doctor_name": adm.admitting_doctor.user.full_name if adm.admitting_doctor else None,
        "admitted_at": adm.admitted_at.isoformat(),
        "discharged_at": adm.discharged_at.isoformat() if adm.discharged_at else None,
        "admission_reason": adm.admission_reason,
        "discharge_summary": adm.discharge_summary,
        "status": adm.status,
        "created_at": adm.created_at.isoformat(),
    }


class BedListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [require_roles("HOSPITAL_ADMIN", "DOCTOR", "RECEPTIONIST")()]
        return [require_roles("HOSPITAL_ADMIN")()]

    def get(self, request):
        hid = get_active_hospital_id(request)
        qs = Bed.objects.select_related("department").filter(hospital_id=hid, is_deleted=False)
        status_filter = request.query_params.get("status")
        if status_filter:
            qs = qs.filter(status=status_filter)
        paginator = MediCloudePagination()
        page = paginator.paginate_queryset(qs, request)
        return paginator.get_paginated_response([serialize_bed(b) for b in page])

    def post(self, request):
        hid = get_active_hospital_id(request)
        if not request.data.get("ward_name") or not request.data.get("bed_number"):
            return api_error("ward_name and bed_number are required", status_code=400)
        bed = Bed.objects.create(
            hospital_id=hid,
            department_id=request.data.get("department_id"),
            ward_name=request.data["ward_name"].strip(),
            bed_number=request.data["bed_number"].strip().upper(),
            bed_type=request.data.get("bed_type", "GENERAL"),
            daily_rate=request.data.get("daily_rate", 1500),
            status=request.data.get("status", "AVAILABLE"),
        )
        return api_success(serialize_bed(bed), message="Bed created", status_code=201)


class BedStatusView(APIView):
    permission_classes = [require_roles("HOSPITAL_ADMIN", "RECEPTIONIST")]

    def patch(self, request, bed_id: int):
        hid = get_active_hospital_id(request)
        bed = Bed.objects.filter(id=bed_id, hospital_id=hid, is_deleted=False).first()
        if not bed:
            return api_error("Bed not found", status_code=404)
        new_status = request.data.get("status")
        if new_status not in {"AVAILABLE", "OCCUPIED", "MAINTENANCE"}:
            return api_error("Invalid bed status", status_code=400)
        bed.status = new_status
        bed.save(update_fields=["status"])
        return api_success(serialize_bed(bed), message="Bed status updated")


class AdmissionListCreateView(APIView):
    permission_classes = [require_roles("HOSPITAL_ADMIN", "DOCTOR", "RECEPTIONIST")]

    def get(self, request):
        hid = get_active_hospital_id(request)
        qs = Admission.objects.select_related("patient", "bed", "admitting_doctor__user").filter(hospital_id=hid)
        status_filter = request.query_params.get("status")
        if status_filter:
            qs = qs.filter(status=status_filter)
        paginator = MediCloudePagination()
        page = paginator.paginate_queryset(qs, request)
        return paginator.get_paginated_response([serialize_admission(a) for a in page])

    @transaction.atomic
    def post(self, request):
        hid = get_active_hospital_id(request)
        role = get_active_role(request)
        if not all([request.data.get("patient_id"), request.data.get("bed_id"), request.data.get("admission_reason")]):
            return api_error("patient_id, bed_id, and admission_reason are required", status_code=400)

        patient = PatientService.verify_patient_in_hospital(int(request.data["patient_id"]), hid)
        bed = Bed.objects.select_for_update().filter(id=int(request.data["bed_id"]), hospital_id=hid, is_deleted=False).first()
        if not bed:
            return api_error("Bed not found in this hospital", status_code=404)
        if bed.status != "AVAILABLE":
            return api_error(f"Bed {bed.bed_number} is currently {bed.status}", status_code=400)

        doctor_id = request.data.get("admitting_doctor_id")
        if doctor_id and not Doctor.objects.filter(id=int(doctor_id), hospital_id=hid, is_deleted=False).exists():
            return api_error("Admitting doctor not found in this hospital", status_code=400)

        adm = Admission.objects.create(
            hospital_id=hid,
            patient=patient,
            bed=bed,
            admitting_doctor_id=doctor_id,
            admitted_at=timezone.now(),
            admission_reason=request.data["admission_reason"],
            status="ADMITTED",
        )
        bed.status = "OCCUPIED"
        bed.save(update_fields=["status"])
        AuditService.log(
            action="ADMIT_PATIENT",
            resource_type="ADMISSION",
            resource_id=adm.id,
            hospital_id=hid,
            actor_user=request.user,
            actor_role=role,
        )
        return api_success(serialize_admission(adm), message="Patient admitted", status_code=201)


class AdmissionDischargeView(APIView):
    permission_classes = [require_roles("HOSPITAL_ADMIN", "DOCTOR", "RECEPTIONIST")]

    @transaction.atomic
    def post(self, request, admission_id: int):
        hid = get_active_hospital_id(request)
        adm = Admission.objects.select_for_update().select_related("bed", "patient").filter(id=admission_id, hospital_id=hid).first()
        if not adm:
            return api_error("Admission record not found", status_code=404)
        if adm.status == "DISCHARGED":
            return api_error("Patient is already discharged", status_code=400)
        adm.status = "DISCHARGED"
        adm.discharged_at = timezone.now()
        adm.discharge_summary = request.data.get("discharge_summary")
        adm.save()
        adm.bed.status = "AVAILABLE"
        adm.bed.save(update_fields=["status"])
        AuditService.log(
            action="DISCHARGE_PATIENT",
            resource_type="ADMISSION",
            resource_id=adm.id,
            hospital_id=hid,
            actor_user=request.user,
            actor_role=get_active_role(request),
        )
        return api_success(serialize_admission(adm), message="Patient discharged")
