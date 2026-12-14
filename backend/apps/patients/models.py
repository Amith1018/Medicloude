from django.db import models
from common.models import SoftDeleteModel, TimeStampedModel


class Patient(SoftDeleteModel):
    user = models.OneToOneField("accounts.User", on_delete=models.SET_NULL, null=True, blank=True, related_name="patient_profile")
    mrn = models.CharField(max_length=64, unique=True, db_index=True)
    full_name = models.CharField(max_length=150, db_index=True)
    email = models.EmailField(max_length=255, null=True, blank=True, db_index=True)
    phone = models.CharField(max_length=32, db_index=True)
    date_of_birth = models.DateField(null=True, blank=True)
    gender = models.CharField(max_length=24, null=True, blank=True)
    blood_group = models.CharField(max_length=8, null=True, blank=True)
    address = models.CharField(max_length=500, null=True, blank=True)
    emergency_contact_name = models.CharField(max_length=150, null=True, blank=True)
    emergency_contact_phone = models.CharField(max_length=32, null=True, blank=True)
    allergies = models.TextField(null=True, blank=True)
    chronic_conditions = models.TextField(null=True, blank=True)

    class Meta:
        db_table = "patients"
        ordering = ["-id"]

    def __str__(self):
        return f"{self.full_name} ({self.mrn})"


class PatientHospitalLink(TimeStampedModel):
    STATUS_CHOICES = (
        ("PENDING", "Pending"),
        ("VERIFIED", "Verified"),
        ("REVOKED", "Revoked"),
    )

    patient = models.ForeignKey("patients.Patient", on_delete=models.CASCADE, related_name="hospital_links")
    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE, related_name="patient_links")
    hospital_patient_code = models.CharField(max_length=64, null=True, blank=True)
    status = models.CharField(max_length=32, choices=STATUS_CHOICES, default="VERIFIED")
    verified_by_user = models.ForeignKey("accounts.User", on_delete=models.SET_NULL, null=True, blank=True)

    class Meta:
        db_table = "patient_hospital_links"
        constraints = [
            models.UniqueConstraint(fields=["patient", "hospital"], name="uq_patient_hospital_link"),
        ]


class PatientSharingConsent(TimeStampedModel):
    patient = models.ForeignKey("patients.Patient", on_delete=models.CASCADE, related_name="sharing_consents")
    source_hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE, related_name="shared_out_consents")
    target_hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE, related_name="shared_in_consents")
    granted_by_user = models.ForeignKey("accounts.User", on_delete=models.SET_NULL, null=True, blank=True)
    scope = models.CharField(max_length=100, default="CLINICAL_SUMMARY")
    status = models.CharField(max_length=32, default="GRANTED")
    expires_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "patient_sharing_consents"
        ordering = ["-id"]
