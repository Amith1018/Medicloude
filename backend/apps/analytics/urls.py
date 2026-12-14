from django.urls import path
from apps.analytics.views import HospitalAnalyticsView, PlatformAnalyticsView

urlpatterns = [
    path("platform/", PlatformAnalyticsView.as_view(), name="analytics-platform"),
    path("hospital/", HospitalAnalyticsView.as_view(), name="analytics-hospital"),
]
