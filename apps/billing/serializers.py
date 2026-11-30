from rest_framework import serializers

from .models import CreditBalance, UsageRecord


class UsageRecordSerializer(serializers.ModelSerializer):
    class Meta:
        model = UsageRecord
        fields = [
            "id",
            "job",
            "llm_cost",
            "amount_charged",
            "created_at",
        ]
        read_only_fields = fields


class CreditBalanceSerializer(serializers.ModelSerializer):
    plan_name = serializers.CharField(source="plan.name", read_only=True)
    max_jobs_per_day = serializers.IntegerField(
        source="plan.max_jobs_per_day", read_only=True
    )
    max_concurrent_jobs = serializers.IntegerField(
        source="plan.max_concurrent_jobs", read_only=True
    )

    class Meta:
        model = CreditBalance
        fields = [
            "balance",
            "period_start",
            "period_end",
            "plan",
            "plan_name",
            "max_jobs_per_day",
            "max_concurrent_jobs",
        ]
        read_only_fields = fields
