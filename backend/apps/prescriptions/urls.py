from django.urls import path
from apps.prescriptions.views import (
    PrescriptionDetailView,
    PrescriptionDispenseView,
    PrescriptionListCreateView,
)

urlpatterns = [
    path("", PrescriptionListCreateView.as_view(), name="prescriptions-list-create"),
    path("<int:rx_id>/", PrescriptionDetailView.as_view(), name="prescriptions-detail"),
    path("<int:rx_id>/dispense/", PrescriptionDispenseView.as_view(), name="prescriptions-dispense"),
]
