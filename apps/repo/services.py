import requests
from django.conf import settings
from django.utils import timezone

from apps.accounts.models import GitHubAccount
from apps.accounts.services.crypto import decrypt_token
from apps.accounts.services.github import TIMEOUT, GitHubError

from .models import Repository

REPOS_URL = "https://api.github.com/user/repos"
WEBHOOK_EVENTS = ["issue_comment", "pull_request"]


def sync_repositories(user):
    account = getattr(user, "github_account", None)
    if account is None:
        raise GitHubError("GitHub account not connected.")
    token = decrypt_token(account.access_token)
    data = fetch_for_repos(token)
    payload_url = ""
    if settings.WEBHOOK_BASE_URL:
        payload_url = settings.WEBHOOK_BASE_URL + "/api/webhooks/github/"
    for item in data:
        repository, _ = Repository.objects.update_or_create(
            owner=user,
            github_id=item["id"],
            defaults={
                "full_name": item["full_name"],
                "default_branch": item["default_branch"],
                "clone_url": item["clone_url"],
                "is_private": item["private"],
                "synced_at": timezone.now(),
            },
        )
        if payload_url:
            try:
                hook_id = find_webhook(user, repository, payload_url)
                if hook_id is None:
                    create_repo_webhook(user, repository, payload_url)
            except GitHubError:
                pass
    return len(data)


def fetch_for_repos(access_token):
    headers = {
        "Authorization": f"Bearer {access_token}",
        "Accept": "application/vnd.github+json",
    }
    repos = []
    page = 1
    while True:
        try:
            response = requests.get(
                REPOS_URL,
                headers=headers,
                params={"per_page": 100, "page": page},
                timeout=TIMEOUT,
            )
        except requests.RequestException as exc:
            raise GitHubError("Could not reach GitHub.") from exc
        if response.status_code == 401:
            raise GitHubError("GitHub Token is invalid or revoke.")
        if response.status_code == 403:
            raise GitHubError("GitHub rate limit reached")
        if not response.ok:
            raise GitHubError("GitHub request failed.")
        data = response.json()
        if not data:
            break
        repos.extend(data)
        page += 1
    return repos


def fetch_issue(user, repository, issue_number):
    account = GitHubAccount.objects.filter(user=user).first()
    if account is None:
        raise GitHubError("GitHub account not connected.")
    token = decrypt_token(account.access_token)
    url = (
        f"https://api.github.com/repos/{repository.full_name}"
        f"/issues/{issue_number}"
    )
    headers = {
        "Authorization": f"Bearer {token}",
        "Accept": "application/vnd.github+json",
    }
    try:
        response = requests.get(url, headers=headers, timeout=TIMEOUT)
    except requests.RequestException as exc:
        raise GitHubError("Could not reach the GitHub.") from exc
    if response.status_code == 401:
        raise GitHubError("GitHub Token is invalid or revoke.")
    if response.status_code == 403:
        raise GitHubError("GitHub rate limit reached.")
    if response.status_code == 404:
        raise GitHubError("Issue not found.")
    if not response.ok:
        raise GitHubError("GitHub request failed.")
    data = response.json()
    return {
        "title": data.get("title", ""),
        "body": data.get("body") or "",
    }


def create_repo_webhook(user, repository, payload_url):
    account = GitHubAccount.objects.filter(user=user).first()
    if account is None:
        raise GitHubError("GitHub account not connedted.")
    token = decrypt_token(account.access_token)
    url = f"https://api.github.com/repos/{repository.full_name}/hooks"
    headers = {
        "Authorization": f"Bearer {token}",
        "Accept": "application/vnd.github+json",
    }
    payload = {
        "name": "web",
        "active": True,
        "events": WEBHOOK_EVENTS,
        "config": {
            "url": payload_url,
            "content_type": "json",
            "secret": settings.GITHUB_WEBHOOK_SECRET,
            "insecure_ssl": "0",
        },
    }
    try:
        response = requests.post(
            url, headers=headers, json=payload, timeout=TIMEOUT
        )
    except requests.RequestException as exc:
        raise GitHubError("Could not reach GitHub.") from exc
    if response.status_code == 401:
        raise GitHubError("GitHub Token is invalid or revoke.")
    if response.status_code == 403:
        raise GitHubError("GitHub rate limit reached")
    if response.status_code == 404:
        raise GitHubError(
            "Repository not found or token lacks admin:repo_hook."
        )
    if response.status_code == 422:
        raise GitHubError("Webhook could not be created.")
    if not response.ok:
        raise GitHubError("GitHub request failed.")
    return response.json()["id"]


def find_webhook(user, repository, payload_url):
    account = GitHubAccount.objects.filter(user=user).first()
    if account is None:
        raise GitHubError("GitHub account not connected.")
    token = decrypt_token(account.access_token)
    url = f"https://api.github.com/repos/{repository.full_name}/hooks"
    headers = {
        "Authorization": f"Bearer {token}",
        "Accept": "application/vnd.github+json",
    }
    try:
        response = requests.get(url, headers=headers, timeout=TIMEOUT)
    except requests.RequestException as exc:
        raise GitHubError("Could not reach GitHub.") from exc
    if response.status_code == 401:
        raise GitHubError("GitHub Token is invalid or revoke.")
    if response.status_code == 403:
        raise GitHubError("GitHub rate limit reached")
    if response.status_code == 404:
        raise GitHubError(
            "Repository not found or token lacks admin:repo_hook."
        )
    if not response.ok:
        raise GitHubError("GitHub request failed.")
    for hook in response.json():
        if hook.get("config", {}).get("url") == payload_url:
            existing_events = set(hook.get("events") or [])
            if not set(WEBHOOK_EVENTS).issubset(existing_events):
                try:
                    requests.patch(
                        f"{url}/{hook['id']}",
                        headers=headers,
                        json={"events": WEBHOOK_EVENTS},
                        timeout=TIMEOUT,
                    )
                except requests.RequestException:
                    pass
            return hook["id"]
    return None


def fetch_repo_issues(access_token, full_name):
    """Fetch open non-PR issues for a repository from GitHub."""
    url = f"https://api.github.com/repos/{full_name}/issues"
    headers = {
        "Authorization": f"Bearer {access_token}",
        "Accept": "application/vnd.github+json",
    }
    try:
        response = requests.get(
            url,
            headers=headers,
            params={"state": "open", "per_page": 50},
            timeout=TIMEOUT,
        )
    except requests.RequestException as exc:
        raise GitHubError("Could not reach GitHub.") from exc
    if response.status_code == 401:
        raise GitHubError("GitHub Token is invalid or revoke.")
    if response.status_code == 403:
        raise GitHubError("GitHub rate limit reached.")
    if response.status_code == 404:
        raise GitHubError("Repository not found.")
    if not response.ok:
        raise GitHubError("GitHub request failed.")
    issues = []
    for item in response.json():
        if "pull_request" in item:
            continue
        issues.append(
            {
                "id": item["number"],
                "number": item["number"],
                "title": item.get("title", ""),
                "body": item.get("body") or "",
                "state": item.get("state", "open"),
                "author": (item.get("user") or {}).get("login", ""),
                "labels": [
                    label.get("name", "")
                    for label in item.get("labels", [])
                    if isinstance(label, dict)
                ],
                "created_at": item.get("created_at", ""),
                "html_url": item.get("html_url", ""),
            }
        )
    return issues
