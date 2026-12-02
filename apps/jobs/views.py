from decimal import Decimal

from django.db.models import DecimalField, OuterRef, Subquery, Sum
from django.db.models.functions import Coalesce
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.services.github import GitHubError
from apps.billing.models import CreditBalance, UsageRecord
from apps.repo.models import Repository
from apps.repo.services import fetch_issue

from .analytics import build_user_analytics
from .models import Job, LLMCall
from .permissions import IsJobOwner
from .sandbox import stop_job_containers
from .serializers import JobEventSerializer, JobSerializer
from .tasks import process_job

ACTIVE_STATUSES = [
    Job.Status.QUEUED,
    Job.Status.CLONING,
    Job.Status.ANALYZING,
    Job.Status.CODING,
    Job.Status.TESTING,
    Job.Status.RETRYING,
    Job.Status.PUSHING,
]


def _check_billing_limits(user):
    balance_obj = (
        CreditBalance.objects.select_related("plan").filter(user=user).first()
    )
    if balance_obj is None:
        return None
    if balance_obj.balance <= 0:
        return Response(
            {"detail": "Insufficient credit balance."},
            status=status.HTTP_402_PAYMENT_REQUIRED,
        )
    active_count = Job.objects.filter(
        user=user, status__in=ACTIVE_STATUSES
    ).count()
    if active_count >= balance_obj.plan.max_concurrent_jobs:
        return Response(
            {"detail": "Concurrent job limit reached for your plan."},
            status=status.HTTP_429_TOO_MANY_REQUESTS,
        )
    today_count = Job.objects.filter(
        user=user, created_at__date=timezone.localdate()
    ).count()
    if today_count >= balance_obj.plan.max_jobs_per_day:
        return Response(
            {"detail": "Daily job limit reached for your plan."},
            status=status.HTTP_429_TOO_MANY_REQUESTS,
        )
    return None


def _with_cost_annotations(queryset):
    llm_cost_sq = Subquery(
        LLMCall.objects.filter(job_id=OuterRef("pk"))
        .values("job_id")
        .annotate(s=Sum("cost"))
        .values("s")[:1],
        output_field=DecimalField(max_digits=12, decimal_places=6),
    )
    usage_cost_sq = Subquery(
        UsageRecord.objects.filter(job_id=OuterRef("pk"))
        .values("job_id")
        .annotate(s=Sum("amount_charged"))
        .values("s")[:1],
        output_field=DecimalField(max_digits=12, decimal_places=6),
    )
    return queryset.select_related("pull_request").annotate(
        llm_cost_sum=Coalesce(llm_cost_sq, Decimal("0")),
        usage_cost_sum=Coalesce(usage_cost_sq, Decimal("0")),
    )


class JobListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        jobs = _with_cost_annotations(
            Job.objects.filter(user=request.user)
        ).order_by("-created_at")
        data = JobSerializer(jobs, many=True).data
        return Response(data)

    def post(self, request):
        repo_id = request.data.get("repository")
        task_text = request.data.get("task_text")
        issue_number = request.data.get("issue_number")
        if not repo_id:
            return Response(
                {"detail": "repository is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        repo = get_object_or_404(Repository, id=repo_id, owner=request.user)
        if not repo.is_active:
            return Response(
                {
                    "detail": (
                        f"Repository '{repo.full_name}' is turned OFF. "
                        "Switch it ON before dispatching jobs."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not task_text and issue_number is not None:
            try:
                issue = fetch_issue(request.user, repo, issue_number)
            except GitHubError as exc:
                return Response(
                    {"detail": str(exc)},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            task_text = f"{issue['title']}\n\n{issue['body']}".strip()
        if not task_text:
            return Response(
                {"detail": "task_text or issue_number is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if Job.objects.filter(
            repository=repo, status__in=ACTIVE_STATUSES
        ).exists():
            return Response(
                {"detail": "A job is already running for this repository."},
                status=status.HTTP_409_CONFLICT,
            )
        limit_response = _check_billing_limits(request.user)
        if limit_response is not None:
            return limit_response
        data = {
            "user": request.user,
            "repository": repo,
            "task_text": task_text,
            "status": Job.Status.QUEUED,
        }
        if issue_number is not None:
            data["issue_number"] = issue_number
        job = Job.objects.create(**data)
        process_job.delay(job.id)
        return Response(
            JobSerializer(job).data,
            status=status.HTTP_201_CREATED,
        )


class JobDetailView(generics.RetrieveAPIView):
    permission_classes = [IsAuthenticated, IsJobOwner]
    serializer_class = JobSerializer
    lookup_field = "id"
    lookup_url_kwarg = "job_id"

    def get_queryset(self):
        return _with_cost_annotations(
            Job.objects.filter(user=self.request.user)
        )


class JobEventView(generics.ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = JobEventSerializer

    def get_queryset(self):
        job = get_object_or_404(
            Job, id=self.kwargs["job_id"], user=self.request.user
        )
        return job.events.all()


class JobDiffView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, job_id):
        job = get_object_or_404(Job, id=job_id, user=request.user)
        return Response({"diff": job.diff})


class JobCostView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, job_id):
        job = get_object_or_404(Job, id=job_id, user=request.user)
        calls = job.llm_calls.all()
        total_cost = sum((call.cost for call in calls), Decimal("0"))
        input_tokens = sum(call.input_tokens for call in calls)
        output_tokens = sum(call.output_tokens for call in calls)
        attempts = [
            {
                "attempt_number": call.attempt_number,
                "cost": str(call.cost),
                "success": call.success,
            }
            for call in calls
        ]
        return Response(
            {
                "total_cost": str(total_cost),
                "input_tokens": input_tokens,
                "output_tokens": output_tokens,
                "attempts": attempts,
            }
        )


class JobCancelView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, job_id):
        job = get_object_or_404(Job, id=job_id, user=request.user)
        finished = [
            Job.Status.DONE,
            Job.Status.FAILED,
            Job.Status.CANCELLED,
            Job.Status.PR_OPENED,
        ]
        if job.status in finished:
            return Response(
                {"detail": "Job already finished."},
                status=status.HTTP_409_CONFLICT,
            )
        job.status = Job.Status.CANCELLED
        job.save(update_fields=["status"])
        stop_job_containers(job.id)
        return Response(JobSerializer(job).data)


class JobStreamView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, job_id):
        job = get_object_or_404(Job, id=job_id, user=request.user)
        after = request.query_params.get("after")
        events = job.events.all().order_by("id")
        if after:
            try:
                after_id = int(after)
            except ValueError:
                after_id = 0
            events = events.filter(id__gt=after_id)
        data = JobEventSerializer(events, many=True).data
        return Response({"status": job.status, "events": data})


class AnalyticsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        payload = build_user_analytics(request.user, request.query_params)
        return Response(payload)
