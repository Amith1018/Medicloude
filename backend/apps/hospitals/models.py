from django.db import models
from common.models import SoftDeleteModel, TimeStampedModel


class Hospital(SoftDeleteModel):
    STATUS_CHOICES = (
        ("PENDING", "Pending"),
        ("ACTIVE", "Active"),
        ("SUSPENDED", "Suspended"),
    )

    code = models.CharField(max_length=32, unique=True, db_index=True)
    name = models.CharField(max_length=200)
    email = models.EmailField(max_length=255)
    phone = models.CharField(max_length=32)
    address = models.CharField(max_length=500)
    city = models.CharField(max_length=100)
    state = models.CharField(max_length=100)
    country = models.CharField(max_length=100, default="India")
    postal_code = models.CharField(max_length=20, null=True, blank=True)
    registration_number = models.CharField(max_length=100, unique=True)
    status = models.CharField(max_length=32, choices=STATUS_CHOICES, default="PENDING", db_index=True)
    subscription_plan = models.CharField(max_length=64, default="ENTERPRISE")
    subscription_status = models.CharField(max_length=32, default="ACTIVE")
    max_users = models.IntegerField(default=250)
    settings_json = models.JSONField(default=dict, blank=True)

    class Meta:
        db_table = "hospitals"
        ordering = ["-id"]

    def __str__(self):
        return f"{self.code} - {self.name}"


class PlatformSetting(TimeStampedModel):
    setting_key = models.CharField(max_length=100, unique=True)
    setting_value = models.JSONField(default=dict)
    description = models.CharField(max_length=255, null=True, blank=True)

    class Meta:
        db_table = "platform_settings"
        ordering = ["id"]

    def __str__(self):
        return self.setting_key
