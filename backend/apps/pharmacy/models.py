from django.db import models
from common.models import SoftDeleteModel


class Medicine(SoftDeleteModel):
    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE, related_name="medicines")
    sku = models.CharField(max_length=64)
    name = models.CharField(max_length=200, db_index=True)
    generic_name = models.CharField(max_length=200, null=True, blank=True)
    category = models.CharField(max_length=100, default="GENERAL")
    manufacturer = models.CharField(max_length=150, null=True, blank=True)
    batch_number = models.CharField(max_length=64, null=True, blank=True)
    unit = models.CharField(max_length=32, default="TABLET")
    stock_quantity = models.IntegerField(default=0)
    reorder_level = models.IntegerField(default=20)
    unit_price = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    expiry_date = models.DateField(null=True, blank=True, db_index=True)

    class Meta:
        db_table = "medicines"
        constraints = [
            models.UniqueConstraint(fields=["hospital", "sku"], name="uq_medicine_hospital_sku"),
        ]
        ordering = ["name"]
