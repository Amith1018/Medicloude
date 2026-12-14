from django.db import transaction
from apps.accounts.services import AuthService
from apps.departments.models import Department
from apps.hospitals.models import Hospital
from apps.hospitals.serializers import HospitalSerializer
from apps.notifications.services import AuditService


class HospitalService:
    @staticmethod
    @transaction.atomic
    def register_hospital(data: dict, actor_user) -> dict:
        code = data["code"].strip().upper()
        reg_no = data["registration_number"].strip()
        if Hospital.objects.filter(code=code, is_deleted=False).exists():
            raise ValueError("Hospital code already exists")
        if Hospital.objects.filter(registration_number=reg_no, is_deleted=False).exists():
            raise ValueError("Hospital registration number already exists")

        hospital = Hospital.objects.create(
            code=code,
            name=data["name"].strip(),
            email=data["email"].strip().lower(),
            phone=data["phone"].strip(),
            address=data["address"].strip(),
            city=data["city"].strip(),
            state=data["state"].strip(),
            country=data.get("country", "India").strip(),
            postal_code=data.get("postal_code"),
            registration_number=reg_no,
            status=data.get("status", "ACTIVE"),
            subscription_plan=data.get("subscription_plan", "ENTERPRISE"),
            subscription_status="ACTIVE",
            max_users=int(data.get("max_users", 250)),
            settings_json={"currency": "INR", "timezone": "Asia/Kolkata"},
        )

        for d_code, d_name, d_desc in (
            ("GEN", "General Medicine", "Primary outpatient and inpatient care"),
            ("CARD", "Cardiology", "Heart and vascular care"),
            ("ORTH", "Orthopedics", "Bone, joint, and trauma care"),
        ):
            Department.objects.create(hospital=hospital, code=d_code, name=d_name, description=d_desc)

        admin_invitation = None
        if data.get("admin_email") and data.get("admin_name"):
            admin_invitation = AuthService.create_invitation(
                hospital_id=hospital.id,
                invited_by_user=actor_user,
                email=data["admin_email"],
                full_name=data["admin_name"],
                role="HOSPITAL_ADMIN",
                allow_hospital_admin=True,
            )

        AuditService.log(
            action="REGISTER_HOSPITAL",
            resource_type="HOSPITAL",
            resource_id=hospital.id,
            hospital_id=hospital.id,
            actor_user=actor_user,
            actor_role="SUPER_ADMIN",
            details={"code": hospital.code, "name": hospital.name},
        )
        return {"hospital": HospitalSerializer(hospital).data, "admin_invitation": admin_invitation}
