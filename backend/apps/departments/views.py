from django.db.models import Q
from django.utils import timezone
from rest_framework import serializers
from rest_framework.views import APIView

from apps.departments.models import Department
from apps.notifications.services import AuditService
from common.pagination import MediCloudePagination
from common.permissions import get_active_hospital_id, get_active_role, require_roles
from common.utils import api_error, api_success


class DepartmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Department
        fields = [
            "id",
            "hospital_id",
            "code",
            "name",
            "description",
            "head_doctor_name",
            "floor",
            "phone_extension",
            "is_active",
            "created_at",
        ]


class DepartmentListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [require_roles("HOSPITAL_ADMIN", "DOCTOR", "RECEPTIONIST", "LAB_TECHNICIAN", "PHARMACIST", "ACCOUNTANT", "PATIENT")()]
        return [require_roles("HOSPITAL_ADMIN")()]

    def get(self, request):
        hid = get_active_hospital_id(request)
        qs = Department.objects.filter(hospital_id=hid, is_deleted=False).order_by("name")
        search = request.query_params.get("search")
        if search:
            qs = qs.filter(Q(name__icontains=search) | Q(code__icontains=search))
        paginator = MediCloudePagination()
        page = paginator.paginate_queryset(qs, request)
        return paginator.get_paginated_response(DepartmentSerializer(page, many=True).data)

    def post(self, request):
        hid = get_active_hospital_id(request)
        code = (request.data.get("code") or "").strip().upper()
        name = (request.data.get("name") or "").strip()
        if not code or not name:
            return api_error("code and name are required", status_code=400)
        if Department.objects.filter(hospital_id=hid, code=code, is_deleted=False).exists():
            return api_error("Department code already exists in this hospital", status_code=409)

        dept = Department.objects.create(
            hospital_id=hid,
            code=code,
            name=name,
            description=request.data.get("description"),
            head_doctor_name=request.data.get("head_doctor_name"),
            floor=request.data.get("floor"),
            phone_extension=request.data.get("phone_extension"),
            is_active=request.data.get("is_active", True),
        )
        AuditService.log(
            action="CREATE_DEPARTMENT",
            resource_type="DEPARTMENT",
            resource_id=dept.id,
            hospital_id=hid,
            actor_user=request.user,
            actor_role=get_active_role(request),
        )
        return api_success(DepartmentSerializer(dept).data, message="Department created", status_code=201)


class DepartmentDetailView(APIView):
    permission_classes = [require_roles("HOSPITAL_ADMIN")]

    def put(self, request, dept_id: int):
        return self._update(request, dept_id)

    def patch(self, request, dept_id: int):
        return self._update(request, dept_id)

    def _update(self, request, dept_id: int):
        hid = get_active_hospital_id(request)
        dept = Department.objects.filter(id=dept_id, hospital_id=hid, is_deleted=False).first()
        if not dept:
            return api_error("Department not found", status_code=404)
        for field in ("name", "description", "head_doctor_name", "floor", "phone_extension", "is_active"):
            if field in request.data:
                setattr(dept, field, request.data[field])
        dept.save()
        return api_success(DepartmentSerializer(dept).data, message="Department updated")

    def delete(self, request, dept_id: int):
        hid = get_active_hospital_id(request)
        dept = Department.objects.filter(id=dept_id, hospital_id=hid, is_deleted=False).first()
        if not dept:
            return api_error("Department not found", status_code=404)
        dept.is_deleted = True
        dept.deleted_at = timezone.now()
        dept.save(update_fields=["is_deleted", "deleted_at"])
        return api_success(None, message="Department archived")
