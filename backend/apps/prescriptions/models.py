from django.db import models
from common.models import SoftDeleteModel, TimeStampedModel


class Prescription(SoftDeleteModel):
    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE, related_name="prescriptions")
    patient = models.ForeignKey("patients.Patient", on_delete=models.CASCADE, related_name="prescriptions")
    doctor = models.ForeignKey("doctors.Doctor", on_delete=models.SET_NULL, null=True, blank=True)
    appointment = models.ForeignKey("appointments.Appointment", on_delete=models.SET_NULL, null=True, blank=True)
    diagnosis = models.CharField(max_length=500, null=True, blank=True)
    notes = models.TextField(null=True, blank=True)
    status = models.CharField(max_length=32, default="ACTIVE", db_index=True)
    document_s3_key = models.CharField(max_length=500, null=True, blank=True)

    class Meta:
        db_table = "prescriptions"
        ordering = ["-id"]


class PrescriptionItem(TimeStampedModel):
    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE)
    prescription = models.ForeignKey("prescriptions.Prescription", on_delete=models.CASCADE, related_name="items")
    medicine = models.ForeignKey("pharmacy.Medicine", on_delete=models.SET_NULL, null=True, blank=True)
    medicine_name = models.CharField(max_length=200)
    dosage = models.CharField(max_length=100)
    frequency = models.CharField(max_length=100)
    duration_days = models.IntegerField(default=5)
    quantity_prescribed = models.IntegerField(default=1)
    quantity_dispensed = models.IntegerField(default=0)
    instructions = models.CharField(max_length=255, null=True, blank=True)

    class Meta:
        db_table = "prescription_items"


class DispensingRecord(TimeStampedModel):
    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE, related_name="dispensing_records")
    prescription = models.ForeignKey("prescriptions.Prescription", on_delete=models.CASCADE, related_name="dispensing_records")
    prescription_item = models.ForeignKey("prescriptions.PrescriptionItem", on_delete=models.CASCADE)
    medicine = models.ForeignKey("pharmacy.Medicine", on_delete=models.SET_NULL, null=True, blank=True)
    pharmacist_user = models.ForeignKey("accounts.User", on_delete=models.SET_NULL, null=True, blank=True)
    quantity_dispensed = models.IntegerField()
    notes = models.CharField(max_length=255, null=True, blank=True)

    class Meta:
        db_table = "dispensing_records"
        ordering = ["-id"]
