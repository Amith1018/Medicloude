from django.contrib import admin
from django.db import connection
from django.http import JsonResponse
from django.urls import include, path

from apps.accounts.urls import auth_urlpatterns, user_urlpatterns
from apps.admissions.urls import admission_urlpatterns, bed_urlpatterns
from apps.billing.urls import billing_urlpatterns, payment_urlpatterns
from apps.notifications.urls import audit_urlpatterns, document_urlpatterns, notification_urlpatterns


def health_view(request):
    return JsonResponse({"status": "healthy", "service": "medicloude-django-api"})


def ready_view(request):
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
        return JsonResponse({"status": "ready", "database": "connected"})
    except Exception:
        return JsonResponse({"status": "not_ready", "database": "disconnected"}, status=503)


urlpatterns = [
    path("admin/", admin.site.urls),
    path("health/", health_view),
    path("health", health_view),
    path("ready/", ready_view),
    path("ready", ready_view),
    path("api/v1/auth/", include(auth_urlpatterns)),
    path("api/v1/users/", include(user_urlpatterns)),
    path("api/v1/hospitals/", include("apps.hospitals.urls")),
    path("api/v1/departments/", include("apps.departments.urls")),
    path("api/v1/doctors/", include("apps.doctors.urls")),
    path("api/v1/patients/", include("apps.patients.urls")),
    path("api/v1/appointments/", include("apps.appointments.urls")),
    path("api/v1/beds/", include(bed_urlpatterns)),
    path("api/v1/admissions/", include(admission_urlpatterns)),
    path("api/v1/laboratory/", include("apps.laboratory.urls")),
    path("api/v1/pharmacy/", include("apps.pharmacy.urls")),
    path("api/v1/prescriptions/", include("apps.prescriptions.urls")),
    path("api/v1/billing/", include(billing_urlpatterns)),
    path("api/v1/payments/", include(payment_urlpatterns)),
    path("api/v1/notifications/", include(notification_urlpatterns)),
    path("api/v1/analytics/", include("apps.analytics.urls")),
    path("api/v1/audit-logs/", include(audit_urlpatterns)),
    path("api/v1/documents/", include(document_urlpatterns)),
]
