import requests

from apps.accounts.services.crypto import CryptoError, decrypt_token
from apps.accounts.services.github import TIMEOUT, GitHubError
from apps.jobs.models import Job, JobEvent

from .models import PullRequest

SYNC_TIMEOUT = 5
AUTOPR_COMMENT_MARKER = "<!-- autopr-bot -->"


def _summarize_diff_files(diff_text):
    files = []
    added = 0
    removed = 0
    for line in (diff_text or "").splitlines():
        if line.startswith("+++ b/"):
            files.append(line[6:])
        elif line.startswith("+") and not line.startswith("+++"):
            added += 1
        elif line.startswith("-") and not line.startswith("---"):
            removed += 1
    return list(dict.fromkeys(files)), added, removed


def _build_pr_body(job):
    files, added, removed = _summarize_diff_files(job.diff)
    parts = [f"AutoPR job #{job.id}"]
    if job.issue_number is not None:
        parts.append(f"Closes #{job.issue_number}")
    if job.runtime_profile:
        parts.append(f"Stack: `{job.runtime_profile}`")
    if files:
        file_list = "\n".join(f"- `{path}`" for path in files[:20])
        parts.append(
            f"### Changes (`+{added}` / `-{removed}` lines)\n{file_list}"
        )
    parts.append(f"### Task\n{job.task_text}")
    return "\n\n".join(parts)


def format_pr_update_comment(job, commit_sha=""):
    files, added, removed = _summarize_diff_files(job.diff)
    sha_note = f" (`{commit_sha}`)" if commit_sha else ""
    parts = [
        f"AutoPR updated branch `{job.branch_name}`{sha_note} "
        f"(job #{job.id})."
    ]
    if files:
        file_list = "\n".join(f"- `{path}`" for path in files[:15])
        parts.append(
            f"**Changes (`+{added}` / `-{removed}` lines):**\n{file_list}"
        )
    return "\n\n".join(parts)


def post_pr_comment(pull_request, body):
    """Post a status/summary comment onto a GitHub pull request."""
    token = _get_user_token(pull_request.repository.owner)
    if not token or not (body or "").strip():
        return False
    tagged_body = body
    if AUTOPR_COMMENT_MARKER not in tagged_body:
        tagged_body = f"{tagged_body}\n\n{AUTOPR_COMMENT_MARKER}"
    url = (
        f"https://api.github.com/repos/"
        f"{pull_request.repository.full_name}"
        f"/issues/{pull_request.github_pr_number}/comments"
    )
    headers = {
        "Authorization": f"Bearer {token}",
        "Accept": "application/vnd.github+json",
    }
    try:
        response = requests.post(
            url, headers=headers, json={"body": tagged_body}, timeout=TIMEOUT
        )
        return response.status_code in (200, 201)
    except requests.RequestException:
        return False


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
        "body": _build_pr_body(job),
    }
    try:
        response = requests.post(
            url, headers=headers, json=payload, timeout=TIMEOUT
        )
    except requests.RequestException as exc:
        raise GitHubError("Could not reach GitHub.") from exc
    if response.status_code == 401:
        raise GitHubError("GitHub token is invalid or has expired.")
    if response.status_code == 403:
        raise GitHubError(
            "GitHub denied PR creation (check repo permissions or "
            "organization OAuth approval)."
        )
    if response.status_code == 404:
        raise GitHubError(
            "Repository or branch not found when opening pull request."
        )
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


def apply_pull_request_state(pull_request, *, state_str=None, merged=False):
    if merged:
        new_state = PullRequest.State.MERGED
    elif (state_str or "").lower() == "closed":
        new_state = PullRequest.State.CLOSED
    else:
        new_state = PullRequest.State.OPEN

    state_changed = pull_request.state != new_state
    if state_changed:
        pull_request.state = new_state
        pull_request.save(update_fields=["state", "updated_at"])

    job = pull_request.job
    if new_state == PullRequest.State.MERGED:
        job_changed = job.status == Job.Status.PR_OPENED
        if job_changed:
            job.status = Job.Status.DONE
            job.save(update_fields=["status"])
        if state_changed or job_changed:
            JobEvent.objects.create(
                job=job,
                level=JobEvent.Level.INFO,
                step=Job.Status.DONE,
                message=(
                    f"Pull request #{pull_request.github_pr_number} merged"
                ),
            )
    elif new_state == PullRequest.State.CLOSED and state_changed:
        JobEvent.objects.create(
            job=job,
            level=JobEvent.Level.INFO,
            step=Job.Status.PR_OPENED,
            message=f"Pull request #{pull_request.github_pr_number} closed",
        )
    elif new_state == PullRequest.State.OPEN and state_changed:
        if job.status == Job.Status.DONE:
            job.status = Job.Status.PR_OPENED
            job.save(update_fields=["status"])
        JobEvent.objects.create(
            job=job,
            level=JobEvent.Level.INFO,
            step=Job.Status.PR_OPENED,
            message=(
                f"Pull request #{pull_request.github_pr_number} reopened"
            ),
        )

    return state_changed


def _fetch_github_pr_state(session, token, full_name, pr_number):
    url = f"https://api.github.com/repos/{full_name}/pulls/{pr_number}"
    headers = {
        "Authorization": f"Bearer {token}",
        "Accept": "application/vnd.github+json",
    }
    try:
        response = session.get(url, headers=headers, timeout=SYNC_TIMEOUT)
    except requests.RequestException:
        return None
    if not response.ok:
        return None
    try:
        data = response.json()
    except ValueError:
        return None
    return data.get("state"), bool(data.get("merged"))


def _get_user_token(user):
    account = getattr(user, "github_account", None)
    if account is None:
        return None
    try:
        return decrypt_token(account.access_token)
    except CryptoError:
        return None


def sync_pull_request(pull_request, session=None, token=None):
    tok = token or _get_user_token(pull_request.repository.owner)
    if not tok:
        return False

    own_session = session is None
    sess = session or requests.Session()
    try:
        fetched = _fetch_github_pr_state(
            sess,
            tok,
            pull_request.repository.full_name,
            pull_request.github_pr_number,
        )
    finally:
        if own_session:
            sess.close()

    if fetched is None:
        return False
    state_str, merged = fetched
    return apply_pull_request_state(
        pull_request, state_str=state_str, merged=merged
    )


def sync_pull_requests_for_user(user, include_non_open=False, limit=20):
    token = _get_user_token(user)
    if not token:
        return 0

    queryset = PullRequest.objects.filter(
        repository__owner=user
    ).select_related("repository", "job")
    if not include_non_open:
        queryset = queryset.filter(state=PullRequest.State.OPEN)

    updated = 0
    with requests.Session() as session:
        for pr in queryset[:limit]:
            if sync_pull_request(pr, session=session, token=token):
                updated += 1
    return updated
