from django.urls import path
from apps.hospitals.views import (
    CurrentHospitalSettingsView,
    CurrentHospitalView,
    HospitalDetailView,
    HospitalListCreateView,
    HospitalStatusView,
    HospitalSubscriptionView,
    PlatformSettingsView,
)

urlpatterns = [
    path("", HospitalListCreateView.as_view(), name="hospitals-list-create"),
    path("current/", CurrentHospitalView.as_view(), name="hospitals-current"),
    path("current/settings/", CurrentHospitalSettingsView.as_view(), name="hospitals-current-settings"),
    path("platform/settings/", PlatformSettingsView.as_view(), name="platform-settings"),
    path("<int:hospital_id>/", HospitalDetailView.as_view(), name="hospitals-detail"),
    path("<int:hospital_id>/status/", HospitalStatusView.as_view(), name="hospitals-status"),
    path("<int:hospital_id>/subscription/", HospitalSubscriptionView.as_view(), name="hospitals-subscription"),
]
