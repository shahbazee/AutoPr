import requests

from apps.accounts.services.crypto import decrypt_token
from apps.accounts.services.github import TIMEOUT, GitHubError

from .models import PullRequest


def create_pull_request(job):
    repo = job.repository
    account = getattr(job.user, "github_account", None)
    if account is None:
        raise GitHubError("GitHub account not connected.")
    token = decrypt_token(account.access_token)
    url = f"https://api.github.com/repos/{repo.full_name}/pulls"
    headers = {
        "Authorization": f"Bearer {token}",
        "Accept": "application/vnd.github+json",
    }
    first_line = next(
        (line.strip() for line in job.task_text.splitlines() if line.strip()),
        f"AutoPR job #{job.id}",
    )
    title = first_line[:255]
    payload = {
        "title": title,
        "head": job.branch_name,
        "base": repo.default_branch,
        "body": f"AutoPR job #{job.id}\n\n{job.task_text}",
    }
    try:
        response = requests.post(
            url, headers=headers, json=payload, timeout=TIMEOUT
        )
    except requests.RequestException as exc:
        raise GitHubError("Could not reach GitHub.") from exc
    if response.status_code == 401:
        raise GitHubError("GitHub token is invalid or has expired.")
    if response.status_code != 201:
        try:
            err_body = response.json()
            detail = err_body.get("message", "")
            errors = err_body.get("errors")
            if errors:
                detail = f"{detail} ({errors})"
        except ValueError:
            detail = ""
        raise GitHubError(
            "GitHub could not create the pull request "
            f"({response.status_code}): {detail}"
        )
    data = response.json()
    pull_request = PullRequest.objects.create(
        job=job,
        repository=repo,
        github_pr_number=data["number"],
        url=data["html_url"],
        title=title,
        body=payload["body"],
        head_branch=job.branch_name,
        base_branch=repo.default_branch,
    )
    return pull_request
