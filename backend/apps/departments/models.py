from django.db import models
from common.models import SoftDeleteModel


class Department(SoftDeleteModel):
    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE, related_name="departments")
    code = models.CharField(max_length=32)
    name = models.CharField(max_length=150)
    description = models.TextField(null=True, blank=True)
    head_doctor_name = models.CharField(max_length=150, null=True, blank=True)
    floor = models.CharField(max_length=50, null=True, blank=True)
    phone_extension = models.CharField(max_length=32, null=True, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "departments"
        constraints = [
            models.UniqueConstraint(fields=["hospital", "code"], name="uq_department_hospital_code"),
        ]
        ordering = ["name"]

    def __str__(self):
        return f"{self.name} ({self.hospital_id})"
