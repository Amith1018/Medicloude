from django.urls import path
from apps.pharmacy.views import DispensingRecordListView, MedicineDetailView, MedicineListCreateView

urlpatterns = [
    path("medicines/", MedicineListCreateView.as_view(), name="pharmacy-medicines-list"),
    path("medicines/<int:med_id>/", MedicineDetailView.as_view(), name="pharmacy-medicines-detail"),
    path("dispensing-records/", DispensingRecordListView.as_view(), name="pharmacy-dispensing-records"),
]
