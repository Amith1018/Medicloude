from rest_framework.permissions import BasePermission


def get_active_role(request) -> str | None:
    return getattr(request, "active_role", None)


def get_active_hospital_id(request) -> int | None:
    return getattr(request, "active_hospital_id", None)


def require_roles(*allowed_roles):
    """Factory returning a DRF permission class enforcing allowed roles & hospital tenant membership."""

    class RolePermission(BasePermission):
        message = "Forbidden: insufficient role permissions."

        def has_permission(self, request, view):
            user = request.user
            if not user or not user.is_authenticated:
                return False
            role = get_active_role(request)
            if role not in allowed_roles:
                return False
            if role != "SUPER_ADMIN":
                hid = get_active_hospital_id(request)
                # Patient self-profile endpoints may run before linking a hospital
                if getattr(view, "allow_no_hospital_for_patient", False) and role == "PATIENT":
                    return True
                if not hid:
                    self.message = "Active hospital context is required."
                    return False
                if not getattr(request, "active_membership", None):
                    self.message = "Active hospital membership verification failed."
                    return False
            return True

    return RolePermission


class IsSuperAdmin(BasePermission):
    message = "Forbidden: Super Admin privileges required."

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.is_super_admin
            and get_active_role(request) == "SUPER_ADMIN"
        )
