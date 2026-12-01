from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.jobs.models import Job
from apps.jobs.tasks import process_job

from .models import PRComment, PullRequest
from .serializers import PRCommentSerializer, PullRequestSerializer
from .webhooks import verify_signature


class PullRequestListView(generics.ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = PullRequestSerializer

    def get_queryset(self):
        return PullRequest.objects.filter(repository__owner=self.request.user)


class PullRequestDetailView(generics.RetrieveAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = PullRequestSerializer
    lookup_url_kwarg = "pr_id"

    def get_queryset(self):
        return PullRequest.objects.filter(repository__owner=self.request.user)


class PRCommentListView(generics.ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = PRCommentSerializer

    def get_queryset(self):
        pr = get_object_or_404(
            PullRequest,
            id=self.kwargs["pr_id"],
            repository__owner=self.request.user,
        )
        return pr.comments.all()


class GitHubWebhookView(APIView):
    authentication_classes = []
    permission_classes = []

    def post(self, request):
        signature = request.headers.get("X-Hub-Signature-256", "")
        if not verify_signature(request.body, signature):
            return Response(
                {"detail": "Invalid signature."},
                status=status.HTTP_403_FORBIDDEN,
            )
        event = request.headers.get("X-GitHub-Event", "")
        if event != "issue_comment":
            return Response({"received": True})
        payload = request.data
        comment = payload.get("comment", {})
        if comment.get("user", {}).get("type") == "Bot":
            return Response({"received": True})
        body = comment.get("body", "")
        if "@autopr" not in body:
            return Response({"received": True})
        repo_name = payload.get("repository", {}).get("full_name", "")
        pr_number = payload.get("issue", {}).get("number")
        try:
            pr = PullRequest.objects.get(
                github_pr_number=pr_number,
                repository__full_name=repo_name,
            )
        except PullRequest.DoesNotExist:
            return Response({"received": True})
        if not pr.repository.is_active:
            return Response({"received": True})
        if pr.state != PullRequest.State.OPEN:
            return Response({"received": True})
        comment_id = comment.get("id")
        if not comment_id:
            return Response({"received": True})
        if PRComment.objects.filter(github_comment_id=comment_id).exists():
            return Response({"received": True})
        comment_obj = PRComment.objects.create(
            pull_request=pr,
            github_comment_id=comment_id,
            author=comment.get("user", {}).get("login", ""),
            body=body,
        )
        task_text = body.replace("@autopr", "").strip()
        if not task_text:
            return Response({"received": True})
        if Job.objects.filter(
            repository=pr.repository,
            status__in=[
                "queued",
                "cloning",
                "analyzing",
                "coding",
                "testing",
                "retrying",
                "pushing",
            ],
        ).exists():
            return Response({"received": True})
        job = Job.objects.create(
            user=pr.job.user,
            repository=pr.repository,
            parent_job=pr.job,
            task_text=task_text,
        )
        comment_obj.followup_job = job
        comment_obj.status = PRComment.Status.PROCESSING
        comment_obj.save()
        process_job.delay(job.id)
        return Response({"received": True})
