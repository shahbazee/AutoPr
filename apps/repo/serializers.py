from rest_framework import serializers

from .models import Repository


class RepositorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Repository
        fields = [
            "id",
            "github_id",
            "full_name",
            "default_branch",
            "clone_url",
            "is_private",
            "is_active",
            "synced_at",
            "created_at",
        ]
