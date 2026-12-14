from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.authentication import JWTAuthentication
from apps.accounts.models import HospitalMembership, UserSession
from apps.hospitals.models import Hospital


class MediCloudeJWTAuthentication(JWTAuthentication):
    """Validates JWT, checks active session revocation, account suspension, and active tenant membership."""

    def authenticate(self, request):
        result = super().authenticate(request)
        if result is None:
            return None

        user, validated_token = result
        if user.is_deleted or user.status == "SUSPENDED":
            raise AuthenticationFailed("Account is suspended or inactive.", code="ACCOUNT_SUSPENDED")

        jti = validated_token.get("jti")
        if jti:
            session = UserSession.objects.filter(jti=jti).first()
            if session and session.is_revoked:
                raise AuthenticationFailed("Session has been revoked.", code="SESSION_REVOKED")

        # Resolve active role and hospital tenant context safely
        token_role = validated_token.get("role")
        token_hid = validated_token.get("hospital_id")
        requested_hid = request.headers.get("X-Hospital-Id") or request.query_params.get("hospital_id")

        request.active_role = token_role
        request.active_hospital_id = token_hid
        request.active_membership = None

        if requested_hid is not None and str(requested_hid).strip() != "":
            try:
                target_hid = int(requested_hid)
            except ValueError as exc:
                raise AuthenticationFailed("Invalid hospital ID format.") from exc

            if user.is_super_admin and token_role == "SUPER_ADMIN":
                request.active_hospital_id = target_hid
            else:
                membership = (
                    HospitalMembership.objects.select_related("hospital")
                    .filter(user=user, hospital_id=target_hid, is_active=True)
                    .first()
                )
                if not membership:
                    raise AuthenticationFailed(
                        "Forbidden: You do not belong to the requested hospital.",
                        code="TENANT_ACCESS_DENIED",
                    )
                if membership.hospital.is_deleted or membership.hospital.status != "ACTIVE":
                    raise AuthenticationFailed("Requested hospital is suspended or inactive.", code="HOSPITAL_INACTIVE")
                request.active_membership = membership
                request.active_hospital_id = target_hid
                request.active_role = membership.role
        elif token_hid and not user.is_super_admin:
            membership = (
                HospitalMembership.objects.select_related("hospital")
                .filter(user=user, hospital_id=token_hid, is_active=True)
                .first()
            )
            if not membership:
                raise AuthenticationFailed("No active hospital membership.", code="NO_MEMBERSHIP")
            if membership.hospital.is_deleted or membership.hospital.status != "ACTIVE":
                raise AuthenticationFailed("Hospital is suspended or inactive.", code="HOSPITAL_INACTIVE")
            request.active_membership = membership
            request.active_role = membership.role

        return user, validated_token


class SecurityHeadersMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        response["X-Content-Type-Options"] = "nosniff"
        response["X-Frame-Options"] = "DENY"
        response["Referrer-Policy"] = "strict-origin-when-cross-origin"
        if request.path.startswith("/api/"):
            response["Cache-Control"] = "no-store"
        return response
