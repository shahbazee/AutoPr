from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from .views import (
    GitHubCallbackView,
    GitHubDisconnectView,
    GitHubLoginView,
    MeView,
)

urlpatterns = [
    path("auth/github/login/", GitHubLoginView.as_view(), name="github-login"),
    path(
        "auth/github/callback/",
        GitHubCallbackView.as_view(),
        name="github-callback",
    ),
    path(
        "auth/github/disconnect/",
        GitHubDisconnectView.as_view(),
        name="github-disconnect",
    ),
    path("me/", MeView.as_view(), name="me"),
    path("auth/refresh/", TokenRefreshView.as_view(), name="token-refresh"),
]
