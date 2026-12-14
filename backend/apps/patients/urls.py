from django.urls import path
from apps.patients.views import (
    PatientDetailView,
    PatientLinkHospitalView,
    PatientListCreateView,
    PatientMeView,
    PatientShareConsentView,
    PatientSharedSummaryView,
)

urlpatterns = [
    path("", PatientListCreateView.as_view(), name="patients-list-create"),
    path("me/", PatientMeView.as_view(), name="patients-me"),
    path("me/link-hospital/", PatientLinkHospitalView.as_view(), name="patients-me-link-hospital"),
    path("<int:patient_id>/", PatientDetailView.as_view(), name="patients-detail"),
    path("<int:patient_id>/share-consent/", PatientShareConsentView.as_view(), name="patients-share-consent"),
    path("<int:patient_id>/shared-summary/", PatientSharedSummaryView.as_view(), name="patients-shared-summary"),
]
