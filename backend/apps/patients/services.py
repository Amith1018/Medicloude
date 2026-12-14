import uuid
from datetime import date
from django.db import transaction
from apps.accounts.models import HospitalMembership, User
from apps.hospitals.models import Hospital
from apps.notifications.services import AuditService
from apps.patients.models import Patient, PatientHospitalLink, PatientSharingConsent


def _parse_date(val) -> date | None:
    if not val:
        return None
    if isinstance(val, date):
        return val
    return date.fromisoformat(str(val))


def serialize_patient(patient: Patient, include_clinical: bool = True) -> dict:
    data = {
        "id": patient.id,
        "user_id": patient.user_id,
        "mrn": patient.mrn,
        "full_name": patient.full_name,
        "email": patient.email,
        "phone": patient.phone,
        "date_of_birth": patient.date_of_birth.isoformat() if patient.date_of_birth else None,
        "gender": patient.gender,
        "blood_group": patient.blood_group,
        "address": patient.address,
        "emergency_contact_name": patient.emergency_contact_name,
        "emergency_contact_phone": patient.emergency_contact_phone,
        "created_at": patient.created_at.isoformat() if patient.created_at else None,
    }
    if include_clinical:
        data["allergies"] = patient.allergies
        data["chronic_conditions"] = patient.chronic_conditions
    return data


class PatientService:
    @staticmethod
    def verify_patient_in_hospital(patient_id: int, hospital_id: int) -> Patient:
        patient = Patient.objects.filter(id=patient_id, is_deleted=False).first()
        if not patient:
            raise ValueError("Patient not found")
        if not PatientHospitalLink.objects.filter(patient=patient, hospital_id=hospital_id, status="VERIFIED").exists():
            raise PermissionError("Patient does not belong to this hospital")
        return patient

    @staticmethod
    @transaction.atomic
    def register_patient_by_staff(hospital_id: int, actor_user: User, actor_role: str, data: dict) -> Patient:
        email = (data.get("email") or "").strip().lower() or None
        phone = data["phone"].strip()

        patient = Patient.objects.filter(email=email, is_deleted=False).first() if email else None
        if not patient:
            user = None
            if email:
                user = User.objects.filter(email=email, is_deleted=False).first()
                if not user:
                    user = User.objects.create_user(
                        email=email,
                        password=data.get("password") or uuid.uuid4().hex,
                        phone=phone,
                        full_name=data["full_name"].strip(),
                        is_super_admin=False,
                        status="ACTIVE",
                    )
            patient = Patient.objects.create(
                user=user,
                mrn=f"MRN-{uuid.uuid4().hex[:8].upper()}",
                full_name=data["full_name"].strip(),
                email=email,
                phone=phone,
                date_of_birth=_parse_date(data.get("date_of_birth")),
                gender=data.get("gender"),
                blood_group=data.get("blood_group"),
                address=data.get("address"),
                emergency_contact_name=data.get("emergency_contact_name"),
                emergency_contact_phone=data.get("emergency_contact_phone"),
                allergies=data.get("allergies"),
                chronic_conditions=data.get("chronic_conditions"),
            )

        hospital = Hospital.objects.get(id=hospital_id)
        PatientHospitalLink.objects.get_or_create(
            patient=patient,
            hospital=hospital,
            defaults={
                "hospital_patient_code": f"{hospital.code}-{patient.id:05d}",
                "status": "VERIFIED",
                "verified_by_user": actor_user,
            },
        )
        if patient.user_id:
            HospitalMembership.objects.get_or_create(
                user_id=patient.user_id,
                hospital=hospital,
                defaults={"role": "PATIENT", "is_active": True, "is_primary": True},
            )

        AuditService.log(
            action="REGISTER_PATIENT",
            resource_type="PATIENT",
            resource_id=patient.id,
            hospital_id=hospital_id,
            actor_user=actor_user,
            actor_role=actor_role,
        )
        return patient

    @staticmethod
    @transaction.atomic
    def link_patient_to_hospital(patient_id: int, hospital_id: int, actor_user: User, actor_role: str) -> PatientHospitalLink:
        patient = Patient.objects.filter(id=patient_id, is_deleted=False).first()
        if not patient:
            raise ValueError("Patient not found")
        hospital = Hospital.objects.filter(id=hospital_id, is_deleted=False, status="ACTIVE").first()
        if not hospital:
            raise ValueError("Hospital not found or inactive")

        link, _ = PatientHospitalLink.objects.get_or_create(
            patient=patient,
            hospital=hospital,
            defaults={
                "hospital_patient_code": f"{hospital.code}-{patient.id:05d}",
                "status": "VERIFIED",
                "verified_by_user": actor_user,
            },
        )
        if patient.user_id:
            HospitalMembership.objects.get_or_create(
                user_id=patient.user_id,
                hospital=hospital,
                defaults={"role": "PATIENT", "is_active": True},
            )
        AuditService.log(
            action="LINK_PATIENT_HOSPITAL",
            resource_type="PATIENT_HOSPITAL_LINK",
            resource_id=link.id,
            hospital_id=hospital_id,
            actor_user=actor_user,
            actor_role=actor_role,
        )
        return link

    @staticmethod
    def grant_sharing_consent(
        patient_id: int,
        source_hospital_id: int,
        target_hospital_id: int,
        actor_user: User,
        actor_role: str,
        scope: str = "CLINICAL_SUMMARY",
    ) -> PatientSharingConsent:
        if source_hospital_id == target_hospital_id:
            raise ValueError("Source and target hospitals must be different")
        if not PatientHospitalLink.objects.filter(
            patient_id=patient_id, hospital_id=source_hospital_id, status="VERIFIED"
        ).exists():
            raise ValueError("Patient is not linked to the source hospital")
        if not Hospital.objects.filter(id=target_hospital_id, is_deleted=False, status="ACTIVE").exists():
            raise ValueError("Target hospital not found or inactive")

        consent = PatientSharingConsent.objects.create(
            patient_id=patient_id,
            source_hospital_id=source_hospital_id,
            target_hospital_id=target_hospital_id,
            granted_by_user=actor_user,
            scope=scope,
            status="GRANTED",
        )
        AuditService.log(
            action="GRANT_PATIENT_SHARING_CONSENT",
            resource_type="PATIENT_SHARING_CONSENT",
            resource_id=consent.id,
            hospital_id=source_hospital_id,
            actor_user=actor_user,
            actor_role=actor_role,
            details={"patient_id": patient_id, "target_hospital_id": target_hospital_id, "scope": scope},
        )
        return consent
