from django.db import models


class PullRequest(models.Model):
    class State(models.TextChoices):
        OPEN = "open", "Open"
        CLOSED = "closed", "Closed"
        MERGED = "merged", "Merged"

    job = models.OneToOneField(
        "jobs.Job",
        on_delete=models.CASCADE,
        related_name="pull_request",
    )
    repository = models.ForeignKey(
        "repo.Repository",
        on_delete=models.CASCADE,
        related_name="pull_requests",
    )
    github_pr_number = models.IntegerField()
    url = models.URLField(max_length=500)
    title = models.CharField(max_length=255)
    body = models.TextField()
    head_branch = models.CharField(max_length=255)
    base_branch = models.CharField(max_length=255)
    state = models.CharField(
        max_length=20,
        choices=State.choices,
        default=State.OPEN,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"PR #{self.github_pr_number} ({self.state})"


class PRComment(models.Model):
    class Status(models.TextChoices):
        NEW = "new", "New"
        PROCESSING = "processing", "Processing"
        PROCESSED = "processed", "Processed"
        IGNORED = "ignored", "Ignored"

    pull_request = models.ForeignKey(
        PullRequest,
        on_delete=models.CASCADE,
        related_name="comments",
    )
    followup_job = models.ForeignKey(
        "jobs.Job",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="triggering_comments",
    )
    github_comment_id = models.BigIntegerField(unique=True)
    author = models.CharField(max_length=100)
    body = models.TextField()
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.NEW,
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]

    def __str__(self):
        return f"Comment by {self.author} ({self.status})"
