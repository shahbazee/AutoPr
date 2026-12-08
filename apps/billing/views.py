import calendar
from datetime import date

from django.shortcuts import get_object_or_404
from rest_framework import generics
from rest_framework.permissions import IsAuthenticated

from .models import CreditBalance, Plan, UsageRecord
from .serializers import CreditBalanceSerializer, UsageRecordSerializer


class UsageListView(generics.ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = UsageRecordSerializer

    def get_queryset(self):
        queryset = UsageRecord.objects.filter(user=self.request.user)
        date_from = self.request.query_params.get("from")
        date_to = self.request.query_params.get("to")
        if date_from:
            try:
                start = date.fromisoformat(date_from)
            except ValueError:
                start = None
            if start:
                queryset = queryset.filter(created_at__date__gte=start)
        if date_to:
            try:
                end = date.fromisoformat(date_to)
            except ValueError:
                end = None
            if end:
                queryset = queryset.filter(created_at__date__lte=end)
        return queryset


class BalanceView(generics.RetrieveAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = CreditBalanceSerializer

    def get_object(self):
        plan, _ = Plan.objects.get_or_create(
            name="Free",
            defaults={
                "monthly_credit_limit": 5,
                "max_jobs_per_day": 5,
                "max_concurrent_jobs": 1,
            },
        )
        today = date.today()
        period_start = today.replace(day=1)
        last_day = calendar.monthrange(today.year, today.month)[1]
        period_end = today.replace(day=last_day)
        balance, _ = CreditBalance.objects.get_or_create(
            user=self.request.user,
            defaults={
                "plan": plan,
                "balance": 0,
                "period_start": period_start,
                "period_end": period_end,
            },
        )
        return balance