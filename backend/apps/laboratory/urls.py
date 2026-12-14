from django.urls import path
from apps.laboratory.views import LabReportSubmitView, LabSampleStatusView, LabTestListCreateView

urlpatterns = [
    path("tests/", LabTestListCreateView.as_view(), name="lab-tests-list-create"),
    path("tests/<int:test_id>/sample-status/", LabSampleStatusView.as_view(), name="lab-sample-status"),
    path("tests/<int:test_id>/report/", LabReportSubmitView.as_view(), name="lab-report-submit"),
]
