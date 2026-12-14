from rest_framework.permissions import BasePermission
from common.permissions import get_active_hospital_id, get_active_role


class CanManageUsers(BasePermission):
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        role = get_active_role(request)
        if role == "SUPER_ADMIN":
            return True
        if role == "HOSPITAL_ADMIN":
            return bool(get_active_hospital_id(request) and getattr(request, "active_membership", None))
        return False
