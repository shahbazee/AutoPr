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
            "attempt_count",
            "max_attempts",
            "max_cost",
            "branch_name",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "status",
            "attempt_count",
            "max_attempts",
            "max_cost",
            "branch_name",
            "created_at",
        ]


class JobSerializer(serializers.ModelSerializer):
    class Meta:
        model = Job
        fields = [
            "id",
            "repository",
            "issue_number",
            "task_text",
            "status",
            "attempt_count",
            "max_attempts",
            "max_cost",
            "branch_name",
            "error_message",
            "created_at",
            "started_at",
            "finished_at",
        ]


class JobEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = JobEvent
        fields = ["id", "level", "step", "message", "created_at"]
