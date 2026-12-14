from django.contrib import admin
from apps.hospitals.models import Hospital, PlatformSetting
from apps.departments.models import Department
from apps.doctors.models import Doctor, DoctorSchedule
from apps.patients.models import Patient, PatientHospitalLink, PatientSharingConsent
from apps.appointments.models import Appointment, Consultation
from apps.admissions.models import Admission, Bed
from apps.laboratory.models import LabReport, LabTest
from apps.pharmacy.models import Medicine
from apps.prescriptions.models import DispensingRecord, Prescription, PrescriptionItem
from apps.billing.models import Invoice, InvoiceItem, Payment
from apps.notifications.models import AuditLog, DocumentRecord, Notification


@admin.register(Hospital)
class HospitalAdmin(admin.ModelAdmin):
    list_display = ("code", "name", "city", "state", "status", "subscription_plan", "created_at")
    list_filter = ("status", "subscription_plan", "state")
    search_fields = ("code", "name", "registration_number", "city")
    date_hierarchy = "created_at"


@admin.register(PlatformSetting)
class PlatformSettingAdmin(admin.ModelAdmin):
    list_display = ("setting_key", "description", "updated_at")


@admin.register(Department)
class DepartmentAdmin(admin.ModelAdmin):
    list_display = ("code", "name", "hospital", "floor", "is_active")
    list_filter = ("hospital", "is_active")
    search_fields = ("code", "name")


@admin.register(Doctor)
class DoctorAdmin(admin.ModelAdmin):
    list_display = ("user", "hospital", "specialization", "license_number", "is_available")
    list_filter = ("hospital", "is_available", "department")
    search_fields = ("user__full_name", "license_number", "specialization")


@admin.register(Patient)
class PatientAdmin(admin.ModelAdmin):
    list_display = ("mrn", "full_name", "phone", "gender", "blood_group", "created_at")
    search_fields = ("mrn", "full_name", "phone", "email")
    date_hierarchy = "created_at"


@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    list_display = ("created_at", "hospital", "actor_user", "actor_role", "action", "resource_type", "status")
    list_filter = ("status", "actor_role", "resource_type", "hospital")
    search_fields = ("action", "resource_type", "actor_user__email")
    date_hierarchy = "created_at"
    readonly_fields = ("hospital", "actor_user", "actor_role", "action", "resource_type", "resource_id", "status", "ip_address", "details_json", "created_at")

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


admin.site.register([
    DoctorSchedule,
    PatientHospitalLink,
    PatientSharingConsent,
    Appointment,
    Consultation,
    Bed,
    Admission,
    LabTest,
    LabReport,
    Medicine,
    Prescription,
    PrescriptionItem,
    DispensingRecord,
    Invoice,
    InvoiceItem,
    Payment,
    Notification,
    DocumentRecord,
])
