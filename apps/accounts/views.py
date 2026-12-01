import secrets
from urllib.parse import urlencode

from django.contrib.auth import get_user_model
from django.shortcuts import redirect
from rest_framework import generics, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from .models import GitHubAccount
from .serializers import MeSerializer
from .services.crypto import encrypt_token
from .services.github import (
    SCOPE,
    GitHubError,
    build_login_url,
    exchange_code_for_token,
    fetch_github_user,
)

User = get_user_model()


class GitHubLoginView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        state = secrets.token_urlsafe(32)
        request.session["oauth_state"] = state
        return redirect(build_login_url(state))


class GitHubCallbackView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        wants_html = "text/html" in request.META.get("HTTP_ACCEPT", "")
        code = request.query_params.get("code")
        state = request.query_params.get("state")
        save_state = request.session.pop("oauth_state", None)
        if not code or state != save_state:
            if wants_html:
                params = urlencode(
                    {"auth_error": "Invalid state or missing code."}
                )
                return redirect(f"/#{params}")
            return Response(
                {"detail": "Invalid state or missing code."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            access_token = exchange_code_for_token(code)
            github_user = fetch_github_user(access_token)
        except GitHubError as exc:
            if wants_html:
                params = urlencode({"auth_error": str(exc)})
                return redirect(f"/#{params}")
            return Response(
                {"detail": str(exc)},
                status=status.HTTP_502_BAD_GATEWAY,
            )
        user = self.get_or_create_user(github_user)
        self.save_github_account(user, github_user, access_token)
        refresh = RefreshToken.for_user(user)
        payload = {
            "access": str(refresh.access_token),
            "refresh": str(refresh),
            "username": user.username,
        }
        if wants_html:
            return redirect(f"/#{urlencode(payload)}")
        return Response(payload)

    def get_or_create_user(self, github_user):
        username = github_user.get("login")
        email = github_user.get("email")
        user, _ = User.objects.get_or_create(
            username=username, defaults={"email": email}
        )
        return user

    def save_github_account(self, user, github_user, access_token):
        account, _ = GitHubAccount.objects.update_or_create(
            user=user,
            defaults={
                "github_user_id": github_user.get("github_user_id"),
                "github_login": github_user.get("login"),
                "access_token": encrypt_token(access_token),
                "token_scopes": SCOPE,
            },
        )
        return account


class GitHubDisconnectView(APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request):
        deleted, _ = GitHubAccount.objects.filter(
            user=request.user,
        ).delete()
        if deleted == 0:
            return Response(
                {"detail": "GitHub account not connected."},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(generics.RetrieveAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = MeSerializer

    def get_object(self):
        return self.request.user
