from django.urls import path
from apps.departments.views import DepartmentDetailView, DepartmentListCreateView

urlpatterns = [
    path("", DepartmentListCreateView.as_view(), name="departments-list-create"),
    path("<int:dept_id>/", DepartmentDetailView.as_view(), name="departments-detail"),
]
