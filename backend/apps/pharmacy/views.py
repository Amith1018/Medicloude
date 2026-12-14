from datetime import date
from django.db.models import F, Q
from rest_framework.views import APIView

from apps.pharmacy.models import Medicine
from apps.prescriptions.models import DispensingRecord
from common.pagination import MediCloudePagination
from common.permissions import get_active_hospital_id, require_roles
from common.utils import api_error, api_success


def serialize_medicine(m: Medicine) -> dict:
    return {
        "id": m.id,
        "hospital_id": m.hospital_id,
        "sku": m.sku,
        "name": m.name,
        "generic_name": m.generic_name,
        "category": m.category,
        "manufacturer": m.manufacturer,
        "batch_number": m.batch_number,
        "unit": m.unit,
        "stock_quantity": m.stock_quantity,
        "reorder_level": m.reorder_level,
        "is_low_stock": m.stock_quantity <= m.reorder_level,
        "unit_price": float(m.unit_price or 0),
        "expiry_date": m.expiry_date.isoformat() if m.expiry_date else None,
        "created_at": m.created_at.isoformat(),
    }


class MedicineListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [require_roles("HOSPITAL_ADMIN", "PHARMACIST", "DOCTOR")()]
        return [require_roles("HOSPITAL_ADMIN", "PHARMACIST")()]

    def get(self, request):
        hid = get_active_hospital_id(request)
        qs = Medicine.objects.filter(hospital_id=hid, is_deleted=False)
        search = request.query_params.get("search")
        if search:
            qs = qs.filter(Q(name__icontains=search) | Q(sku__icontains=search) | Q(generic_name__icontains=search))
        if request.query_params.get("low_stock") == "true":
            qs = qs.filter(stock_quantity__lte=F("reorder_level"))
        paginator = MediCloudePagination()
        page = paginator.paginate_queryset(qs, request)
        return paginator.get_paginated_response([serialize_medicine(m) for m in page])

    def post(self, request):
        hid = get_active_hospital_id(request)
        if not request.data.get("sku") or not request.data.get("name"):
            return api_error("sku and name are required", status_code=400)
        sku = request.data["sku"].strip().upper()
        if Medicine.objects.filter(hospital_id=hid, sku=sku, is_deleted=False).exists():
            return api_error("Medicine SKU already exists in this hospital", status_code=409)

        expiry = date.fromisoformat(request.data["expiry_date"]) if request.data.get("expiry_date") else None
        med = Medicine.objects.create(
            hospital_id=hid,
            sku=sku,
            name=request.data["name"].strip(),
            generic_name=request.data.get("generic_name"),
            category=request.data.get("category", "GENERAL"),
            manufacturer=request.data.get("manufacturer"),
            batch_number=request.data.get("batch_number"),
            unit=request.data.get("unit", "TABLET"),
            stock_quantity=int(request.data.get("stock_quantity", 0)),
            reorder_level=int(request.data.get("reorder_level", 20)),
            unit_price=request.data.get("unit_price", 0),
            expiry_date=expiry,
        )
        return api_success(serialize_medicine(med), message="Medicine added to inventory", status_code=201)


class MedicineDetailView(APIView):
    permission_classes = [require_roles("HOSPITAL_ADMIN", "PHARMACIST")]

    def put(self, request, med_id: int):
        return self._update(request, med_id)

    def patch(self, request, med_id: int):
        return self._update(request, med_id)

    def _update(self, request, med_id: int):
        hid = get_active_hospital_id(request)
        med = Medicine.objects.filter(id=med_id, hospital_id=hid, is_deleted=False).first()
        if not med:
            return api_error("Medicine not found", status_code=404)
        for field in ("name", "generic_name", "category", "manufacturer", "batch_number", "unit", "stock_quantity", "reorder_level", "unit_price"):
            if field in request.data:
                setattr(med, field, request.data[field])
        if request.data.get("expiry_date"):
            med.expiry_date = date.fromisoformat(request.data["expiry_date"])
        med.save()
        return api_success(serialize_medicine(med), message="Medicine updated")


class DispensingRecordListView(APIView):
    permission_classes = [require_roles("HOSPITAL_ADMIN", "PHARMACIST")]

    def get(self, request):
        hid = get_active_hospital_id(request)
        qs = DispensingRecord.objects.filter(hospital_id=hid).order_by("-id")
        paginator = MediCloudePagination()
        page = paginator.paginate_queryset(qs, request)
        data = [
            {
                "id": r.id,
                "hospital_id": r.hospital_id,
                "prescription_id": r.prescription_id,
                "prescription_item_id": r.prescription_item_id,
                "medicine_id": r.medicine_id,
                "pharmacist_user_id": r.pharmacist_user_id,
                "quantity_dispensed": r.quantity_dispensed,
                "notes": r.notes,
                "created_at": r.created_at.isoformat(),
            }
            for r in page
        ]
        return paginator.get_paginated_response(data)
