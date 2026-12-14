from django.db import models
from common.models import SoftDeleteModel, TimeStampedModel


class Doctor(SoftDeleteModel):
    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE, related_name="doctors")
    user = models.ForeignKey("accounts.User", on_delete=models.CASCADE, related_name="doctor_profiles")
    department = models.ForeignKey("departments.Department", on_delete=models.SET_NULL, null=True, blank=True)
    license_number = models.CharField(max_length=100)
    specialization = models.CharField(max_length=150)
    qualification = models.CharField(max_length=255, null=True, blank=True)
    experience_years = models.IntegerField(default=0)
    consultation_fee = models.DecimalField(max_digits=10, decimal_places=2, default=500.00)
    is_available = models.BooleanField(default=True)

    class Meta:
        db_table = "doctors"
        constraints = [
            models.UniqueConstraint(fields=["hospital", "user"], name="uq_doctor_hospital_user"),
        ]
        ordering = ["-id"]

    def __str__(self):
        return f"{self.user.full_name} ({self.specialization})"


class DoctorSchedule(TimeStampedModel):
    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE, related_name="doctor_schedules")
    doctor = models.ForeignKey("doctors.Doctor", on_delete=models.CASCADE, related_name="schedules")
    day_of_week = models.IntegerField()
    start_time = models.TimeField()
    end_time = models.TimeField()
    slot_duration_minutes = models.IntegerField(default=30)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "doctor_schedules"
        constraints = [
            models.UniqueConstraint(
                fields=["hospital", "doctor", "day_of_week", "start_time"],
                name="uq_doctor_schedule_slot",
            ),
        ]
        ordering = ["day_of_week", "start_time"]
