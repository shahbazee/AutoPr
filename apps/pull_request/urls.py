from django.urls import path

from .views import (
    PRCommentListView,
    PullRequestDetailView,
    PullRequestListView,
    PullRequestSyncView,
)

urlpatterns = [
    path("", PullRequestListView.as_view(), name="pr-list"),
    path("sync/", PullRequestSyncView.as_view(), name="pr-sync"),
    path(
        "<int:pr_id>/",
        PullRequestDetailView.as_view(),
        name="pr-detail",
    ),
    path(
        "<int:pr_id>/comments/",
        PRCommentListView.as_view(),
        name="pr-comments",
    ),
]
