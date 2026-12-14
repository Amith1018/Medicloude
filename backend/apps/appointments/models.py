from django.db import models
from common.models import SoftDeleteModel, TimeStampedModel


class Appointment(SoftDeleteModel):
    STATUS_CHOICES = (
        ("SCHEDULED", "Scheduled"),
        ("CHECKED_IN", "Checked In"),
        ("IN_PROGRESS", "In Progress"),
        ("COMPLETED", "Completed"),
        ("CANCELLED", "Cancelled"),
        ("RESCHEDULED", "Rescheduled"),
        ("NO_SHOW", "No Show"),
    )

    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE, related_name="appointments")
    patient = models.ForeignKey("patients.Patient", on_delete=models.CASCADE, related_name="appointments")
    doctor = models.ForeignKey("doctors.Doctor", on_delete=models.CASCADE, related_name="appointments")
    department = models.ForeignKey("departments.Department", on_delete=models.SET_NULL, null=True, blank=True)
    appointment_date = models.DateField(db_index=True)
    start_time = models.TimeField()
    end_time = models.TimeField()
    status = models.CharField(max_length=32, choices=STATUS_CHOICES, default="SCHEDULED", db_index=True)
    reason = models.CharField(max_length=500, null=True, blank=True)
    cancellation_reason = models.CharField(max_length=500, null=True, blank=True)
    booked_by_user = models.ForeignKey("accounts.User", on_delete=models.SET_NULL, null=True, blank=True)

    class Meta:
        db_table = "appointments"
        indexes = [
            models.Index(
                fields=["hospital", "doctor", "appointment_date", "start_time"],
                name="ix_appointment_slot_lookup",
            ),
        ]
        ordering = ["-appointment_date", "-start_time"]


class Consultation(TimeStampedModel):
    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE, related_name="consultations")
    appointment = models.OneToOneField("appointments.Appointment", on_delete=models.CASCADE, related_name="consultation")
    patient = models.ForeignKey("patients.Patient", on_delete=models.CASCADE, related_name="consultations")
    doctor = models.ForeignKey("doctors.Doctor", on_delete=models.CASCADE, related_name="consultations")
    chief_complaint = models.TextField(null=True, blank=True)
    clinical_notes = models.TextField(null=True, blank=True)
    diagnosis = models.TextField(null=True, blank=True)
    vitals_json = models.JSONField(default=dict, blank=True)
    follow_up_date = models.DateField(null=True, blank=True)

    class Meta:
        db_table = "consultations"
        ordering = ["-id"]
