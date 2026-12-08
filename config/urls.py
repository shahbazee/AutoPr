from django.conf import settings
from django.contrib import admin
from django.urls import include, path
from django.views.generic import TemplateView

from apps.jobs.views import AnalyticsView
from apps.pull_request.views import GitHubWebhookView

from .views import HealthView

urlpatterns = [
    path(
        "",
        TemplateView.as_view(template_name="index.html"),
        name="frontend-index",
    ),
    path("admin/", admin.site.urls),
    path("api/", include("apps.accounts.urls")),
    path("api/billing/", include("apps.billing.urls")),
    path("api/repos/", include("apps.repo.urls")),
    path("api/jobs/", include("apps.jobs.urls")),
    path("api/analytics/", AnalyticsView.as_view(), name="analytics"),
    path("api/pull-requests/", include("apps.pull_request.urls")),
    path("api/health/", HealthView.as_view(), name="health"),
    path(
        "api/webhooks/github/",
        GitHubWebhookView.as_view(),
        name="github-webhook",
    ),
    path("api/assistant/", include("apps.ai_assistant.urls")),
]

if settings.RAG_ENABLED:
    urlpatterns += [path("assistant/", include("apps.ai_assistant.urls"))]