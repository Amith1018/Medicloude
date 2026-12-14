from django.db import models
from common.models import SoftDeleteModel, TimeStampedModel


class Invoice(SoftDeleteModel):
    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE, related_name="invoices")
    patient = models.ForeignKey("patients.Patient", on_delete=models.CASCADE, related_name="invoices")
    appointment = models.ForeignKey("appointments.Appointment", on_delete=models.SET_NULL, null=True, blank=True)
    admission = models.ForeignKey("admissions.Admission", on_delete=models.SET_NULL, null=True, blank=True)
    invoice_number = models.CharField(max_length=64, db_index=True)
    subtotal_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    tax_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    discount_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    total_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    paid_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    status = models.CharField(max_length=32, default="PENDING", db_index=True)
    due_date = models.DateField(null=True, blank=True)
    notes = models.CharField(max_length=500, null=True, blank=True)
    created_by_user = models.ForeignKey("accounts.User", on_delete=models.SET_NULL, null=True, blank=True)

    class Meta:
        db_table = "invoices"
        constraints = [
            models.UniqueConstraint(fields=["hospital", "invoice_number"], name="uq_invoice_hospital_number"),
        ]
        ordering = ["-id"]


class InvoiceItem(TimeStampedModel):
    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE)
    invoice = models.ForeignKey("billing.Invoice", on_delete=models.CASCADE, related_name="items")
    description = models.CharField(max_length=255)
    category = models.CharField(max_length=64, default="CONSULTATION")
    quantity = models.IntegerField(default=1)
    unit_price = models.DecimalField(max_digits=12, decimal_places=2)
    line_total = models.DecimalField(max_digits=12, decimal_places=2)

    class Meta:
        db_table = "invoice_items"


class Payment(TimeStampedModel):
    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE, related_name="payments")
    invoice = models.ForeignKey("billing.Invoice", on_delete=models.CASCADE, related_name="payments")
    patient = models.ForeignKey("patients.Patient", on_delete=models.CASCADE, related_name="payments")
    receipt_number = models.CharField(max_length=64, unique=True, db_index=True)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    payment_method = models.CharField(max_length=32, default="SANDBOX_CARD")
    payment_mode = models.CharField(max_length=32, default="TEST_SANDBOX")
    transaction_reference = models.CharField(max_length=128, null=True, blank=True)
    status = models.CharField(max_length=32, default="COMPLETED")
    recorded_by_user = models.ForeignKey("accounts.User", on_delete=models.SET_NULL, null=True, blank=True)
    paid_at = models.DateTimeField()

    class Meta:
        db_table = "payments"
        ordering = ["-id"]
