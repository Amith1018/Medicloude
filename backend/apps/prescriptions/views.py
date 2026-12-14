from django.db import transaction
from rest_framework.views import APIView

from apps.accounts.models import HospitalMembership
from apps.doctors.models import Doctor
from apps.notifications.services import AuditService
from apps.patients.models import Patient
from apps.patients.services import PatientService
from apps.pharmacy.models import Medicine
from apps.prescriptions.models import DispensingRecord, Prescription, PrescriptionItem
from common.pagination import MediCloudePagination
from common.permissions import get_active_hospital_id, get_active_role, require_roles
from common.utils import LambdaDispatcher, api_error, api_success


def serialize_prescription(rx: Prescription) -> dict:
    return {
        "id": rx.id,
        "hospital_id": rx.hospital_id,
        "patient_id": rx.patient_id,
        "patient_name": rx.patient.full_name,
        "patient_mrn": rx.patient.mrn,
        "doctor_id": rx.doctor_id,
        "doctor_name": rx.doctor.user.full_name if rx.doctor else None,
        "appointment_id": rx.appointment_id,
        "diagnosis": rx.diagnosis,
        "notes": rx.notes,
        "status": rx.status,
        "has_document": bool(rx.document_s3_key),
        "items": [
            {
                "id": it.id,
                "prescription_id": it.prescription_id,
                "medicine_id": it.medicine_id,
                "medicine_name": it.medicine_name,
                "dosage": it.dosage,
                "frequency": it.frequency,
                "duration_days": it.duration_days,
                "quantity_prescribed": it.quantity_prescribed,
                "quantity_dispensed": it.quantity_dispensed,
                "instructions": it.instructions,
            }
            for it in rx.items.all()
        ],
        "created_at": rx.created_at.isoformat(),
    }


class PrescriptionListCreateView(APIView):
    allow_no_hospital_for_patient = True

    def get_permissions(self):
        if self.request.method == "GET":
            return [require_roles("HOSPITAL_ADMIN", "DOCTOR", "PHARMACIST", "PATIENT")()]
        return [require_roles("DOCTOR")()]

    def get(self, request):
        hid = get_active_hospital_id(request)
        role = get_active_role(request)
        qs = Prescription.objects.select_related("patient", "doctor__user").prefetch_related("items").filter(
            is_deleted=False
        )
        if hid:
            qs = qs.filter(hospital_id=hid)
        if role == "PATIENT":
            pat = Patient.objects.filter(user=request.user, is_deleted=False).first()
            if not pat:
                return api_success([], meta={"page": 1, "per_page": 20, "total": 0, "pages": 0})
            qs = qs.filter(patient=pat)
        elif role == "DOCTOR":
            doc = Doctor.objects.filter(hospital_id=hid, user=request.user, is_deleted=False).first()
            if doc:
                qs = qs.filter(doctor=doc)
        status_filter = request.query_params.get("status")
        if status_filter:
            qs = qs.filter(status=status_filter)

        paginator = MediCloudePagination()
        page = paginator.paginate_queryset(qs, request)
        return paginator.get_paginated_response([serialize_prescription(p) for p in page])

    @transaction.atomic
    def post(self, request):
        hid = get_active_hospital_id(request)
        doctor = Doctor.objects.filter(hospital_id=hid, user=request.user, is_deleted=False).first()
        if not doctor:
            return api_error("Doctor profile not found", status_code=404)
        if not request.data.get("patient_id"):
            return api_error("patient_id is required", status_code=400)
        patient = PatientService.verify_patient_in_hospital(int(request.data["patient_id"]), hid)
        items_data = request.data.get("items") or []
        if not items_data:
            return api_error("Prescription must contain at least one medication item", status_code=400)

        rx = Prescription.objects.create(
            hospital_id=hid,
            patient=patient,
            doctor=doctor,
            appointment_id=request.data.get("appointment_id"),
            diagnosis=request.data.get("diagnosis"),
            notes=request.data.get("notes"),
            status="ACTIVE",
        )
        for item in items_data:
            med_id = item.get("medicine_id")
            med_name = item.get("medicine_name")
            if med_id:
                med = Medicine.objects.filter(id=int(med_id), hospital_id=hid, is_deleted=False).first()
                if not med:
                    raise ValueError(f"Medicine ID {med_id} does not belong to this hospital")
                med_name = med_name or med.name
            if not med_name:
                raise ValueError("Medicine name is required")
            PrescriptionItem.objects.create(
                hospital_id=hid,
                prescription=rx,
                medicine_id=med_id,
                medicine_name=med_name,
                dosage=item["dosage"],
                frequency=item["frequency"],
                duration_days=int(item.get("duration_days", 5)),
                quantity_prescribed=int(item.get("quantity_prescribed", 1)),
                instructions=item.get("instructions"),
            )

        AuditService.log(
            action="CREATE_PRESCRIPTION",
            resource_type="PRESCRIPTION",
            resource_id=rx.id,
            hospital_id=hid,
            actor_user=request.user,
            actor_role="DOCTOR",
        )
        return api_success(serialize_prescription(rx), message="Prescription created", status_code=201)


class PrescriptionDetailView(APIView):
    permission_classes = [require_roles("DOCTOR")]

    def put(self, request, rx_id: int):
        return self._update(request, rx_id)

    def patch(self, request, rx_id: int):
        return self._update(request, rx_id)

    def _update(self, request, rx_id: int):
        hid = get_active_hospital_id(request)
        rx = Prescription.objects.filter(id=rx_id, hospital_id=hid, is_deleted=False).first()
        if not rx:
            return api_error("Prescription not found", status_code=404)
        doctor = Doctor.objects.filter(hospital_id=hid, user=request.user, is_deleted=False).first()
        if not doctor or rx.doctor_id != doctor.id:
            return api_error("Forbidden: only the prescribing doctor can update this prescription", status_code=403)
        for field in ("diagnosis", "notes"):
            if field in request.data:
                setattr(rx, field, request.data[field])
        rx.save()
        return api_success(serialize_prescription(rx), message="Prescription updated")


class PrescriptionDispenseView(APIView):
    permission_classes = [require_roles("PHARMACIST")]

    @transaction.atomic
    def post(self, request, rx_id: int):
        hid = get_active_hospital_id(request)
        items_to_dispense = request.data.get("items") or []
        if not items_to_dispense:
            return api_error("items array is required for dispensing", status_code=400)

        rx = Prescription.objects.select_for_update().prefetch_related("items").filter(
            id=rx_id, hospital_id=hid, is_deleted=False
        ).first()
        if not rx:
            return api_error("Prescription not found", status_code=404)
        if rx.status == "CANCELLED":
            return api_error("Cannot dispense a cancelled prescription", status_code=400)

        for entry in items_to_dispense:
            item_id = int(entry["prescription_item_id"])
            qty = int(entry["quantity"])
            if qty <= 0:
                raise ValueError("Dispense quantity must be positive")
            rx_item = PrescriptionItem.objects.select_for_update().filter(
                id=item_id, prescription=rx, hospital_id=hid
            ).first()
            if not rx_item:
                raise ValueError(f"Prescription item {item_id} not found")
            remaining = rx_item.quantity_prescribed - rx_item.quantity_dispensed
            if qty > remaining:
                raise ValueError(f"Cannot dispense {qty} of {rx_item.medicine_name}; only {remaining} remaining")

            if rx_item.medicine_id:
                med = Medicine.objects.select_for_update().filter(
                    id=rx_item.medicine_id, hospital_id=hid, is_deleted=False
                ).first()
                if not med:
                    raise ValueError("Linked medicine not found in hospital inventory")
                if med.stock_quantity < qty:
                    raise ValueError(f"Insufficient stock for {med.name}: available {med.stock_quantity}, requested {qty}")
                med.stock_quantity -= qty
                med.save(update_fields=["stock_quantity"])

                if med.stock_quantity <= med.reorder_level:
                    admins = HospitalMembership.objects.filter(
                        hospital_id=hid, role="HOSPITAL_ADMIN", is_active=True
                    )
                    for admin in admins:
                        LambdaDispatcher.send_operational_event(
                            event_type="PHARMACY_LOW_STOCK",
                            hospital_id=hid,
                            user_id=admin.user_id,
                            title="Pharmacy Low Stock Alert",
                            message=f"{med.name} (SKU: {med.sku}) stock dropped to {med.stock_quantity}.",
                            idempotency_key=f"low-stock-{med.id}-{med.stock_quantity}",
                            metadata={"medicine_id": med.id, "stock_quantity": med.stock_quantity},
                        )

            rx_item.quantity_dispensed += qty
            rx_item.save(update_fields=["quantity_dispensed"])
            DispensingRecord.objects.create(
                hospital_id=hid,
                prescription=rx,
                prescription_item=rx_item,
                medicine_id=rx_item.medicine_id,
                pharmacist_user=request.user,
                quantity_dispensed=qty,
                notes=entry.get("notes"),
            )

        refreshed_items = list(PrescriptionItem.objects.filter(prescription=rx))
        if all(i.quantity_dispensed >= i.quantity_prescribed for i in refreshed_items):
            rx.status = "DISPENSED"
        elif any(i.quantity_dispensed > 0 for i in refreshed_items):
            rx.status = "PARTIALLY_DISPENSED"
        rx.save(update_fields=["status"])
        rx.refresh_from_db()

        AuditService.log(
            action="DISPENSE_PRESCRIPTION",
            resource_type="PRESCRIPTION",
            resource_id=rx.id,
            hospital_id=hid,
            actor_user=request.user,
            actor_role="PHARMACIST",
        )
        return api_success(serialize_prescription(rx), message="Medication dispensed")
