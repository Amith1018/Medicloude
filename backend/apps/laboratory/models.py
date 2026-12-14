from django.db import models
from common.models import SoftDeleteModel, TimeStampedModel


class LabTest(SoftDeleteModel):
    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE, related_name="lab_tests")
    patient = models.ForeignKey("patients.Patient", on_delete=models.CASCADE, related_name="lab_tests")
    ordered_by_doctor = models.ForeignKey("doctors.Doctor", on_delete=models.SET_NULL, null=True, blank=True)
    assigned_technician = models.ForeignKey("accounts.User", on_delete=models.SET_NULL, null=True, blank=True)
    appointment = models.ForeignKey("appointments.Appointment", on_delete=models.SET_NULL, null=True, blank=True)
    test_code = models.CharField(max_length=64)
    test_name = models.CharField(max_length=200)
    category = models.CharField(max_length=100, default="PATHOLOGY")
    priority = models.CharField(max_length=32, default="ROUTINE")
    sample_status = models.CharField(max_length=32, default="PENDING_COLLECTION")
    status = models.CharField(max_length=32, default="ORDERED", db_index=True)
    fee = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    notes = models.TextField(null=True, blank=True)

    class Meta:
        db_table = "lab_tests"
        ordering = ["-id"]


class LabReport(TimeStampedModel):
    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE, related_name="lab_reports")
    lab_test = models.OneToOneField("laboratory.LabTest", on_delete=models.CASCADE, related_name="report")
    patient = models.ForeignKey("patients.Patient", on_delete=models.CASCADE, related_name="lab_reports")
    entered_by_user = models.ForeignKey("accounts.User", on_delete=models.SET_NULL, null=True, blank=True)
    result_summary = models.TextField()
    findings_json = models.JSONField(default=dict, blank=True)
    reference_range = models.CharField(max_length=255, null=True, blank=True)
    is_abnormal = models.BooleanField(default=False)
    report_s3_key = models.CharField(max_length=500, null=True, blank=True)
    report_filename = models.CharField(max_length=255, null=True, blank=True)
    is_released = models.BooleanField(default=True)
    released_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "lab_reports"
        ordering = ["-id"]
