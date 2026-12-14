from datetime import time
from rest_framework import serializers
from rest_framework.views import APIView

from apps.accounts.models import HospitalMembership, User
from apps.departments.models import Department
from apps.doctors.models import Doctor, DoctorSchedule
from apps.hospitals.models import Hospital
from apps.notifications.services import AuditService
from common.pagination import MediCloudePagination
from common.permissions import get_active_hospital_id, get_active_role, require_roles
from common.utils import api_error, api_success


class DoctorScheduleSerializer(serializers.ModelSerializer):
    start_time = serializers.SerializerMethodField()
    end_time = serializers.SerializerMethodField()

    class Meta:
        model = DoctorSchedule
        fields = ["id", "hospital_id", "doctor_id", "day_of_week", "start_time", "end_time", "slot_duration_minutes", "is_active"]

    def get_start_time(self, obj):
        return obj.start_time.strftime("%H:%M") if obj.start_time else None

    def get_end_time(self, obj):
        return obj.end_time.strftime("%H:%M") if obj.end_time else None


class DoctorSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(source="user.full_name", read_only=True)
    email = serializers.EmailField(source="user.email", read_only=True)
    phone = serializers.CharField(source="user.phone", read_only=True)
    department_name = serializers.CharField(source="department.name", read_only=True, allow_null=True)
    consultation_fee = serializers.FloatField()

    class Meta:
        model = Doctor
        fields = [
            "id",
            "hospital_id",
            "user_id",
            "full_name",
            "email",
            "phone",
            "department_id",
            "department_name",
            "license_number",
            "specialization",
            "qualification",
            "experience_years",
            "consultation_fee",
            "is_available",
            "created_at",
        ]


class DoctorListCreateView(APIView):
    allow_no_hospital_for_patient = True

    def get_permissions(self):
        if self.request.method == "GET":
            return [require_roles("HOSPITAL_ADMIN", "DOCTOR", "RECEPTIONIST", "LAB_TECHNICIAN", "PHARMACIST", "ACCOUNTANT", "PATIENT")()]
        return [require_roles("HOSPITAL_ADMIN")()]

    def get(self, request):
        role = get_active_role(request)
        hid = get_active_hospital_id(request)
        if role == "PATIENT" and request.query_params.get("target_hospital_id"):
            hid = int(request.query_params["target_hospital_id"])
            if not Hospital.objects.filter(id=hid, is_deleted=False, status="ACTIVE").exists():
                return api_error("Selected hospital not found or inactive", status_code=404)
        if not hid:
            return api_success([], meta={"page": 1, "per_page": 20, "total": 0, "pages": 0})
        qs = Doctor.objects.select_related("user", "department").filter(hospital_id=hid, is_deleted=False).order_by("-id")
        dept_id = request.query_params.get("department_id")
        available = request.query_params.get("available")
        if dept_id:
            qs = qs.filter(department_id=int(dept_id))
        if available in {"true", "false"}:
            qs = qs.filter(is_available=(available == "true"))
        paginator = MediCloudePagination()
        page = paginator.paginate_queryset(qs, request)
        return paginator.get_paginated_response(DoctorSerializer(page, many=True).data)

    def post(self, request):
        hid = get_active_hospital_id(request)
        user_id = request.data.get("user_id")
        if not user_id:
            return api_error("user_id is required (or invite doctor via /users/invitations/)", status_code=400)
        user = User.objects.filter(id=user_id, is_deleted=False).first()
        if not user:
            return api_error("User not found", status_code=404)
        HospitalMembership.objects.get_or_create(
            user=user,
            hospital_id=hid,
            defaults={"role": "DOCTOR", "department_id": request.data.get("department_id"), "is_active": True},
        )
        doc = Doctor.objects.create(
            hospital_id=hid,
            user=user,
            department_id=request.data.get("department_id"),
            license_number=request.data.get("license_number", f"MED-{user.id:05d}"),
            specialization=request.data.get("specialization", "General Medicine"),
            qualification=request.data.get("qualification", "MBBS, MD"),
            experience_years=int(request.data.get("experience_years", 0)),
            consultation_fee=request.data.get("consultation_fee", 500),
        )
        return api_success(DoctorSerializer(doc).data, message="Doctor profile created", status_code=201)


class DoctorDetailView(APIView):
    permission_classes = [require_roles("HOSPITAL_ADMIN", "DOCTOR", "RECEPTIONIST", "PATIENT")]

    def get(self, request, doctor_id: int):
        hid = get_active_hospital_id(request)
        doc = Doctor.objects.select_related("user", "department").filter(id=doctor_id, hospital_id=hid, is_deleted=False).first()
        if not doc:
            return api_error("Doctor not found", status_code=404)
        data = DoctorSerializer(doc).data
        data["schedules"] = DoctorScheduleSerializer(doc.schedules.filter(is_active=True), many=True).data
        return api_success(data)

    def put(self, request, doctor_id: int):
        return self._update(request, doctor_id)

    def patch(self, request, doctor_id: int):
        return self._update(request, doctor_id)

    def _update(self, request, doctor_id: int):
        hid = get_active_hospital_id(request)
        role = get_active_role(request)
        if role not in {"HOSPITAL_ADMIN", "DOCTOR"}:
            return api_error("Forbidden", status_code=403)
        doc = Doctor.objects.filter(id=doctor_id, hospital_id=hid, is_deleted=False).first()
        if not doc:
            return api_error("Doctor not found", status_code=404)
        if role == "DOCTOR" and doc.user_id != request.user.id:
            return api_error("Forbidden: cannot edit another doctor's profile", status_code=403)

        if request.data.get("department_id"):
            dept = Department.objects.filter(id=int(request.data["department_id"]), hospital_id=hid, is_deleted=False).first()
            if not dept:
                return api_error("Department does not belong to this hospital", status_code=400)
            doc.department = dept
        for field in ("specialization", "qualification", "experience_years", "consultation_fee", "is_available", "license_number"):
            if field in request.data:
                setattr(doc, field, request.data[field])
        doc.save()
        AuditService.log(
            action="UPDATE_DOCTOR",
            resource_type="DOCTOR",
            resource_id=doc.id,
            hospital_id=hid,
            actor_user=request.user,
            actor_role=role,
        )
        return api_success(DoctorSerializer(doc).data, message="Doctor profile updated")


class DoctorSchedulesView(APIView):
    permission_classes = [require_roles("HOSPITAL_ADMIN", "DOCTOR", "RECEPTIONIST", "PATIENT")]

    def get(self, request, doctor_id: int):
        hid = get_active_hospital_id(request)
        doc = Doctor.objects.filter(id=doctor_id, hospital_id=hid, is_deleted=False).first()
        if not doc:
            return api_error("Doctor not found", status_code=404)
        schedules = DoctorSchedule.objects.filter(hospital_id=hid, doctor=doc, is_active=True)
        return api_success(DoctorScheduleSerializer(schedules, many=True).data)

    def post(self, request, doctor_id: int):
        hid = get_active_hospital_id(request)
        role = get_active_role(request)
        if role not in {"HOSPITAL_ADMIN", "DOCTOR"}:
            return api_error("Forbidden", status_code=403)
        doc = Doctor.objects.filter(id=doctor_id, hospital_id=hid, is_deleted=False).first()
        if not doc:
            return api_error("Doctor not found", status_code=404)
        if role == "DOCTOR" and doc.user_id != request.user.id:
            return api_error("Forbidden", status_code=403)

        st_parts = str(request.data["start_time"]).split(":")
        et_parts = str(request.data["end_time"]).split(":")
        start_t = time(int(st_parts[0]), int(st_parts[1]))
        end_t = time(int(et_parts[0]), int(et_parts[1]))
        if start_t >= end_t:
            return api_error("end_time must be after start_time", status_code=400)

        sched = DoctorSchedule.objects.create(
            hospital_id=hid,
            doctor=doc,
            day_of_week=int(request.data["day_of_week"]),
            start_time=start_t,
            end_time=end_t,
            slot_duration_minutes=int(request.data.get("slot_duration_minutes", 30)),
            is_active=True,
        )
        return api_success(DoctorScheduleSerializer(sched).data, message="Schedule slot added", status_code=201)
