from urllib.parse import urlencode

import requests
from django.conf import settings

AUTHORIZE_URL = "https://github.com/login/oauth/authorize"
TOKEN_URL = "https://github.com/login/oauth/access_token"
USER_URL = "https://api.github.com/user"
SCOPE = "read:user user:email repo admin:repo_hook"
TIMEOUT = 10


class GitHubError(Exception):
    pass


def build_login_url(state):
    params = {
        "client_id": settings.GITHUB_CLIENT_ID,
        "redirect_uri": settings.GITHUB_REDIRECT_URI,
        "scope": SCOPE,
        "state": state,
    }
    return f"{AUTHORIZE_URL}?{urlencode(params)}"


def exchange_code_for_token(code):
    payload = {
        "client_id": settings.GITHUB_CLIENT_ID,
        "client_secret": settings.GITHUB_CLIENT_SECRET,
        "code": code,
        "redirect_uri": settings.GITHUB_REDIRECT_URI,
    }
    headers = {"Accept": "application/json"}

    try:
        response = requests.post(
            TOKEN_URL, data=payload, headers=headers, timeout=TIMEOUT
        )
    except requests.RequestException as exc:
        raise GitHubError("Could not reach GitHub") from exc

    if response.status_code != 200:
        raise GitHubError(
            f"GitHub returned status {response.status_code} "
            "while exchanging the code"
        )

    try:
        data = response.json()
    except ValueError as exc:
        raise GitHubError("GitHub returned an invalid response") from exc

    if "error" in data:
        description = data.get("error_description", data["error"])
        raise GitHubError(f"GitHub rejected the code: {description}")

    token = data.get("access_token")
    if not token:
        raise GitHubError("GitHub did not return the access token")

    return token


def fetch_github_user(access_token):
    headers = {
        "Authorization": f"Bearer {access_token}",
        "Accept": "application/vnd.github+json",
    }
    try:
        response = requests.get(USER_URL, headers=headers, timeout=TIMEOUT)
    except requests.RequestException as exc:
        raise GitHubError("Could not reach GitHub") from exc

    if response.status_code == 401:
        raise GitHubError("GitHub token is invalid or has expired")
    if response.status_code != 200:
        raise GitHubError(
            f"GitHub returned status {response.status_code}"
            "while fetching the user"
        )
    try:
        data = response.json()
    except ValueError as exc:
        raise GitHubError("GitHub returned an invalid response") from exc

    if "id" not in data or "login" not in data:
        raise GitHubError("GitHub response is missing the user information")

    return {
        "github_user_id": data["id"],
        "login": data["login"],
        "email": data.get("email"),
    }
