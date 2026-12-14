from decimal import Decimal
from django.db import transaction
from django.utils import timezone
from rest_framework.views import APIView

from apps.doctors.models import Doctor
from apps.laboratory.models import LabReport, LabTest
from apps.notifications.services import AuditService
from apps.patients.models import Patient
from apps.patients.services import PatientService
from common.pagination import MediCloudePagination
from common.permissions import get_active_hospital_id, get_active_role, require_roles
from common.utils import LambdaDispatcher, api_error, api_success


def serialize_lab_test(test: LabTest) -> dict:
    report_data = None
    if hasattr(test, "report"):
        rep = test.report
        report_data = {
            "id": rep.id,
            "hospital_id": rep.hospital_id,
            "lab_test_id": rep.lab_test_id,
            "patient_id": rep.patient_id,
            "result_summary": rep.result_summary,
            "findings": rep.findings_json or {},
            "reference_range": rep.reference_range,
            "is_abnormal": rep.is_abnormal,
            "has_attachment": bool(rep.report_s3_key),
            "report_filename": rep.report_filename,
            "is_released": rep.is_released,
            "released_at": rep.released_at.isoformat() if rep.released_at else None,
            "created_at": rep.created_at.isoformat(),
        }
    return {
        "id": test.id,
        "hospital_id": test.hospital_id,
        "patient_id": test.patient_id,
        "patient_name": test.patient.full_name,
        "patient_mrn": test.patient.mrn,
        "ordered_by_doctor_id": test.ordered_by_doctor_id,
        "ordered_by_doctor_name": test.ordered_by_doctor.user.full_name if test.ordered_by_doctor else None,
        "assigned_technician_id": test.assigned_technician_id,
        "assigned_technician_name": test.assigned_technician.full_name if test.assigned_technician else None,
        "appointment_id": test.appointment_id,
        "test_code": test.test_code,
        "test_name": test.test_name,
        "category": test.category,
        "priority": test.priority,
        "sample_status": test.sample_status,
        "status": test.status,
        "fee": float(test.fee or 0),
        "notes": test.notes,
        "report": report_data,
        "created_at": test.created_at.isoformat(),
    }


class LabTestListCreateView(APIView):
    allow_no_hospital_for_patient = True

    def get_permissions(self):
        if self.request.method == "GET":
            return [require_roles("HOSPITAL_ADMIN", "DOCTOR", "LAB_TECHNICIAN", "PATIENT")()]
        return [require_roles("HOSPITAL_ADMIN", "DOCTOR", "LAB_TECHNICIAN")()]

    def get(self, request):
        hid = get_active_hospital_id(request)
        role = get_active_role(request)
        qs = LabTest.objects.select_related("patient", "ordered_by_doctor__user", "assigned_technician").filter(
            is_deleted=False
        )
        if hid:
            qs = qs.filter(hospital_id=hid)
        if role == "PATIENT":
            pat = Patient.objects.filter(user=request.user, is_deleted=False).first()
            if not pat:
                return api_success([], meta={"page": 1, "per_page": 20, "total": 0, "pages": 0})
            qs = qs.filter(patient=pat)
        status_filter = request.query_params.get("status")
        if status_filter:
            qs = qs.filter(status=status_filter)

        paginator = MediCloudePagination()
        page = paginator.paginate_queryset(qs, request)
        return paginator.get_paginated_response([serialize_lab_test(t) for t in page])

    def post(self, request):
        hid = get_active_hospital_id(request)
        role = get_active_role(request)
        if not all([request.data.get("patient_id"), request.data.get("test_code"), request.data.get("test_name")]):
            return api_error("patient_id, test_code, and test_name are required", status_code=400)
        patient = PatientService.verify_patient_in_hospital(int(request.data["patient_id"]), hid)

        doctor_id = request.data.get("ordered_by_doctor_id")
        if role == "DOCTOR":
            doc = Doctor.objects.filter(hospital_id=hid, user=request.user, is_deleted=False).first()
            doctor_id = doc.id if doc else None

        test = LabTest.objects.create(
            hospital_id=hid,
            patient=patient,
            ordered_by_doctor_id=doctor_id,
            assigned_technician_id=request.data.get("assigned_technician_id"),
            appointment_id=request.data.get("appointment_id"),
            test_code=request.data["test_code"].strip().upper(),
            test_name=request.data["test_name"].strip(),
            category=request.data.get("category", "PATHOLOGY"),
            priority=request.data.get("priority", "ROUTINE"),
            fee=Decimal(str(request.data.get("fee", 0))),
            notes=request.data.get("notes"),
        )
        AuditService.log(
            action="ORDER_LAB_TEST",
            resource_type="LAB_TEST",
            resource_id=test.id,
            hospital_id=hid,
            actor_user=request.user,
            actor_role=role,
        )
        return api_success(serialize_lab_test(test), message="Lab test ordered", status_code=201)


class LabSampleStatusView(APIView):
    permission_classes = [require_roles("HOSPITAL_ADMIN", "LAB_TECHNICIAN")]

    def patch(self, request, test_id: int):
        hid = get_active_hospital_id(request)
        test = LabTest.objects.filter(id=test_id, hospital_id=hid, is_deleted=False).first()
        if not test:
            return api_error("Lab test not found", status_code=404)
        sample_status = request.data.get("sample_status")
        if sample_status not in {"PENDING_COLLECTION", "COLLECTED", "PROCESSING", "COMPLETED"}:
            return api_error("Invalid sample_status", status_code=400)
        test.sample_status = sample_status
        if sample_status == "COLLECTED":
            test.status = "SAMPLE_COLLECTED"
        elif sample_status == "PROCESSING":
            test.status = "IN_PROGRESS"
        if get_active_role(request) == "LAB_TECHNICIAN":
            test.assigned_technician = request.user
        test.save()
        return api_success(serialize_lab_test(test), message="Sample status updated")


class LabReportSubmitView(APIView):
    permission_classes = [require_roles("LAB_TECHNICIAN", "HOSPITAL_ADMIN")]

    @transaction.atomic
    def post(self, request, test_id: int):
        return self._submit(request, test_id)

    @transaction.atomic
    def put(self, request, test_id: int):
        return self._submit(request, test_id)

    def _submit(self, request, test_id: int):
        hid = get_active_hospital_id(request)
        test = LabTest.objects.select_related("patient").filter(id=test_id, hospital_id=hid, is_deleted=False).first()
        if not test:
            return api_error("Lab test not found", status_code=404)
        summary = request.data.get("result_summary")
        if not summary:
            return api_error("result_summary is required", status_code=400)

        report, _ = LabReport.objects.update_or_create(
            lab_test=test,
            defaults={
                "hospital_id": hid,
                "patient": test.patient,
                "entered_by_user": request.user,
                "result_summary": summary,
                "findings_json": request.data.get("findings") or {},
                "reference_range": request.data.get("reference_range"),
                "is_abnormal": bool(request.data.get("is_abnormal", False)),
                "is_released": bool(request.data.get("is_released", True)),
                "released_at": timezone.now(),
            },
        )
        test.sample_status = "COMPLETED"
        test.status = "COMPLETED"
        test.save(update_fields=["sample_status", "status"])

        if test.patient.user_id:
            LambdaDispatcher.send_operational_event(
                event_type="LAB_REPORT_READY",
                hospital_id=hid,
                user_id=test.patient.user_id,
                title="Laboratory Report Ready",
                message=f"Your {test.test_name} report is now available.",
                idempotency_key=f"lab-ready-{test.id}-{report.id}",
                metadata={"lab_test_id": test.id, "lab_report_id": report.id},
            )
        AuditService.log(
            action="SUBMIT_LAB_REPORT",
            resource_type="LAB_REPORT",
            resource_id=report.id,
            hospital_id=hid,
            actor_user=request.user,
            actor_role=get_active_role(request),
        )
        return api_success(serialize_lab_test(test), message="Lab report submitted")
