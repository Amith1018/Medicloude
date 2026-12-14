from django.urls import path
from apps.billing.views import InvoiceListCreateView, PaymentListCreateView

billing_urlpatterns = [
    path("invoices/", InvoiceListCreateView.as_view(), name="billing-invoices-list-create"),
]

payment_urlpatterns = [
    path("", PaymentListCreateView.as_view(), name="payments-list-create"),
]
