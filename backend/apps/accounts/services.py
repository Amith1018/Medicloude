import hmac
import uuid
from datetime import timedelta
from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import (
    HospitalMembership,
    Invitation,
    OTPVerification,
    STAFF_ROLES,
    User,
    UserSession,
)
from apps.doctors.models import Doctor
from apps.hospitals.models import Hospital
from apps.notifications.services import AuditService
from apps.patients.models import Patient, PatientHospitalLink
from common.utils import (
    LambdaDispatcher,
    future_utc,
    generate_numeric_otp,
    generate_secure_token,
    hash_otp,
    hash_token,
    verify_otp_hash,
)


def _get_client_ip(request) -> str | None:
    if not request:
        return None
    xff = request.META.get("HTTP_X_FORWARDED_FOR")
    if xff:
        return xff.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR")


def serialize_user(user: User, include_memberships: bool = False) -> dict:
    data = {
        "id": user.id,
        "email": user.email,
        "phone": user.phone,
        "full_name": user.full_name,
        "avatar_url": user.avatar_url,
        "is_super_admin": user.is_super_admin,
        "is_email_verified": user.is_email_verified,
        "is_phone_verified": user.is_phone_verified,
        "status": user.status,
        "last_login_at": user.last_login.isoformat() if user.last_login else None,
        "created_at": user.created_at.isoformat() if user.created_at else None,
    }
    if include_memberships:
        memberships = (
            user.memberships.select_related("hospital")
            .filter(is_active=True, hospital__is_deleted=False)
            .order_by("-is_primary", "id")
        )
        data["memberships"] = [
            {
                "id": m.id,
                "user_id": m.user_id,
                "hospital_id": m.hospital_id,
                "hospital_name": m.hospital.name,
                "hospital_code": m.hospital.code,
                "hospital_status": m.hospital.status,
                "role": m.role,
                "department_id": m.department_id,
                "is_active": m.is_active,
                "is_primary": m.is_primary,
            }
            for m in memberships
        ]
    return data


class AuthService:
    @staticmethod
    @transaction.atomic
    def bootstrap_super_admin(email: str, password: str, full_name: str, phone: str | None = None) -> User:
        if User.objects.filter(is_super_admin=True, is_deleted=False).exists():
            raise ValueError("Super Admin already exists")
        user = User.objects.create_superuser(
            email=email.strip().lower(),
            password=password,
            full_name=full_name.strip(),
            phone=phone,
            is_phone_verified=bool(phone),
        )
        AuditService.log(
            action="BOOTSTRAP_SUPER_ADMIN",
            resource_type="USER",
            resource_id=user.id,
            actor_user=user,
            actor_role="SUPER_ADMIN",
        )
        return user

    @staticmethod
    def issue_tokens(user: User, hospital_id: int | None, role: str, request=None) -> tuple[str, str]:
        refresh = RefreshToken.for_user(user)
        refresh["role"] = role
        refresh["hospital_id"] = hospital_id
        refresh["is_super_admin"] = user.is_super_admin

        access = refresh.access_token
        access["role"] = role
        access["hospital_id"] = hospital_id
        access["is_super_admin"] = user.is_super_admin

        UserSession.objects.create(
            user=user,
            jti=str(access["jti"]),
            refresh_jti=str(refresh["jti"]),
            active_hospital_id=hospital_id,
            ip_address=_get_client_ip(request),
            user_agent=(request.META.get("HTTP_USER_AGENT", "")[:255] if request else ""),
            expires_at=future_utc(days=7),
            is_revoked=False,
        )
        return str(access), str(refresh)

    @staticmethod
    def login(email: str, password: str, hospital_id: int | None = None, request=None) -> dict:
        user = User.objects.filter(email=email.strip().lower(), is_deleted=False).first()
        if not user:
            raise ValueError("Invalid email or password")

        now = timezone.now()
        if user.locked_until and user.locked_until > now:
            raise ValueError("Account temporarily locked due to repeated failed attempts. Try again later.")

        if user.status == "SUSPENDED" or not user.is_active:
            raise PermissionError("Account is suspended")

        if not user.check_password(password):
            user.failed_login_attempts = (user.failed_login_attempts or 0) + 1
            if user.failed_login_attempts >= 5:
                user.locked_until = future_utc(minutes=15)
            user.save(update_fields=["failed_login_attempts", "locked_until"])
            AuditService.log(
                action="LOGIN_FAILED",
                resource_type="USER",
                resource_id=user.id,
                actor_user=user,
                status="FAILED",
                ip_address=_get_client_ip(request),
            )
            raise ValueError("Invalid email or password")

        user.failed_login_attempts = 0
        user.locked_until = None
        user.last_login = now
        user.save(update_fields=["failed_login_attempts", "locked_until", "last_login"])

        if user.is_super_admin:
            active_role = "SUPER_ADMIN"
            active_hospital_id = hospital_id
        else:
            active_memberships = list(
                HospitalMembership.objects.select_related("hospital")
                .filter(
                    user=user,
                    is_active=True,
                    hospital__is_deleted=False,
                    hospital__status="ACTIVE",
                )
                .order_by("-is_primary", "id")
            )
            if not active_memberships:
                if Patient.objects.filter(user=user, is_deleted=False).exists():
                    active_role = "PATIENT"
                    active_hospital_id = None
                else:
                    raise PermissionError("No active hospital membership found or hospital is suspended")
            else:
                if hospital_id is not None:
                    selected = next((m for m in active_memberships if m.hospital_id == hospital_id), None)
                    if not selected:
                        raise PermissionError("You do not have an active membership for the requested hospital")
                else:
                    selected = active_memberships[0]
                active_role = selected.role
                active_hospital_id = selected.hospital_id

        access_token, refresh_token = AuthService.issue_tokens(user, active_hospital_id, active_role, request=request)
        AuditService.log(
            action="LOGIN_SUCCESS",
            resource_type="USER",
            resource_id=user.id,
            hospital_id=active_hospital_id,
            actor_user=user,
            actor_role=active_role,
            ip_address=_get_client_ip(request),
        )
        return {
            "access_token": access_token,
            "refresh_token": refresh_token,
            "user": serialize_user(user, include_memberships=True),
            "active_role": active_role,
            "active_hospital_id": active_hospital_id,
        }

    @staticmethod
    def refresh_token(raw_refresh: str, request=None) -> dict:
        try:
            token = RefreshToken(raw_refresh)
            refresh_jti = str(token["jti"])
            user_id = int(token["user_id"])
            role = token.get("role")
            hospital_id = token.get("hospital_id")
        except Exception as exc:
            raise PermissionError("Refresh token is invalid or expired") from exc

        session = UserSession.objects.filter(refresh_jti=refresh_jti, user_id=user_id).first()
        if not session or session.is_revoked:
            raise PermissionError("Refresh token is invalid or revoked")

        user = User.objects.filter(id=user_id, is_deleted=False).first()
        if not user or user.status == "SUSPENDED" or not user.is_active:
            raise PermissionError("User account is inactive or suspended")

        # Rotate & blacklist old refresh token
        session.is_revoked = True
        session.save(update_fields=["is_revoked"])
        try:
            token.blacklist()
        except Exception:
            pass

        access_token, new_refresh = AuthService.issue_tokens(user, hospital_id, role, request=request)
        return {
            "access_token": access_token,
            "refresh_token": new_refresh,
            "active_role": role,
            "active_hospital_id": hospital_id,
        }

    @staticmethod
    def logout(user: User, jti: str | None, raw_refresh: str | None = None):
        if jti:
            UserSession.objects.filter(jti=jti, user=user).update(is_revoked=True)
        if raw_refresh:
            try:
                token = RefreshToken(raw_refresh)
                UserSession.objects.filter(refresh_jti=str(token["jti"]), user=user).update(is_revoked=True)
                token.blacklist()
            except Exception:
                pass
        AuditService.log(action="LOGOUT", resource_type="USER_SESSION", resource_id=jti, actor_user=user)

    @staticmethod
    def switch_hospital(user: User, target_hospital_id: int, request=None) -> dict:
        if user.is_super_admin:
            hospital = Hospital.objects.filter(id=target_hospital_id, is_deleted=False).first()
            if not hospital:
                raise ValueError("Hospital not found")
            role = "SUPER_ADMIN"
        else:
            membership = (
                HospitalMembership.objects.select_related("hospital")
                .filter(user=user, hospital_id=target_hospital_id, is_active=True)
                .first()
            )
            if not membership:
                raise PermissionError("Forbidden: no membership in target hospital")
            if membership.hospital.is_deleted or membership.hospital.status != "ACTIVE":
                raise PermissionError("Target hospital is not active")
            role = membership.role

        access_token, refresh_token = AuthService.issue_tokens(user, target_hospital_id, role, request=request)
        AuditService.log(
            action="SWITCH_HOSPITAL",
            resource_type="HOSPITAL",
            resource_id=target_hospital_id,
            hospital_id=target_hospital_id,
            actor_user=user,
            actor_role=role,
            ip_address=_get_client_ip(request),
        )
        return {
            "access_token": access_token,
            "refresh_token": refresh_token,
            "active_role": role,
            "active_hospital_id": target_hospital_id,
            "user": serialize_user(user, include_memberships=True),
        }

    @staticmethod
    @transaction.atomic
    def register_patient(data: dict, request=None) -> dict:
        email = data["email"].strip().lower()
        if User.objects.filter(email=email, is_deleted=False).exists():
            raise ValueError("An account with this email already exists")

        # Privileged roles are NEVER accepted from public patient registration
        user = User.objects.create_user(
            email=email,
            password=data["password"],
            phone=data["phone"].strip(),
            full_name=data["full_name"].strip(),
            is_super_admin=False,
            is_email_verified=False,
            status="ACTIVE",
        )

        patient = Patient.objects.create(
            user=user,
            mrn=f"MRN-{uuid.uuid4().hex[:8].upper()}",
            full_name=user.full_name,
            email=user.email,
            phone=user.phone,
            date_of_birth=data.get("date_of_birth"),
            gender=data.get("gender"),
            blood_group=data.get("blood_group"),
            address=data.get("address"),
            emergency_contact_name=data.get("emergency_contact_name"),
            emergency_contact_phone=data.get("emergency_contact_phone"),
        )

        hospital_id = data.get("hospital_id")
        if hospital_id:
            hospital = Hospital.objects.filter(id=int(hospital_id), is_deleted=False, status="ACTIVE").first()
            if not hospital:
                raise ValueError("Selected hospital is invalid or not active")
            HospitalMembership.objects.create(
                user=user,
                hospital=hospital,
                role="PATIENT",
                is_active=True,
                is_primary=True,
            )
            PatientHospitalLink.objects.create(
                patient=patient,
                hospital=hospital,
                hospital_patient_code=f"{hospital.code}-{patient.id:05d}",
                status="VERIFIED",
            )

        otp_info = AuthService.issue_otp(target=user.email, channel="EMAIL", purpose="EMAIL_VERIFY", user=user)
        AuditService.log(
            action="PATIENT_SELF_REGISTER",
            resource_type="PATIENT",
            resource_id=patient.id,
            hospital_id=hospital_id,
            actor_user=user,
            actor_role="PATIENT",
            ip_address=_get_client_ip(request),
        )
        result = {
            "user": serialize_user(user, include_memberships=True),
            "patient": {
                "id": patient.id,
                "mrn": patient.mrn,
                "full_name": patient.full_name,
                "email": patient.email,
                "phone": patient.phone,
            },
        }
        if getattr(settings, "TESTING", False):
            result["dev_otp_preview"] = otp_info.get("dev_otp")
        return result

    @staticmethod
    def issue_otp(target: str, channel: str = "EMAIL", purpose: str = "EMAIL_VERIFY", user: User | None = None) -> dict:
        clean_target = target.strip().lower()
        if user is None:
            user = User.objects.filter(email=clean_target, is_deleted=False).first()

        OTPVerification.objects.filter(target=clean_target, purpose=purpose, is_used=False).update(is_used=True)

        otp_code = generate_numeric_otp(6)
        OTPVerification.objects.create(
            user=user,
            target=clean_target,
            channel=channel,
            purpose=purpose,
            otp_hash=hash_otp(otp_code, clean_target),
            attempts=0,
            max_attempts=settings.OTP_MAX_ATTEMPTS,
            is_used=False,
            expires_at=future_utc(minutes=settings.OTP_EXPIRY_MINUTES),
        )

        # Direct Lambda / SMTP notification dispatch (otp_code redacted in logs)
        LambdaDispatcher.send_otp(channel=channel, recipient=clean_target, purpose=purpose)
        email_template = "password_reset" if purpose == "PASSWORD_RESET" else "otp_verification"
        email_subject = (
            "MediCloude Password Reset Code"
            if purpose == "PASSWORD_RESET"
            else "MediCloude Verification Code"
        )
        LambdaDispatcher.send_email(
            template=email_template,
            recipient=clean_target,
            subject=email_subject,
            variables={
                "purpose": purpose,
                "expires_minutes": settings.OTP_EXPIRY_MINUTES,
                "otp_code": otp_code,
            },
        )

        resp = {
            "target": clean_target,
            "purpose": purpose,
            "channel": channel,
            "expires_in_seconds": settings.OTP_EXPIRY_MINUTES * 60,
        }
        if getattr(settings, "TESTING", False):
            resp["dev_otp"] = otp_code
        return resp

    @staticmethod
    def verify_otp(target: str, otp_code: str, purpose: str = "EMAIL_VERIFY") -> dict:
        clean_target = target.strip().lower()
        record = (
            OTPVerification.objects.filter(target=clean_target, purpose=purpose, is_used=False)
            .order_by("-id")
            .first()
        )
        if not record:
            raise ValueError("No active verification code found. Please request a new code.")
        if record.expires_at < timezone.now():
            record.is_used = True
            record.save(update_fields=["is_used"])
            raise ValueError("Verification code has expired. Please request a new code.")
        if record.attempts >= record.max_attempts:
            record.is_used = True
            record.save(update_fields=["is_used"])
            raise ValueError("Maximum verification attempts exceeded. Please request a new code.")

        if not verify_otp_hash(otp_code.strip(), clean_target, record.otp_hash):
            record.attempts += 1
            if record.attempts >= record.max_attempts:
                record.is_used = True
            record.save(update_fields=["attempts", "is_used"])
            remaining = max(0, record.max_attempts - record.attempts)
            if remaining == 0:
                raise ValueError("Invalid verification code. Maximum attempts exceeded — please request a new code.")
            raise ValueError(f"Invalid verification code ({remaining} attempt{'s' if remaining != 1 else ''} remaining).")

        record.is_used = True
        record.save(update_fields=["is_used"])
        if record.user:
            if record.channel == "EMAIL":
                record.user.is_email_verified = True
                record.user.save(update_fields=["is_email_verified"])
            else:
                record.user.is_phone_verified = True
                record.user.save(update_fields=["is_phone_verified"])

        result = {"verified": True}
        if purpose == "PASSWORD_RESET":
            OTPVerification.objects.filter(
                target=clean_target, purpose="PASSWORD_RESET_TOKEN", is_used=False
            ).update(is_used=True)
            reset_token = generate_secure_token(32)
            OTPVerification.objects.create(
                user=record.user,
                target=clean_target,
                channel="EMAIL",
                purpose="PASSWORD_RESET_TOKEN",
                otp_hash=hash_token(reset_token),
                attempts=0,
                max_attempts=1,
                is_used=False,
                expires_at=future_utc(minutes=15),
            )
            result["reset_token"] = reset_token
        return result

    @staticmethod
    def create_invitation(
        hospital_id: int,
        invited_by_user: User | None,
        email: str,
        full_name: str,
        role: str,
        department_id: int | None = None,
        specialization: str | None = None,
        allow_hospital_admin: bool = False,
    ) -> dict:
        allowed = STAFF_ROLES if allow_hospital_admin else tuple(r for r in STAFF_ROLES if r != "HOSPITAL_ADMIN")
        if role not in allowed:
            raise ValueError(f"Role '{role}' cannot be invited through this workflow")

        hospital = Hospital.objects.filter(id=hospital_id, is_deleted=False).first()
        if not hospital:
            raise ValueError("Hospital not found")

        raw_token = generate_secure_token(32)
        invitation = Invitation.objects.create(
            hospital=hospital,
            invited_by_user=invited_by_user,
            email=email.strip().lower(),
            full_name=full_name.strip(),
            role=role,
            department_id=department_id,
            specialization=specialization,
            token_hash=hash_token(raw_token),
            status="PENDING",
            expires_at=future_utc(hours=settings.INVITATION_EXPIRY_HOURS),
        )

        accept_url = f"{settings.FRONTEND_URL}/accept-invitation?token={raw_token}"
        LambdaDispatcher.send_email(
            template="staff_invitation",
            recipient=invitation.email,
            subject=f"Invitation to join {hospital.name} on MediCloude",
            variables={
                "full_name": invitation.full_name,
                "hospital_name": hospital.name,
                "role": invitation.role,
                "accept_url": accept_url,
            },
        )
        AuditService.log(
            action="CREATE_INVITATION",
            resource_type="INVITATION",
            resource_id=invitation.id,
            hospital_id=hospital.id,
            actor_user=invited_by_user,
            details={"role": role, "email": invitation.email},
        )
        result = {
            "id": invitation.id,
            "hospital_id": invitation.hospital_id,
            "hospital_name": hospital.name,
            "email": invitation.email,
            "full_name": invitation.full_name,
            "role": invitation.role,
            "department_id": invitation.department_id,
            "specialization": invitation.specialization,
            "status": invitation.status,
            "expires_at": invitation.expires_at.isoformat(),
            "created_at": invitation.created_at.isoformat(),
        }
        if settings.DEBUG or getattr(settings, "TESTING", False):
            result["dev_invitation_token"] = raw_token
        return result

    @staticmethod
    def validate_invitation(raw_token: str) -> dict:
        invitation = (
            Invitation.objects.select_related("hospital", "department")
            .filter(token_hash=hash_token(raw_token.strip()))
            .first()
        )
        if not invitation:
            raise ValueError("Invalid invitation token")
        if invitation.status == "ACCEPTED":
            raise ValueError("This invitation has already been used")
        if invitation.status == "REVOKED":
            raise ValueError("This invitation has been revoked")
        if invitation.status == "EXPIRED" or invitation.expires_at < timezone.now():
            if invitation.status == "PENDING":
                invitation.status = "EXPIRED"
                invitation.save(update_fields=["status"])
            raise ValueError("Invitation token has expired")
        if invitation.hospital.is_deleted or invitation.hospital.status != "ACTIVE":
            raise ValueError("The inviting hospital is not currently active")
        return {
            "valid": True,
            "email": invitation.email,
            "full_name": invitation.full_name,
            "role": invitation.role,
            "hospital_id": invitation.hospital_id,
            "hospital_name": invitation.hospital.name,
            "hospital_code": invitation.hospital.code,
            "department_name": invitation.department.name if invitation.department else None,
            "specialization": invitation.specialization,
            "expires_at": invitation.expires_at.isoformat(),
        }

    @staticmethod
    @transaction.atomic
    def accept_invitation(
        raw_token: str,
        password: str,
        phone: str | None = None,
        license_number: str | None = None,
        qualification: str | None = None,
    ) -> dict:
        invitation = Invitation.objects.select_related("hospital").filter(token_hash=hash_token(raw_token.strip())).first()
        if not invitation:
            raise ValueError("Invalid invitation token")
        if invitation.status != "PENDING":
            raise ValueError("Invitation has already been used or revoked")
        if invitation.expires_at < timezone.now():
            invitation.status = "EXPIRED"
            invitation.save(update_fields=["status"])
            raise ValueError("Invitation token has expired")

        user = User.objects.filter(email=invitation.email, is_deleted=False).first()
        if not user:
            user = User.objects.create_user(
                email=invitation.email,
                password=password,
                phone=phone,
                full_name=invitation.full_name,
                is_super_admin=False,
                is_email_verified=True,
                is_phone_verified=bool(phone),
                status="ACTIVE",
            )
        else:
            if phone:
                user.phone = phone
            user.set_password(password)
            user.is_email_verified = True
            user.save()

        has_primary = HospitalMembership.objects.filter(user=user, is_primary=True).exists()
        membership, created = HospitalMembership.objects.get_or_create(
            user=user,
            hospital=invitation.hospital,
            defaults={
                "role": invitation.role,
                "department_id": invitation.department_id,
                "is_active": True,
                "is_primary": not has_primary,
            },
        )
        if not created:
            membership.role = invitation.role
            membership.department_id = invitation.department_id
            membership.is_active = True
            membership.save()

        if invitation.role == "DOCTOR":
            Doctor.objects.get_or_create(
                hospital=invitation.hospital,
                user=user,
                defaults={
                    "department_id": invitation.department_id,
                    "license_number": license_number or f"MED-{user.id:05d}",
                    "specialization": invitation.specialization or "General Medicine",
                    "qualification": qualification or "MBBS, MD",
                },
            )

        invitation.status = "ACCEPTED"
        invitation.accepted_at = timezone.now()
        invitation.save(update_fields=["status", "accepted_at"])

        AuditService.log(
            action="ACCEPT_INVITATION",
            resource_type="INVITATION",
            resource_id=invitation.id,
            hospital_id=invitation.hospital_id,
            actor_user=user,
            actor_role=invitation.role,
        )
        return {
            "user": serialize_user(user, include_memberships=True),
            "hospital_id": invitation.hospital_id,
            "role": invitation.role,
        }

    @staticmethod
    @transaction.atomic
    def create_staff_member(
        *,
        hospital_id: int,
        created_by_user: User | None,
        actor_role: str,
        email: str,
        full_name: str,
        role: str,
        password: str,
        phone: str | None = None,
        department_id: int | None = None,
        specialization: str | None = None,
        license_number: str | None = None,
        qualification: str | None = None,
        experience_years: int = 0,
        consultation_fee=500,
    ) -> dict:
        from apps.departments.models import Department

        allowed = STAFF_ROLES if actor_role == "SUPER_ADMIN" else tuple(r for r in STAFF_ROLES if r != "HOSPITAL_ADMIN")
        if role not in allowed:
            raise ValueError(f"Role '{role}' cannot be added through staff creation")

        hospital = Hospital.objects.filter(id=hospital_id, is_deleted=False, status="ACTIVE").first()
        if not hospital:
            raise ValueError("Active hospital not found")

        if department_id is not None:
            dept = Department.objects.filter(id=department_id, hospital_id=hospital.id, is_deleted=False).first()
            if not dept:
                raise ValueError("Selected department does not belong to your hospital")

        clean_email = email.strip().lower()
        if User.objects.filter(email=clean_email, is_deleted=False).exists():
            raise ValueError("A user with this email already exists")

        clean_phone = phone.strip() if phone else None
        user = User.objects.create_user(
            email=clean_email,
            password=password,
            phone=clean_phone,
            full_name=full_name.strip(),
            is_super_admin=False,
            is_email_verified=True,
            is_phone_verified=bool(clean_phone),
            status="ACTIVE",
        )

        HospitalMembership.objects.create(
            user=user,
            hospital=hospital,
            role=role,
            department_id=department_id,
            is_active=True,
            is_primary=True,
        )

        doctor_profile = None
        if role == "DOCTOR":
            doctor_profile = Doctor.objects.create(
                hospital=hospital,
                user=user,
                department_id=department_id,
                license_number=(license_number or "").strip() or f"MED-{user.id:05d}",
                specialization=(specialization or "").strip() or "General Medicine",
                qualification=(qualification or "").strip() or "MBBS, MD",
                experience_years=experience_years or 0,
                consultation_fee=consultation_fee if consultation_fee is not None else 500,
                is_available=True,
            )

        AuditService.log(
            action="CREATE_STAFF_MEMBER",
            resource_type="USER",
            resource_id=user.id,
            hospital_id=hospital.id,
            actor_user=created_by_user,
            actor_role=actor_role,
            details={"role": role, "email": user.email},
        )

        user_data = serialize_user(user, include_memberships=True)
        user_data["role"] = role
        user_data["membership_active"] = True
        user_data["department_id"] = department_id
        if doctor_profile:
            user_data["doctor_id"] = doctor_profile.id
        return user_data

    @staticmethod
    @transaction.atomic
    def reset_password_with_otp(
        email: str,
        otp_code: str | None = None,
        new_password: str = "",
        reset_token: str | None = None,
    ):
        clean_email = email.strip().lower()
        if reset_token:
            token_record = (
                OTPVerification.objects.filter(
                    target=clean_email, purpose="PASSWORD_RESET_TOKEN", is_used=False
                )
                .order_by("-id")
                .first()
            )
            if not token_record or token_record.expires_at < timezone.now():
                if token_record and not token_record.is_used:
                    token_record.is_used = True
                    token_record.save(update_fields=["is_used"])
                raise ValueError("Reset session has expired. Please verify a new code.")
            if not hmac.compare_digest(hash_token(reset_token.strip()), token_record.otp_hash):
                raise ValueError("Invalid password reset token.")
            token_record.is_used = True
            token_record.save(update_fields=["is_used"])
        elif otp_code:
            AuthService.verify_otp(target=clean_email, otp_code=otp_code, purpose="PASSWORD_RESET")
        else:
            raise ValueError("Verification code or reset token is required.")

        user = User.objects.filter(email=clean_email, is_deleted=False).first()
        if not user:
            raise ValueError("User not found")
        user.set_password(new_password)
        user.failed_login_attempts = 0
        user.locked_until = None
        user.save(update_fields=["password", "failed_login_attempts", "locked_until"])
        UserSession.objects.filter(user=user, is_revoked=False).update(is_revoked=True)
        AuditService.log(action="PASSWORD_RESET", resource_type="USER", resource_id=user.id, actor_user=user)
        return True
