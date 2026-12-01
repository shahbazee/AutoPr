from rest_framework import serializers

from .models import PRComment, PullRequest


class PullRequestSerializer(serializers.ModelSerializer):
    pr_number = serializers.IntegerField(
        source="github_pr_number", read_only=True
    )
    status = serializers.CharField(source="state", read_only=True)

    class Meta:
        model = PullRequest
        fields = [
            "id",
            "job",
            "repository",
            "pr_number",
            "url",
            "title",
            "body",
            "head_branch",
            "base_branch",
            "status",
            "created_at",
        ]
        read_only_fields = fields


class PRCommentSerializer(serializers.ModelSerializer):
    class Meta:
        model = PRComment
        fields = ["id", "author", "body", "created_at"]
