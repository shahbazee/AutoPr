from django.contrib.auth import get_user_model
from rest_framework import serializers

User = get_user_model()


class MeSerializer(serializers.ModelSerializer):
    github_login = serializers.SerializerMethodField()
    github_connected = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "github_login",
            "github_connected",
        ]

    def get_github_login(self, obj):
        account = getattr(obj, "github_account", None)
        if account is None:
            return None
        return account.github_login

    def get_github_connected(self, obj):
        return getattr(obj, "github_account", None) is not None
