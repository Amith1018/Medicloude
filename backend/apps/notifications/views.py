from django.db.models import Q
from django.http import HttpResponse
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from apps.laboratory.models import LabReport
from apps.notifications.models import AuditLog, DocumentRecord, Notification
from apps.notifications.services import AuditService
from apps.patients.models import Patient
from apps.patients.services import PatientService
from common.pagination import MediCloudePagination
from common.permissions import get_active_hospital_id, get_active_role, require_roles
from common.utils import DocumentStorageService, api_error, api_success


class NotificationListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = Notification.objects.filter(user=request.user)
        hid = get_active_hospital_id(request)
        if hid and get_active_role(request) != "SUPER_ADMIN":
            qs = qs.filter(Q(hospital_id=hid) | Q(hospital_id__isnull=True))
        if request.query_params.get("unread") == "true":
            qs = qs.filter(is_read=False)

        unread_count = Notification.objects.filter(user=request.user, is_read=False).count()
        paginator = MediCloudePagination()
        page = paginator.paginate_queryset(qs, request)
        data = [
            {
                "id": n.id,
                "hospital_id": n.hospital_id,
                "user_id": n.user_id,
                "event_type": n.event_type,
                "title": n.title,
                "message": n.message,
                "channel": n.channel,
                "delivery_status": n.delivery_status,
                "is_read": n.is_read,
                "metadata": n.metadata_json or {},
                "created_at": n.created_at.isoformat(),
            }
            for n in page
        ]
        resp = paginator.get_paginated_response(data)
        resp.data["meta"]["unread_count"] = unread_count
        return resp


class NotificationMarkReadView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, notif_id: int):
        notif = Notification.objects.filter(id=notif_id, user=request.user).first()
        if not notif:
            return api_error("Notification not found", status_code=404)
        notif.is_read = True
        notif.save(update_fields=["is_read"])
        return api_success({"id": notif.id, "is_read": True}, message="Notification marked as read")


class NotificationMarkAllReadView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request):
        Notification.objects.filter(user=request.user, is_read=False).update(is_read=True)
        return api_success(None, message="All notifications marked as read")


class AuditLogListView(APIView):
    permission_classes = [require_roles("SUPER_ADMIN", "HOSPITAL_ADMIN")]

    def get(self, request):
        qs = AuditLog.objects.select_related("actor_user").all()
        role = get_active_role(request)
        if role == "HOSPITAL_ADMIN":
            qs = qs.filter(hospital_id=get_active_hospital_id(request))
        elif request.query_params.get("hospital_id"):
            qs = qs.filter(hospital_id=int(request.query_params["hospital_id"]))

        if request.query_params.get("action"):
            qs = qs.filter(action__icontains=request.query_params["action"].strip())

        paginator = MediCloudePagination()
        page = paginator.paginate_queryset(qs, request)
        data = [
            {
                "id": a.id,
                "hospital_id": a.hospital_id,
                "actor_user_id": a.actor_user_id,
                "actor_name": a.actor_user.full_name if a.actor_user else "System",
                "actor_role": a.actor_role,
                "action": a.action,
                "resource_type": a.resource_type,
                "resource_id": a.resource_id,
                "status": a.status,
                "ip_address": a.ip_address,
                "details": a.details_json or {},
                "created_at": a.created_at.isoformat(),
            }
            for a in page
        ]
        return paginator.get_paginated_response(data)


class DocumentListView(APIView):
    allow_no_hospital_for_patient = True
    permission_classes = [require_roles("HOSPITAL_ADMIN", "DOCTOR", "LAB_TECHNICIAN", "PHARMACIST", "PATIENT")]

    def get(self, request):
        hid = get_active_hospital_id(request)
        qs = DocumentRecord.objects.all()
        if hid:
            qs = qs.filter(hospital_id=hid)
        if get_active_role(request) == "PATIENT":
            pat = Patient.objects.filter(user=request.user, is_deleted=False).first()
            if not pat:
                return api_success([])
            qs = qs.filter(patient=pat)
        paginator = MediCloudePagination()
        page = paginator.paginate_queryset(qs, request)
        data = [
            {
                "id": d.id,
                "hospital_id": d.hospital_id,
                "patient_id": d.patient_id,
                "category": d.category,
                "resource_id": d.resource_id,
                "filename": d.filename,
                "content_type": d.content_type,
                "size_bytes": d.size_bytes,
                "s3_key": d.s3_key,
                "storage_backend": d.storage_backend,
                "created_at": d.created_at.isoformat(),
            }
            for d in page
        ]
        return paginator.get_paginated_response(data)


class DocumentUploadView(APIView):
    permission_classes = [require_roles("HOSPITAL_ADMIN", "DOCTOR", "LAB_TECHNICIAN", "RECEPTIONIST")]

    def post(self, request):
        if "file" not in request.FILES:
            return api_error("file field is required", status_code=400)
        hid = get_active_hospital_id(request)
        role = get_active_role(request)
        category = request.data.get("category", "LAB_REPORT")
        patient_id = int(request.data["patient_id"]) if request.data.get("patient_id") else None
        resource_id = int(request.data["resource_id"]) if request.data.get("resource_id") else None

        if patient_id is not None:
            PatientService.verify_patient_in_hospital(patient_id, hid)

        meta = DocumentStorageService.upload_document(request.FILES["file"], hospital_id=hid, category=category, patient_id=patient_id)
        doc = DocumentRecord.objects.create(
            hospital_id=hid,
            patient_id=patient_id,
            uploaded_by_user=request.user,
            category=category,
            resource_id=resource_id,
            filename=meta["filename"],
            content_type=meta["content_type"],
            size_bytes=meta["size_bytes"],
            s3_key=meta["s3_key"],
            storage_backend=meta["storage_backend"],
            encryption="AES256",
        )
        if category == "LAB_REPORT" and resource_id:
            LabReport.objects.filter(lab_test_id=resource_id, hospital_id=hid).update(
                report_s3_key=meta["s3_key"], report_filename=meta["filename"]
            )
        AuditService.log(
            action="UPLOAD_DOCUMENT",
            resource_type="DOCUMENT",
            resource_id=doc.id,
            hospital_id=hid,
            actor_user=request.user,
            actor_role=role,
            details={"category": category, "storage_backend": meta["storage_backend"]},
        )
        return api_success(
            {
                "id": doc.id,
                "hospital_id": doc.hospital_id,
                "patient_id": doc.patient_id,
                "category": doc.category,
                "resource_id": doc.resource_id,
                "filename": doc.filename,
                "s3_key": doc.s3_key,
                "storage_backend": doc.storage_backend,
            },
            message="Document uploaded securely",
            status_code=201,
        )


class DocumentDownloadUrlView(APIView):
    allow_no_hospital_for_patient = True
    permission_classes = [require_roles("HOSPITAL_ADMIN", "DOCTOR", "LAB_TECHNICIAN", "PHARMACIST", "PATIENT")]

    def get(self, request, doc_id: int):
        hid = get_active_hospital_id(request)
        role = get_active_role(request)
        qs = DocumentRecord.objects.filter(id=doc_id)
        if role != "PATIENT" or hid:
            qs = qs.filter(hospital_id=hid)
        doc = qs.first()
        if not doc:
            return api_error("Document not found", status_code=404)
        if role == "PATIENT":
            pat = Patient.objects.filter(user=request.user, is_deleted=False).first()
            if not pat or doc.patient_id != pat.id:
                return api_error("Forbidden: cannot access another patient's document", status_code=403)
        return api_success(DocumentStorageService.generate_download_url(doc))


class DocumentContentView(APIView):
    allow_no_hospital_for_patient = True
    permission_classes = [require_roles("HOSPITAL_ADMIN", "DOCTOR", "LAB_TECHNICIAN", "PHARMACIST", "PATIENT")]

    def get(self, request, doc_id: int):
        hid = get_active_hospital_id(request)
        role = get_active_role(request)
        qs = DocumentRecord.objects.filter(id=doc_id)
        if role != "PATIENT" or hid:
            qs = qs.filter(hospital_id=hid)
        doc = qs.first()
        if not doc:
            return api_error("Document not found", status_code=404)
        if get_active_role(request) == "PATIENT":
            pat = Patient.objects.filter(user=request.user, is_deleted=False).first()
            if not pat or doc.patient_id != pat.id:
                return api_error("Forbidden", status_code=403)
        content = DocumentStorageService.read_local_file(doc.s3_key)
        resp = HttpResponse(content, content_type=doc.content_type)
        resp["Content-Disposition"] = f'inline; filename="{doc.filename}"'
        return resp
