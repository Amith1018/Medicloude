from apps.notifications.models import AuditLog


class AuditService:
    @staticmethod
    def log(
        action: str,
        resource_type: str,
        resource_id=None,
        hospital_id: int | None = None,
        actor_user=None,
        actor_role: str | None = None,
        status: str = "SUCCESS",
        ip_address: str | None = None,
        details: dict | None = None,
    ):
        return AuditLog.objects.create(
            hospital_id=hospital_id,
            actor_user=actor_user,
            actor_role=actor_role,
            action=action,
            resource_type=resource_type,
            resource_id=str(resource_id) if resource_id is not None else None,
            status=status,
            ip_address=ip_address,
            details_json=details or {},
        )
