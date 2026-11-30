from django.urls import path

from .views import BalanceView, UsageListView

urlpatterns = [
    path("usage/", UsageListView.as_view(), name="billing-usage"),
    path("balance/", BalanceView.as_view(), name="billing-balance"),
]
