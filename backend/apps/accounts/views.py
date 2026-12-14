from django.conf import settings
from django.db.models import Q
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import status
from rest_framework.authentication import CSRFCheck
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.accounts.models import HospitalMembership, Invitation, User, UserSession
from apps.accounts.permissions import CanManageUsers
from apps.accounts.serializers import (
    InvitationAcceptSerializer,
    InvitationCreateSerializer,
    InvitationValidateSerializer,
    LoginSerializer,
    OTPSendSerializer,
    OTPVerifySerializer,
    PatientRegisterSerializer,
    ResetPasswordSerializer,
    StaffCreateSerializer,
)
from apps.accounts.services import AuthService, serialize_user
from apps.hospitals.models import Hospital
from apps.notifications.services import AuditService
from common.pagination import MediCloudePagination
from common.permissions import get_active_hospital_id, get_active_role, require_roles
from common.utils import api_error, api_success

REFRESH_COOKIE_NAME = "mc_refresh_token"
REFRESH_COOKIE_PATH = "/api/v1/auth/"


def _enforce_csrf(request):
    check = CSRFCheck(lambda r: None)
    check.process_request(request)
    reason = check.process_view(request, None, (), {})
    if reason:
        raise PermissionDenied(f"CSRF Failed: {reason}")


def _set_refresh_cookie(response, refresh_token: str, remember_me: bool = True):
    response.set_cookie(
        key=REFRESH_COOKIE_NAME,
        value=refresh_token,
        max_age=7 * 24 * 60 * 60 if remember_me else None,
        httponly=True,
        secure=getattr(settings, "COOKIE_SECURE", False),
        samesite=getattr(settings, "COOKIE_SAMESITE", "Lax"),
        path=REFRESH_COOKIE_PATH,
    )


def _clear_refresh_cookie(response):
    response.delete_cookie(
        key=REFRESH_COOKIE_NAME,
        path=REFRESH_COOKIE_PATH,
        samesite=getattr(settings, "COOKIE_SAMESITE", "Lax"),
    )


@method_decorator(ensure_csrf_cookie, name="dispatch")
class CsrfCookieView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        return api_success({"csrf": True})


class PublicHospitalsView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        hospitals = Hospital.objects.filter(status="ACTIVE", is_deleted=False).order_by("name")
        data = [{"id": h.id, "code": h.code, "name": h.name, "city": h.city, "state": h.state} for h in hospitals]
        return api_success(data)


class PatientRegisterView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "register"

    def post(self, request):
        ser = PatientRegisterSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        result = AuthService.register_patient(ser.validated_data, request=request)
        return api_success(result, message="Patient registered. Please verify your email OTP.", status_code=201)


class LoginView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"

    def post(self, request):
        ser = LoginSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        remember_me = ser.validated_data.get("remember_me", False)
        try:
            result = AuthService.login(
                email=ser.validated_data["email"],
                password=ser.validated_data["password"],
                hospital_id=ser.validated_data.get("hospital_id"),
                request=request,
            )
            raw_refresh = result.get("refresh_token")
            if getattr(settings, "USE_COOKIE_AUTH", False):
                result = {k: v for k, v in result.items() if k != "refresh_token"}
                result["cookie_auth"] = True
            response = api_success(result, message="Login successful")
            if raw_refresh:
                _set_refresh_cookie(response, raw_refresh, remember_me=remember_me)
            return response
        except PermissionError as exc:
            return api_error(str(exc), status_code=403, code="AUTH_FORBIDDEN")
        except ValueError as exc:
            return api_error(str(exc), status_code=401, code="INVALID_CREDENTIALS")


class RefreshTokenView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        raw_refresh = request.data.get("refresh") or request.data.get("refresh_token")
        used_cookie = False
        if not raw_refresh:
            auth_header = request.META.get("HTTP_AUTHORIZATION", "")
            if auth_header.startswith("Bearer "):
                raw_refresh = auth_header.split(" ", 1)[1].strip()
        if not raw_refresh:
            raw_refresh = request.COOKIES.get(REFRESH_COOKIE_NAME)
            if raw_refresh:
                used_cookie = True
                _enforce_csrf(request)
        if not raw_refresh:
            return api_error("Refresh token is required", status_code=400, code="REFRESH_MISSING")
        try:
            result = AuthService.refresh_token(raw_refresh, request=request)
            new_refresh = result.get("refresh_token")
            if getattr(settings, "USE_COOKIE_AUTH", False):
                result = {k: v for k, v in result.items() if k != "refresh_token"}
                result["cookie_auth"] = True
            response = api_success(result, message="Token refreshed")
            if new_refresh:
                _set_refresh_cookie(response, new_refresh, remember_me=True)
            return response
        except PermissionError as exc:
            response = api_error(str(exc), status_code=401, code="REFRESH_INVALID")
            if used_cookie:
                _clear_refresh_cookie(response)
            return response


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        jti = str(request.auth.get("jti")) if request.auth else None
        raw_refresh = (
            request.data.get("refresh")
            or request.data.get("refresh_token")
            or request.COOKIES.get(REFRESH_COOKIE_NAME)
        )
        AuthService.logout(request.user, jti=jti, raw_refresh=raw_refresh)
        response = api_success(None, message="Logged out successfully")
        _clear_refresh_cookie(response)
        return response


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return api_success(
            {
                "user": serialize_user(request.user, include_memberships=True),
                "active_role": get_active_role(request),
                "active_hospital_id": get_active_hospital_id(request),
            }
        )


class SwitchHospitalView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        hospital_id = request.data.get("hospital_id")
        if not hospital_id:
            return api_error("hospital_id is required", status_code=400)
        result = AuthService.switch_hospital(request.user, int(hospital_id), request=request)
        raw_refresh = result.get("refresh_token")
        if getattr(settings, "USE_COOKIE_AUTH", False):
            result = {k: v for k, v in result.items() if k != "refresh_token"}
            result["cookie_auth"] = True
        response = api_success(result, message="Switched active hospital context")
        if raw_refresh:
            _set_refresh_cookie(response, raw_refresh, remember_me=True)
        return response


class OTPSendView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "otp"

    def post(self, request):
        ser = OTPSendSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        res = AuthService.issue_otp(**ser.validated_data)
        return api_success(res, message="Verification code sent")


class OTPVerifyView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "otp_verify"

    def post(self, request):
        ser = OTPVerifySerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        res = AuthService.verify_otp(**ser.validated_data)
        return api_success(res, message="Verification successful")


class VerifyEmailView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "otp_verify"

    def post(self, request):
        data = dict(request.data)
        if "email" in data and "target" not in data:
            data["target"] = data["email"]
        data.setdefault("purpose", "EMAIL_VERIFY")
        ser = OTPVerifySerializer(data=data)
        ser.is_valid(raise_exception=True)
        res = AuthService.verify_otp(**ser.validated_data)
        return api_success(res, message="Email verified successfully")


class ForgotPasswordView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "password_reset"

    def post(self, request):
        email = request.data.get("email")
        if not email:
            return api_error("Email is required", status_code=400)
        res = AuthService.issue_otp(target=email, channel="EMAIL", purpose="PASSWORD_RESET")
        return api_success(res, message="If the account exists, a password reset code has been sent")


class ResetPasswordView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "password_reset"

    def post(self, request):
        ser = ResetPasswordSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        AuthService.reset_password_with_otp(**ser.validated_data)
        return api_success(None, message="Password reset successfully")


class ValidateInvitationView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "invitation"

    def get(self, request):
        token = request.query_params.get("token", "")
        ser = InvitationValidateSerializer(data={"token": token})
        ser.is_valid(raise_exception=True)
        data = AuthService.validate_invitation(ser.validated_data["token"])
        return api_success(data, message="Invitation is valid")

    def post(self, request):
        ser = InvitationValidateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        data = AuthService.validate_invitation(ser.validated_data["token"])
        return api_success(data, message="Invitation is valid")


class AcceptInvitationView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "invitation"

    def post(self, request):
        ser = InvitationAcceptSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        result = AuthService.accept_invitation(
            raw_token=ser.validated_data["token"],
            password=ser.validated_data["password"],
            phone=ser.validated_data.get("phone"),
            license_number=ser.validated_data.get("license_number"),
            qualification=ser.validated_data.get("qualification"),
        )
        return api_success(result, message="Invitation accepted successfully")


class MySessionsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        sessions = UserSession.objects.filter(user=request.user).order_by("-id")[:20]
        data = [
            {
                "id": s.id,
                "user_id": s.user_id,
                "active_hospital_id": s.active_hospital_id,
                "ip_address": s.ip_address,
                "user_agent": s.user_agent,
                "expires_at": s.expires_at.isoformat(),
                "is_revoked": s.is_revoked,
                "created_at": s.created_at.isoformat(),
            }
            for s in sessions
        ]
        return api_success(data)


class UserListView(APIView):
    permission_classes = [CanManageUsers]

    def get(self, request):
        role = get_active_role(request)
        paginator = MediCloudePagination()
        if role == "SUPER_ADMIN":
            qs = User.objects.filter(is_deleted=False).order_by("-id")
            search = request.query_params.get("search")
            if search:
                qs = qs.filter(Q(full_name__icontains=search) | Q(email__icontains=search))
            page = paginator.paginate_queryset(qs, request)
            return paginator.get_paginated_response([serialize_user(u, include_memberships=True) for u in page])

        hid = get_active_hospital_id(request)
        qs = HospitalMembership.objects.select_related("user").filter(hospital_id=hid, user__is_deleted=False).order_by("-id")
        role_filter = request.query_params.get("role")
        if role_filter:
            qs = qs.filter(role=role_filter)
        exclude_role = request.query_params.get("exclude_role")
        if exclude_role:
            excluded = [r.strip() for r in exclude_role.split(",") if r.strip()]
            if excluded:
                qs = qs.exclude(role__in=excluded)
        page = paginator.paginate_queryset(qs, request)
        result = []
        for m in page:
            u = serialize_user(m.user)
            u["role"] = m.role
            u["membership_active"] = m.is_active
            u["department_id"] = m.department_id
            result.append(u)
        return paginator.get_paginated_response(result)

    def post(self, request):
        actor_role = get_active_role(request)
        ser = StaffCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)

        if actor_role == "SUPER_ADMIN":
            hid = ser.validated_data.get("hospital_id") or get_active_hospital_id(request)
        else:
            hid = get_active_hospital_id(request)

        if not hid:
            return api_error("Active hospital context required", status_code=400)

        staff = AuthService.create_staff_member(
            hospital_id=int(hid),
            created_by_user=request.user,
            actor_role=actor_role,
            email=ser.validated_data["email"],
            full_name=ser.validated_data["full_name"],
            role=ser.validated_data["role"],
            password=ser.validated_data["password"],
            phone=ser.validated_data.get("phone"),
            department_id=ser.validated_data.get("department_id"),
            specialization=ser.validated_data.get("specialization"),
            license_number=ser.validated_data.get("license_number"),
            qualification=ser.validated_data.get("qualification"),
            experience_years=ser.validated_data.get("experience_years", 0),
            consultation_fee=ser.validated_data.get("consultation_fee", 500),
        )
        return api_success(staff, message="Staff member added successfully", status_code=201)


class UserStatusView(APIView):
    permission_classes = [CanManageUsers]

    def patch(self, request, user_id: int):
        new_status = request.data.get("status")
        if new_status not in {"ACTIVE", "SUSPENDED"}:
            return api_error("Status must be ACTIVE or SUSPENDED", status_code=400)
        target_user = User.objects.filter(id=user_id, is_deleted=False).first()
        if not target_user:
            return api_error("User not found", status_code=404)

        role = get_active_role(request)
        if target_user.is_super_admin and role != "SUPER_ADMIN":
            return api_error("Forbidden", status_code=403)

        hid = get_active_hospital_id(request)
        if role == "HOSPITAL_ADMIN":
            membership = HospitalMembership.objects.filter(user=target_user, hospital_id=hid).first()
            if not membership:
                return api_error("Forbidden: user does not belong to your hospital", status_code=403)
            membership.is_active = new_status == "ACTIVE"
            membership.save(update_fields=["is_active"])
        else:
            target_user.status = new_status
            target_user.save(update_fields=["status"])

        AuditService.log(
            action="UPDATE_USER_STATUS",
            resource_type="USER",
            resource_id=target_user.id,
            hospital_id=hid,
            actor_user=request.user,
            actor_role=role,
            details={"status": new_status},
        )
        return api_success(serialize_user(target_user), message="User status updated")


class InvitationsView(APIView):
    permission_classes = [require_roles("HOSPITAL_ADMIN", "SUPER_ADMIN")]

    def get(self, request):
        hid = get_active_hospital_id(request)
        if not hid:
            return api_error("Active hospital context required", status_code=400)
        qs = Invitation.objects.select_related("hospital").filter(hospital_id=hid).order_by("-id")
        paginator = MediCloudePagination()
        page = paginator.paginate_queryset(qs, request)
        data = [
            {
                "id": i.id,
                "hospital_id": i.hospital_id,
                "hospital_name": i.hospital.name,
                "email": i.email,
                "full_name": i.full_name,
                "role": i.role,
                "department_id": i.department_id,
                "specialization": i.specialization,
                "status": i.status,
                "expires_at": i.expires_at.isoformat(),
                "accepted_at": i.accepted_at.isoformat() if i.accepted_at else None,
                "created_at": i.created_at.isoformat(),
            }
            for i in page
        ]
        return paginator.get_paginated_response(data)

    def post(self, request):
        hid = get_active_hospital_id(request)
        if not hid:
            return api_error("Active hospital context required", status_code=400)
        ser = InvitationCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        inv = AuthService.create_invitation(
            hospital_id=hid,
            invited_by_user=request.user,
            email=ser.validated_data["email"],
            full_name=ser.validated_data["full_name"],
            role=ser.validated_data["role"],
            department_id=ser.validated_data.get("department_id"),
            specialization=ser.validated_data.get("specialization"),
            allow_hospital_admin=(get_active_role(request) == "SUPER_ADMIN"),
        )
        return api_success(inv, message="Invitation sent successfully", status_code=201)
