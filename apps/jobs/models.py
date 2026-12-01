from decimal import Decimal

from django.conf import settings
from django.db import models


class Job(models.Model):
    class Status(models.TextChoices):
        QUEUED = "queued", "Queued"
        CLONING = "cloning", "Cloning"
        ANALYZING = "analyzing", "Analyzing"
        CODING = "coding", "Coding"
        TESTING = "testing", "Testing"
        RETRYING = "retrying", "Retrying"
        PUSHING = "pushing", "Pushing"
        PR_OPENED = "pr_opened", "PR opened"
        DONE = "done", "Done"
        FAILED = "failed", "Failed"
        CANCELLED = "cancelled", "Cancelled"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="jobs",
    )
    repository = models.ForeignKey(
        "repo.Repository",
        on_delete=models.PROTECT,
        related_name="jobs",
    )
    parent_job = models.ForeignKey(
        "self",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="followup_jobs",
    )
    issue_number = models.IntegerField(null=True, blank=True)
    task_text = models.TextField()
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.QUEUED,
    )
    attempt_count = models.IntegerField(default=0)
    max_attempts = models.IntegerField(default=3)
    max_cost = models.DecimalField(
        max_digits=12, decimal_places=6, default=Decimal("1.00")
    )
    branch_name = models.CharField(max_length=255, blank=True)
    runtime_profile = models.CharField(max_length=50, blank=True)
    diff = models.TextField(blank=True)
    error_message = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    started_at = models.DateTimeField(null=True, blank=True)
    finished_at = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f"Job #{self.id} ({self.status})"


class JobEvent(models.Model):
    class Level(models.TextChoices):
        INFO = "info", "Info"
        WARNING = "warning", "Warning"
        ERROR = "error", "Error"

    job = models.ForeignKey(
        Job, on_delete=models.CASCADE, related_name="events"
    )
    level = models.CharField(
        max_length=10, choices=Level.choices, default=Level.INFO
    )
    step = models.CharField(max_length=30)
    message = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]
        indexes = [
            models.Index(fields=["job", "created_at"]),
        ]

    def __str__(self):
        return f"[{self.level}] {self.message[:50]}"


class LLMCall(models.Model):
    job = models.ForeignKey(
        Job, on_delete=models.CASCADE, related_name="llm_calls"
    )
    attempt_number = models.PositiveIntegerField()
    model = models.CharField(max_length=100)
    input_tokens = models.PositiveIntegerField()
    output_tokens = models.PositiveIntegerField()
    cost = models.DecimalField(max_digits=12, decimal_places=6)
    latency_ms = models.PositiveIntegerField(null=True, blank=True)
    success = models.BooleanField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]

    def __str__(self):
        return (
            f"LLMCall #{self.id} "
            f"(job {self.job_id}, attempt {self.attempt_number})"
        )
