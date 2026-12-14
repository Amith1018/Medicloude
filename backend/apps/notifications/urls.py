from django.urls import path
from apps.notifications.views import (
    AuditLogListView,
    DocumentContentView,
    DocumentDownloadUrlView,
    DocumentListView,
    DocumentUploadView,
    NotificationListView,
    NotificationMarkAllReadView,
    NotificationMarkReadView,
)

notification_urlpatterns = [
    path("", NotificationListView.as_view(), name="notifications-list"),
    path("<int:notif_id>/read/", NotificationMarkReadView.as_view(), name="notifications-mark-read"),
    path("read-all/", NotificationMarkAllReadView.as_view(), name="notifications-mark-all-read"),
]

audit_urlpatterns = [
    path("", AuditLogListView.as_view(), name="audit-logs-list"),
]

document_urlpatterns = [
    path("", DocumentListView.as_view(), name="documents-list"),
    path("upload/", DocumentUploadView.as_view(), name="documents-upload"),
    path("<int:doc_id>/download-url/", DocumentDownloadUrlView.as_view(), name="documents-download-url"),
    path("<int:doc_id>/content/", DocumentContentView.as_view(), name="documents-content"),
]
