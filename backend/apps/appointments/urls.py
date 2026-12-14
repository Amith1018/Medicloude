from django.urls import path
from apps.appointments.views import (
    AppointmentAvailabilityView,
    AppointmentConsultationView,
    AppointmentDetailView,
    AppointmentListCreateView,
    AppointmentRescheduleView,
    AppointmentStatusView,
)

urlpatterns = [
    path("", AppointmentListCreateView.as_view(), name="appointments-list-create"),
    path("availability/", AppointmentAvailabilityView.as_view(), name="appointments-availability"),
    path("<int:appt_id>/", AppointmentDetailView.as_view(), name="appointments-detail"),
    path("<int:appt_id>/status/", AppointmentStatusView.as_view(), name="appointments-status"),
    path("<int:appt_id>/reschedule/", AppointmentRescheduleView.as_view(), name="appointments-reschedule"),
    path("<int:appt_id>/consultation/", AppointmentConsultationView.as_view(), name="appointments-consultation"),
]
