from django.db import models
from common.models import SoftDeleteModel, TimeStampedModel


class Bed(SoftDeleteModel):
    STATUS_CHOICES = (
        ("AVAILABLE", "Available"),
        ("OCCUPIED", "Occupied"),
        ("MAINTENANCE", "Maintenance"),
    )

    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE, related_name="beds")
    department = models.ForeignKey("departments.Department", on_delete=models.SET_NULL, null=True, blank=True)
    ward_name = models.CharField(max_length=100)
    bed_number = models.CharField(max_length=32)
    bed_type = models.CharField(max_length=32, default="GENERAL")
    daily_rate = models.DecimalField(max_digits=10, decimal_places=2, default=1500.00)
    status = models.CharField(max_length=32, choices=STATUS_CHOICES, default="AVAILABLE", db_index=True)

    class Meta:
        db_table = "beds"
        constraints = [
            models.UniqueConstraint(fields=["hospital", "bed_number"], name="uq_bed_hospital_number"),
        ]
        ordering = ["ward_name", "bed_number"]


class Admission(TimeStampedModel):
    STATUS_CHOICES = (
        ("ADMITTED", "Admitted"),
        ("DISCHARGED", "Discharged"),
    )

    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE, related_name="admissions")
    patient = models.ForeignKey("patients.Patient", on_delete=models.CASCADE, related_name="admissions")
    bed = models.ForeignKey("admissions.Bed", on_delete=models.CASCADE, related_name="admissions")
    admitting_doctor = models.ForeignKey("doctors.Doctor", on_delete=models.SET_NULL, null=True, blank=True)
    admitted_at = models.DateTimeField()
    discharged_at = models.DateTimeField(null=True, blank=True)
    admission_reason = models.CharField(max_length=500)
    discharge_summary = models.TextField(null=True, blank=True)
    status = models.CharField(max_length=32, choices=STATUS_CHOICES, default="ADMITTED", db_index=True)

    class Meta:
        db_table = "admissions"
        ordering = ["-id"]
