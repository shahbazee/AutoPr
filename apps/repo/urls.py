from django.urls import path

from .views import (
    RepoDetailView,
    RepoIssuesView,
    RepoListView,
    RepoSyncView,
)

urlpatterns = [
    path("sync/", RepoSyncView.as_view(), name="repo-sync"),
    path("", RepoListView.as_view(), name="repo-list"),
    path("<int:repo_id>/", RepoDetailView.as_view(), name="repo-detail"),
    path(
        "<int:repo_id>/issues/",
        RepoIssuesView.as_view(),
        name="repo-issues",
    ),
]
