from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.jobs.models import Job
from apps.jobs.tasks import process_job

from .models import PRComment, PullRequest
from .serializers import PRCommentSerializer, PullRequestSerializer
from .services import (
    AUTOPR_COMMENT_MARKER,
    apply_pull_request_state,
    post_pr_comment,
    sync_pull_request,
    sync_pull_requests_for_user,
)
from .webhooks import verify_signature

ACTIVE_JOB_STATUSES = [
    Job.Status.QUEUED,
    Job.Status.CLONING,
    Job.Status.ANALYZING,
    Job.Status.CODING,
    Job.Status.TESTING,
    Job.Status.RETRYING,
    Job.Status.PUSHING,
]


class PullRequestListView(generics.ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = PullRequestSerializer

    def get_queryset(self):
        return PullRequest.objects.filter(repository__owner=self.request.user)

    def list(self, request, *args, **kwargs):
        sync_pull_requests_for_user(request.user)
        return super().list(request, *args, **kwargs)


class PullRequestSyncView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        updated = sync_pull_requests_for_user(
            request.user, include_non_open=True
        )
        prs = PullRequest.objects.filter(repository__owner=request.user)
        return Response(
            {
                "updated": updated,
                "pull_requests": PullRequestSerializer(prs, many=True).data,
            }
        )


class PullRequestDetailView(generics.RetrieveAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = PullRequestSerializer
    lookup_url_kwarg = "pr_id"

    def get_queryset(self):
        return PullRequest.objects.filter(
            repository__owner=self.request.user
        ).select_related("repository", "job")

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        if (
            instance.state == PullRequest.State.OPEN
            or request.query_params.get("sync") == "1"
        ):
            sync_pull_request(instance)
        serializer = self.get_serializer(instance)
        return Response(serializer.data)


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


def _handle_pull_request_event(payload):
    action = payload.get("action", "")
    if action not in {"opened", "reopened", "closed"}:
        return
    pr_data = payload.get("pull_request") or {}
    pr_number = pr_data.get("number") or payload.get("number")
    repo_name = (payload.get("repository") or {}).get("full_name", "")
    if not pr_number or not repo_name:
        return
    pr = (
        PullRequest.objects.filter(
            github_pr_number=pr_number,
            repository__full_name=repo_name,
        )
        .select_related("job")
        .first()
    )
    if pr is None:
        return
    merged = bool(pr_data.get("merged"))
    state_str = pr_data.get("state") or (
        "closed" if action == "closed" else "open"
    )
    apply_pull_request_state(pr, state_str=state_str, merged=merged)


def _handle_issue_comment_event(payload):
    action = payload.get("action")
    if action is not None and action != "created":
        return
    comment = payload.get("comment", {})
    if comment.get("user", {}).get("type") == "Bot":
        return
    body = comment.get("body", "")
    if AUTOPR_COMMENT_MARKER in body:
        return
    if "@autopr" not in body:
        return
    repo_name = payload.get("repository", {}).get("full_name", "")
    pr_number = payload.get("issue", {}).get("number")
    pr = (
        PullRequest.objects.filter(
            github_pr_number=pr_number,
            repository__full_name=repo_name,
            repository__is_active=True,
            state=PullRequest.State.OPEN,
        )
        .select_related("repository", "job", "job__user")
        .first()
    )
    if pr is None:
        return
    comment_id = comment.get("id")
    if not comment_id:
        return
    if PRComment.objects.filter(github_comment_id=comment_id).exists():
        return
    comment_obj = PRComment.objects.create(
        pull_request=pr,
        github_comment_id=comment_id,
        author=comment.get("user", {}).get("login", ""),
        body=body,
    )
    task_text = body.replace("@autopr", "").strip()
    if not task_text:
        comment_obj.status = PRComment.Status.IGNORED
        comment_obj.save(update_fields=["status"])
        post_pr_comment(
            pr,
            "AutoPR saw your mention, but no instructions followed it. "
            "Please include the requested change after the mention.",
        )
        return
    if Job.objects.filter(
        repository=pr.repository,
        status__in=ACTIVE_JOB_STATUSES,
    ).exists():
        comment_obj.status = PRComment.Status.IGNORED
        comment_obj.save(update_fields=["status"])
        post_pr_comment(
            pr,
            "AutoPR skipped this update because another job is currently "
            "running on this repository. Please comment again once it "
            "finishes.",
        )
        return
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
        if event == "pull_request":
            _handle_pull_request_event(request.data)
        elif event == "issue_comment":
            _handle_issue_comment_event(request.data)
        return Response({"received": True})
