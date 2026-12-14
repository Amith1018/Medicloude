import uuid
from datetime import date
from decimal import Decimal
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers
from rest_framework.views import APIView

from apps.billing.models import Invoice, InvoiceItem, Payment
from apps.notifications.services import AuditService
from apps.patients.models import Patient
from apps.patients.services import PatientService
from common.pagination import MediCloudePagination
from common.permissions import get_active_hospital_id, get_active_role, require_roles
from common.utils import api_error, api_success


def serialize_invoice(inv: Invoice) -> dict:
    total = float(inv.total_amount or 0)
    paid = float(inv.paid_amount or 0)
    return {
        "id": inv.id,
        "hospital_id": inv.hospital_id,
        "patient_id": inv.patient_id,
        "patient_name": inv.patient.full_name,
        "patient_mrn": inv.patient.mrn,
        "appointment_id": inv.appointment_id,
        "admission_id": inv.admission_id,
        "invoice_number": inv.invoice_number,
        "subtotal_amount": float(inv.subtotal_amount or 0),
        "tax_amount": float(inv.tax_amount or 0),
        "discount_amount": float(inv.discount_amount or 0),
        "total_amount": total,
        "paid_amount": paid,
        "balance_due": round(max(total - paid, 0.0), 2),
        "status": inv.status,
        "due_date": inv.due_date.isoformat() if inv.due_date else None,
        "notes": inv.notes,
        "items": [
            {
                "id": it.id,
                "invoice_id": it.invoice_id,
                "description": it.description,
                "category": it.category,
                "quantity": it.quantity,
                "unit_price": float(it.unit_price or 0),
                "line_total": float(it.line_total or 0),
            }
            for it in inv.items.all()
        ],
        "created_at": inv.created_at.isoformat(),
    }


def serialize_payment(p: Payment) -> dict:
    return {
        "id": p.id,
        "hospital_id": p.hospital_id,
        "invoice_id": p.invoice_id,
        "invoice_number": p.invoice.invoice_number,
        "patient_id": p.patient_id,
        "patient_name": p.patient.full_name,
        "receipt_number": p.receipt_number,
        "amount": float(p.amount or 0),
        "payment_method": p.payment_method,
        "payment_mode": p.payment_mode,
        "transaction_reference": p.transaction_reference,
        "status": p.status,
        "paid_at": p.paid_at.isoformat(),
    }


class InvoiceCreateSerializer(serializers.Serializer):
    patient_id = serializers.IntegerField()
    appointment_id = serializers.IntegerField(required=False, allow_null=True)
    admission_id = serializers.IntegerField(required=False, allow_null=True)
    tax_amount = serializers.FloatField(default=0.0)
    discount_amount = serializers.FloatField(default=0.0)
    due_date = serializers.DateField(required=False, allow_null=True)
    notes = serializers.CharField(required=False, allow_blank=True, allow_null=True)
    items = serializers.ListField(child=serializers.DictField(), min_length=1)


class PaymentRecordSerializer(serializers.Serializer):
    invoice_id = serializers.IntegerField()
    amount = serializers.FloatField()
    payment_method = serializers.ChoiceField(
        choices=["CASH", "SANDBOX_CARD", "UPI_SANDBOX", "BANK_TRANSFER", "INSURANCE"],
        default="SANDBOX_CARD",
    )
    transaction_reference = serializers.CharField(required=False, allow_blank=True, allow_null=True)


class InvoiceListCreateView(APIView):
    allow_no_hospital_for_patient = True

    def get_permissions(self):
        if self.request.method == "GET":
            return [require_roles("HOSPITAL_ADMIN", "ACCOUNTANT", "RECEPTIONIST", "PATIENT")()]
        return [require_roles("HOSPITAL_ADMIN", "ACCOUNTANT", "RECEPTIONIST")()]

    def get(self, request):
        hid = get_active_hospital_id(request)
        role = get_active_role(request)
        qs = Invoice.objects.select_related("patient").prefetch_related("items").filter(
            is_deleted=False
        )
        if hid:
            qs = qs.filter(hospital_id=hid)
        if role == "PATIENT":
            pat = Patient.objects.filter(user=request.user, is_deleted=False).first()
            if not pat:
                return api_success([], meta={"page": 1, "per_page": 20, "total": 0, "pages": 0})
            qs = qs.filter(patient=pat)
        if request.query_params.get("status"):
            qs = qs.filter(status=request.query_params["status"])
        paginator = MediCloudePagination()
        page = paginator.paginate_queryset(qs, request)
        return paginator.get_paginated_response([serialize_invoice(i) for i in page])

    @transaction.atomic
    def post(self, request):
        hid = get_active_hospital_id(request)
        role = get_active_role(request)
        ser = InvoiceCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data
        patient = PatientService.verify_patient_in_hospital(data["patient_id"], hid)

        subtotal = Decimal("0.00")
        prepared = []
        for item in data["items"]:
            qty = int(item.get("quantity", 1))
            unit_price = Decimal(str(item["unit_price"]))
            if qty <= 0 or unit_price < 0:
                raise ValueError("Invalid invoice item quantity or price")
            line_total = (unit_price * qty).quantize(Decimal("0.01"))
            subtotal += line_total
            prepared.append(
                {
                    "description": item["description"],
                    "category": item.get("category", "CONSULTATION"),
                    "quantity": qty,
                    "unit_price": unit_price,
                    "line_total": line_total,
                }
            )

        tax = Decimal(str(data.get("tax_amount", 0))).quantize(Decimal("0.01"))
        discount = Decimal(str(data.get("discount_amount", 0))).quantize(Decimal("0.01"))
        total = max(subtotal + tax - discount, Decimal("0.00"))

        inv = Invoice.objects.create(
            hospital_id=hid,
            patient=patient,
            appointment_id=data.get("appointment_id"),
            admission_id=data.get("admission_id"),
            invoice_number=f"INV-{hid}-{uuid.uuid4().hex[:8].upper()}",
            subtotal_amount=subtotal,
            tax_amount=tax,
            discount_amount=discount,
            total_amount=total,
            paid_amount=Decimal("0.00"),
            status="PENDING",
            due_date=data.get("due_date"),
            notes=data.get("notes"),
            created_by_user=request.user,
        )
        for p_item in prepared:
            InvoiceItem.objects.create(hospital_id=hid, invoice=inv, **p_item)

        AuditService.log(
            action="CREATE_INVOICE",
            resource_type="INVOICE",
            resource_id=inv.id,
            hospital_id=hid,
            actor_user=request.user,
            actor_role=role,
        )
        return api_success(serialize_invoice(inv), message="Invoice created", status_code=201)


class PaymentListCreateView(APIView):
    allow_no_hospital_for_patient = True

    def get_permissions(self):
        if self.request.method == "GET":
            return [require_roles("HOSPITAL_ADMIN", "ACCOUNTANT", "RECEPTIONIST", "PATIENT")()]
        return [require_roles("HOSPITAL_ADMIN", "ACCOUNTANT", "RECEPTIONIST")()]

    def get(self, request):
        hid = get_active_hospital_id(request)
        role = get_active_role(request)
        qs = Payment.objects.select_related("invoice", "patient").all()
        if hid:
            qs = qs.filter(hospital_id=hid)
        if role == "PATIENT":
            pat = Patient.objects.filter(user=request.user, is_deleted=False).first()
            if not pat:
                return api_success([], meta={"page": 1, "per_page": 20, "total": 0, "pages": 0})
            qs = qs.filter(patient=pat)
        paginator = MediCloudePagination()
        page = paginator.paginate_queryset(qs, request)
        return paginator.get_paginated_response([serialize_payment(p) for p in page])

    @transaction.atomic
    def post(self, request):
        hid = get_active_hospital_id(request)
        role = get_active_role(request)
        ser = PaymentRecordSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data

        inv = Invoice.objects.select_for_update().select_related("patient").filter(
            id=data["invoice_id"], hospital_id=hid, is_deleted=False
        ).first()
        if not inv:
            return api_error("Invoice not found in this hospital", status_code=404)
        if inv.status == "CANCELLED":
            return api_error("Cannot record payment on a cancelled invoice", status_code=400)

        amount = Decimal(str(data["amount"])).quantize(Decimal("0.01"))
        if amount <= 0:
            return api_error("Payment amount must be greater than zero", status_code=400)
        outstanding = inv.total_amount - inv.paid_amount
        if amount > outstanding:
            return api_error(f"Payment exceeds remaining balance ({outstanding})", status_code=400)

        payment = Payment.objects.create(
            hospital_id=hid,
            invoice=inv,
            patient=inv.patient,
            receipt_number=f"RCPT-{hid}-{uuid.uuid4().hex[:8].upper()}",
            amount=amount,
            payment_method=data["payment_method"],
            payment_mode="TEST_SANDBOX",
            transaction_reference=data.get("transaction_reference") or f"SBX-{uuid.uuid4().hex[:10].upper()}",
            status="COMPLETED",
            recorded_by_user=request.user,
            paid_at=timezone.now(),
        )
        inv.paid_amount = inv.paid_amount + amount
        inv.status = "PAID" if inv.paid_amount >= inv.total_amount else "PARTIAL"
        inv.save(update_fields=["paid_amount", "status"])

        AuditService.log(
            action="RECORD_PAYMENT",
            resource_type="PAYMENT",
            resource_id=payment.id,
            hospital_id=hid,
            actor_user=request.user,
            actor_role=role,
            details={"mode": "TEST_SANDBOX", "amount": float(amount)},
        )
        return api_success(serialize_payment(payment), message="Sandbox payment recorded and receipt issued", status_code=201)
