from decimal import Decimal

from django.conf import settings
from django.db import models


class Plan(models.Model):
    name = models.CharField(max_length=255, unique=True)
    monthly_credit_limit = models.DecimalField(max_digits=12, decimal_places=6)
    max_jobs_per_day = models.PositiveIntegerField()
    max_concurrent_jobs = models.PositiveIntegerField()

    def __str__(self):
        return self.name


class CreditBalance(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="credit_balance",
    )
    plan = models.ForeignKey(
        Plan,
        on_delete=models.PROTECT,
        related_name="credit_balances",
    )
    balance = models.DecimalField(
        max_digits=12, decimal_places=6, default=Decimal("0")
    )
    period_start = models.DateTimeField()
    period_end = models.DateTimeField()

    def __str__(self):
        return f"User {self.user_id}: {self.balance}"


class UsageRecord(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="usage_records",
    )
    job = models.ForeignKey(
        "jobs.Job",
        on_delete=models.PROTECT,
        related_name="usage_records",
    )
    llm_cost = models.DecimalField(max_digits=12, decimal_places=6)
    amount_charged = models.DecimalField(max_digits=12, decimal_places=6)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Usage: job {self.job_id}, charged {self.amount_charged}"
