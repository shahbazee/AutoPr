from django.urls import path

from .views import (
    JobCancelView,
    JobCostView,
    JobDetailView,
    JobDiffView,
    JobEventView,
    JobListCreateView,
    JobStreamView,
)

urlpatterns = [
    path("", JobListCreateView.as_view(), name="job-list"),
    path("<int:job_id>/", JobDetailView.as_view(), name="job-detail"),
    path("<int:job_id>/events/", JobEventView.as_view(), name="job-event"),
    path(
        "<int:job_id>/diff/",
        JobDiffView.as_view(),
        name="job-diff",
    ),
    path(
        "<int:job_id>/cost/",
        JobCostView.as_view(),
        name="job-cost",
    ),
    path(
        "<int:job_id>/cancel/",
        JobCancelView.as_view(),
        name="job-cancel",
    ),
    path(
        "<int:job_id>/stream/",
        JobStreamView.as_view(),
        name="job-stream",
    ),
]
