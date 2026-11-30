from django.conf import settings
from django.db import models


class Repository(models.Model):
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="repositories",
    )
    github_id = models.BigIntegerField()
    full_name = models.CharField(max_length=255)
    default_branch = models.CharField(max_length=100)
    clone_url = models.URLField(max_length=500)
    is_private = models.BooleanField()
    is_active = models.BooleanField(default=True)
    synced_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["full_name"]
        constraints = [
            models.UniqueConstraint(
                fields=["owner", "github_id"],
                name="unique_repo_per_owner",
            ),
        ]

    def __str__(self):
        return self.full_name
