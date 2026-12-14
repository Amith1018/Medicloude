from django.urls import path
from apps.admissions.views import (
    AdmissionDischargeView,
    AdmissionListCreateView,
    BedListCreateView,
    BedStatusView,
)

bed_urlpatterns = [
    path("", BedListCreateView.as_view(), name="beds-list-create"),
    path("<int:bed_id>/status/", BedStatusView.as_view(), name="beds-status"),
]

admission_urlpatterns = [
    path("", AdmissionListCreateView.as_view(), name="admissions-list-create"),
    path("<int:admission_id>/discharge/", AdmissionDischargeView.as_view(), name="admissions-discharge"),
]
