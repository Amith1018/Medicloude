from django.db.models import Q
from django.utils import timezone
from rest_framework.views import APIView

from apps.hospitals.models import Hospital, PlatformSetting
from apps.hospitals.serializers import (
    HospitalRegisterSerializer,
    HospitalSerializer,
    PlatformSettingSerializer,
)
from apps.hospitals.services import HospitalService
from apps.notifications.services import AuditService
from common.pagination import MediCloudePagination
from common.permissions import IsSuperAdmin, get_active_hospital_id, get_active_role, require_roles
from common.utils import api_error, api_success


class HospitalListCreateView(APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        qs = Hospital.objects.filter(is_deleted=False).order_by("-id")
        status_filter = request.query_params.get("status")
        search = request.query_params.get("search")
        if status_filter:
            qs = qs.filter(status=status_filter)
        if search:
            qs = qs.filter(Q(name__icontains=search) | Q(code__icontains=search) | Q(city__icontains=search))
        paginator = MediCloudePagination()
        page = paginator.paginate_queryset(qs, request)
        return paginator.get_paginated_response(HospitalSerializer(page, many=True).data)

    def post(self, request):
        ser = HospitalRegisterSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        res = HospitalService.register_hospital(ser.validated_data, actor_user=request.user)
        return api_success(res, message="Hospital registered successfully", status_code=201)


class HospitalDetailView(APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request, hospital_id: int):
        h = Hospital.objects.filter(id=hospital_id, is_deleted=False).first()
        if not h:
            return api_error("Hospital not found", status_code=404)
        return api_success(HospitalSerializer(h).data)

    def patch(self, request, hospital_id: int):
        h = Hospital.objects.filter(id=hospital_id, is_deleted=False).first()
        if not h:
            return api_error("Hospital not found", status_code=404)
        ser = HospitalSerializer(h, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        return api_success(ser.data, message="Hospital updated")

    def delete(self, request, hospital_id: int):
        h = Hospital.objects.filter(id=hospital_id, is_deleted=False).first()
        if not h:
            return api_error("Hospital not found", status_code=404)
        h.is_deleted = True
        h.deleted_at = timezone.now()
        h.status = "SUSPENDED"
        h.save(update_fields=["is_deleted", "deleted_at", "status"])
        return api_success(None, message="Hospital archived")


class HospitalStatusView(APIView):
    permission_classes = [IsSuperAdmin]

    def patch(self, request, hospital_id: int):
        new_status = request.data.get("status")
        if new_status not in {"PENDING", "ACTIVE", "SUSPENDED"}:
            return api_error("Invalid hospital status", status_code=400)
        h = Hospital.objects.filter(id=hospital_id, is_deleted=False).first()
        if not h:
            return api_error("Hospital not found", status_code=404)
        h.status = new_status
        h.save(update_fields=["status"])
        AuditService.log(
            action="UPDATE_HOSPITAL_STATUS",
            resource_type="HOSPITAL",
            resource_id=h.id,
            hospital_id=h.id,
            actor_user=request.user,
            actor_role="SUPER_ADMIN",
            details={"status": new_status},
        )
        return api_success(HospitalSerializer(h).data, message=f"Hospital status updated to {new_status}")


class HospitalSubscriptionView(APIView):
    permission_classes = [IsSuperAdmin]

    def patch(self, request, hospital_id: int):
        h = Hospital.objects.filter(id=hospital_id, is_deleted=False).first()
        if not h:
            return api_error("Hospital not found", status_code=404)
        h.subscription_plan = request.data.get("subscription_plan", h.subscription_plan)
        h.subscription_status = request.data.get("subscription_status", h.subscription_status)
        if request.data.get("max_users") is not None:
            h.max_users = int(request.data["max_users"])
        h.save(update_fields=["subscription_plan", "subscription_status", "max_users"])
        AuditService.log(
            action="UPDATE_SUBSCRIPTION",
            resource_type="HOSPITAL",
            resource_id=h.id,
            hospital_id=h.id,
            actor_user=request.user,
            actor_role="SUPER_ADMIN",
        )
        return api_success(HospitalSerializer(h).data, message="Subscription updated")


class CurrentHospitalView(APIView):
    permission_classes = [require_roles("HOSPITAL_ADMIN", "DOCTOR", "RECEPTIONIST", "LAB_TECHNICIAN", "PHARMACIST", "ACCOUNTANT", "PATIENT")]

    def get(self, request):
        hid = get_active_hospital_id(request)
        h = Hospital.objects.filter(id=hid, is_deleted=False).first()
        if not h:
            return api_error("Hospital not found", status_code=404)
        return api_success(HospitalSerializer(h).data)


class CurrentHospitalSettingsView(APIView):
    permission_classes = [require_roles("HOSPITAL_ADMIN")]

    def put(self, request):
        return self._update(request)

    def patch(self, request):
        return self._update(request)

    def _update(self, request):
        hid = get_active_hospital_id(request)
        h = Hospital.objects.filter(id=hid, is_deleted=False).first()
        if not h:
            return api_error("Hospital not found", status_code=404)
        for field in ("name", "email", "phone", "address", "city", "state", "postal_code"):
            if field in request.data and request.data[field] is not None:
                setattr(h, field, str(request.data[field]).strip())
        if isinstance(request.data.get("settings"), dict):
            merged = dict(h.settings_json or {})
            merged.update(request.data["settings"])
            h.settings_json = merged
        h.save()
        AuditService.log(
            action="UPDATE_HOSPITAL_SETTINGS",
            resource_type="HOSPITAL",
            resource_id=h.id,
            hospital_id=h.id,
            actor_user=request.user,
            actor_role=get_active_role(request),
        )
        return api_success(HospitalSerializer(h).data, message="Hospital settings updated")


class PlatformSettingsView(APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        return api_success(PlatformSettingSerializer(PlatformSetting.objects.all(), many=True).data)

    def put(self, request):
        key = request.data.get("setting_key")
        val = request.data.get("setting_value")
        if not key or val is None:
            return api_error("setting_key and setting_value are required", status_code=400)
        obj, _ = PlatformSetting.objects.update_or_create(
            setting_key=key,
            defaults={"setting_value": val, "description": request.data.get("description")},
        )
        return api_success(PlatformSettingSerializer(obj).data, message="Platform setting saved")
