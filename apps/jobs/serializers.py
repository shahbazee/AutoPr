from decimal import Decimal

from django.core.exceptions import ObjectDoesNotExist
from django.db.models import Sum
from rest_framework import serializers

from .models import Job, JobEvent


class JobCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Job
        fields = [
            "id",
            "repository",
            "issue_number",
            "task_text",
            "status",
            "runtime_profile",
            "attempt_count",
            "max_attempts",
            "max_cost",
            "branch_name",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "status",
            "runtime_profile",
            "attempt_count",
            "max_attempts",
            "max_cost",
            "branch_name",
            "created_at",
        ]


class JobSerializer(serializers.ModelSerializer):
    has_diff = serializers.SerializerMethodField()
    pull_request_id = serializers.SerializerMethodField()
    total_cost = serializers.SerializerMethodField()

    class Meta:
        model = Job
        fields = [
            "id",
            "repository",
            "issue_number",
            "task_text",
            "status",
            "runtime_profile",
            "attempt_count",
            "max_attempts",
            "max_cost",
            "total_cost",
            "branch_name",
            "error_message",
            "has_diff",
            "pull_request_id",
            "created_at",
            "started_at",
            "finished_at",
        ]

    def get_has_diff(self, obj):
        return bool((obj.diff or "").strip())

    def get_pull_request_id(self, obj):
        try:
            return obj.pull_request.id
        except ObjectDoesNotExist:
            return None

    def get_total_cost(self, obj):
        if hasattr(obj, "usage_cost_sum") and hasattr(obj, "llm_cost_sum"):
            usage_val = obj.usage_cost_sum or Decimal("0")
            llm_val = obj.llm_cost_sum or Decimal("0")
            cost_val = usage_val if usage_val > 0 else llm_val
            return f"{cost_val:.6f}"
        usage_agg = obj.usage_records.aggregate(s=Sum("amount_charged"))
        usage_val = usage_agg["s"] or Decimal("0")
        if usage_val > 0:
            return f"{usage_val:.6f}"
        llm_agg = obj.llm_calls.aggregate(s=Sum("cost"))
        llm_val = llm_agg["s"] or Decimal("0")
        return f"{llm_val:.6f}"


class JobEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = JobEvent
        fields = ["id", "level", "step", "message", "created_at"]
