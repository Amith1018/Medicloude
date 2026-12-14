from django.urls import path
from apps.doctors.views import DoctorDetailView, DoctorListCreateView, DoctorSchedulesView

urlpatterns = [
    path("", DoctorListCreateView.as_view(), name="doctors-list-create"),
    path("<int:doctor_id>/", DoctorDetailView.as_view(), name="doctors-detail"),
    path("<int:doctor_id>/schedules/", DoctorSchedulesView.as_view(), name="doctors-schedules"),
]
