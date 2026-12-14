from django.db.models import F, Sum
from rest_framework.views import APIView

from apps.accounts.models import HospitalMembership, User
from apps.admissions.models import Admission, Bed
from apps.appointments.models import Appointment
from apps.billing.models import Invoice, Payment
from apps.departments.models import Department
from apps.doctors.models import Doctor
from apps.hospitals.models import Hospital
from apps.laboratory.models import LabTest
from apps.patients.models import PatientHospitalLink
from apps.pharmacy.models import Medicine
from common.permissions import IsSuperAdmin, get_active_hospital_id, require_roles
from common.utils import api_success


class PlatformAnalyticsView(APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        hospitals = Hospital.objects.filter(is_deleted=False).order_by("id")
        breakdown = [
            {
                "id": h.id,
                "name": h.name,
                "code": h.code,
                "status": h.status,
                "subscription_plan": h.subscription_plan,
                "users_count": HospitalMembership.objects.filter(hospital=h, is_active=True).count(),
                "appointments_count": Appointment.objects.filter(hospital=h, is_deleted=False).count(),
            }
            for h in hospitals
        ]
        return api_success(
            {
                "summary": {
                    "total_hospitals": hospitals.count(),
                    "active_hospitals": hospitals.filter(status="ACTIVE").count(),
                    "suspended_hospitals": hospitals.filter(status="SUSPENDED").count(),
                    "total_users": User.objects.filter(is_deleted=False).count(),
                    "total_doctors": Doctor.objects.filter(is_deleted=False).count(),
                    "total_appointments": Appointment.objects.filter(is_deleted=False).count(),
                },
                "hospitals": breakdown,
            }
        )


class HospitalAnalyticsView(APIView):
    permission_classes = [require_roles("HOSPITAL_ADMIN", "ACCOUNTANT", "DOCTOR", "RECEPTIONIST", "PHARMACIST", "LAB_TECHNICIAN")]

    def get(self, request):
        hid = get_active_hospital_id(request)
        total_staff = HospitalMembership.objects.filter(hospital_id=hid, is_active=True).exclude(role="PATIENT").count()
        total_doctors = Doctor.objects.filter(hospital_id=hid, is_deleted=False).count()
        total_patients = PatientHospitalLink.objects.filter(hospital_id=hid, status="VERIFIED").count()
        total_departments = Department.objects.filter(hospital_id=hid, is_deleted=False).count()

        appts = Appointment.objects.filter(hospital_id=hid, is_deleted=False)
        beds = Bed.objects.filter(hospital_id=hid, is_deleted=False)

        total_billed = Invoice.objects.filter(hospital_id=hid, is_deleted=False).aggregate(total=Sum("total_amount"))["total"] or 0
        total_collected = Payment.objects.filter(hospital_id=hid, status="COMPLETED").aggregate(total=Sum("amount"))["total"] or 0

        dept_stats = [
            {
                "department": d.name,
                "appointments": Appointment.objects.filter(hospital_id=hid, department=d, is_deleted=False).count(),
                "doctors": Doctor.objects.filter(hospital_id=hid, department=d, is_deleted=False).count(),
            }
            for d in Department.objects.filter(hospital_id=hid, is_deleted=False)
        ]

        return api_success(
            {
                "summary": {
                    "total_staff": total_staff,
                    "total_doctors": total_doctors,
                    "total_patients": total_patients,
                    "total_departments": total_departments,
                    "appointments_total": appts.count(),
                    "appointments_scheduled": appts.filter(status="SCHEDULED").count(),
                    "appointments_completed": appts.filter(status="COMPLETED").count(),
                    "beds_total": beds.count(),
                    "beds_occupied": beds.filter(status="OCCUPIED").count(),
                    "beds_available": beds.filter(status="AVAILABLE").count(),
                    "active_admissions": Admission.objects.filter(hospital_id=hid, status="ADMITTED").count(),
                    "lab_pending": LabTest.objects.filter(
                        hospital_id=hid, is_deleted=False, status__in=["ORDERED", "SAMPLE_COLLECTED", "IN_PROGRESS"]
                    ).count(),
                    "lab_completed": LabTest.objects.filter(hospital_id=hid, is_deleted=False, status="COMPLETED").count(),
                    "low_stock_medicines": Medicine.objects.filter(
                        hospital_id=hid, is_deleted=False, stock_quantity__lte=F("reorder_level")
                    ).count(),
                    "total_billed": float(total_billed),
                    "total_collected": float(total_collected),
                    "outstanding_balance": round(max(float(total_billed) - float(total_collected), 0.0), 2),
                },
                "department_breakdown": dept_stats,
            }
        )
