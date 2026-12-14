from django.db import models
from common.models import TimeStampedModel


class Notification(TimeStampedModel):
    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE, null=True, blank=True, related_name="notifications")
    user = models.ForeignKey("accounts.User", on_delete=models.CASCADE, related_name="notifications")
    event_type = models.CharField(max_length=64, db_index=True)
    title = models.CharField(max_length=200)
    message = models.TextField()
    channel = models.CharField(max_length=32, default="IN_APP")
    delivery_status = models.CharField(max_length=32, default="DELIVERED")
    idempotency_key = models.CharField(max_length=128, unique=True, null=True, blank=True, db_index=True)
    is_read = models.BooleanField(default=False, db_index=True)
    metadata_json = models.JSONField(default=dict, blank=True)

    class Meta:
        db_table = "notifications"
        ordering = ["-id"]


class AuditLog(TimeStampedModel):
    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.SET_NULL, null=True, blank=True, related_name="audit_logs")
    actor_user = models.ForeignKey("accounts.User", on_delete=models.SET_NULL, null=True, blank=True)
    actor_role = models.CharField(max_length=32, null=True, blank=True)
    action = models.CharField(max_length=100, db_index=True)
    resource_type = models.CharField(max_length=64, db_index=True)
    resource_id = models.CharField(max_length=64, null=True, blank=True)
    status = models.CharField(max_length=32, default="SUCCESS")
    ip_address = models.CharField(max_length=64, null=True, blank=True)
    details_json = models.JSONField(default=dict, blank=True)

    class Meta:
        db_table = "audit_logs"
        ordering = ["-id"]


class DocumentRecord(TimeStampedModel):
    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE, related_name="documents")
    patient = models.ForeignKey("patients.Patient", on_delete=models.SET_NULL, null=True, blank=True)
    uploaded_by_user = models.ForeignKey("accounts.User", on_delete=models.SET_NULL, null=True, blank=True)
    category = models.CharField(max_length=64)
    resource_id = models.IntegerField(null=True, blank=True)
    filename = models.CharField(max_length=255)
    content_type = models.CharField(max_length=128)
    size_bytes = models.IntegerField()
    s3_key = models.CharField(max_length=500, unique=True)
    storage_backend = models.CharField(max_length=32, default="LOCAL")
    encryption = models.CharField(max_length=32, default="AES256")

    class Meta:
        db_table = "document_records"
        ordering = ["-id"]
