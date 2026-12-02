from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.services.crypto import decrypt_token
from apps.accounts.services.github import GitHubError
from apps.repo.services import fetch_repo_issues

from .models import Repository
from .serializers import RepositorySerializer
from .services import sync_repositories


class RepoSyncView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        try:
            count = sync_repositories(request.user)
        except GitHubError as exc:
            return Response(
                {"detail": str(exc)},
                status=status.HTTP_502_BAD_GATEWAY,
            )
        return Response(
            {"synced": count},
            status=status.HTTP_202_ACCEPTED,
        )


class RepoListView(generics.ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = RepositorySerializer

    def get_queryset(self):
        return Repository.objects.filter(owner=self.request.user)


class RepoDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, repo_id):
        repo = get_object_or_404(Repository, id=repo_id, owner=request.user)
        raw_val = request.data.get("is_active")
        if raw_val is None:
            next_val = not repo.is_active
        elif isinstance(raw_val, bool):
            next_val = raw_val
        else:
            return Response(
                {"detail": "is_active must be a boolean."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        repo.is_active = next_val
        repo.save(update_fields=["is_active"])
        return Response(RepositorySerializer(repo).data)


class RepoIssuesView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, repo_id):
        repo = get_object_or_404(Repository, id=repo_id, owner=request.user)
        account = getattr(request.user, "github_account", None)
        if account is None:
            return Response(
                {"detail": "GitHub account not connected."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            token = decrypt_token(account.access_token)
            issues = fetch_repo_issues(token, repo.full_name)
        except GitHubError as exc:
            return Response(
                {"detail": str(exc)},
                status=status.HTTP_502_BAD_GATEWAY,
            )
        return Response(issues)
