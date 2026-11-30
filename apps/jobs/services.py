import subprocess

from django.conf import settings
from django.utils.text import slugify

from apps.accounts.services.crypto import decrypt_token


def clone_repo(job):
    repo = job.repository
    path = settings.BASE_DIR / "workspaces" / f"job_{job.id}"
    if path.exists():
        return path
    result = subprocess.run(
        ["git", "clone", repo.clone_url, str(path)],
        capture_output=True,
        text=True,
        timeout=120,
    )
    if result.returncode != 0:
        raise RuntimeError(result.stderr)
    return path


def checkout_branch(job, branch):
    path = settings.BASE_DIR / "workspaces" / f"job_{job.id}"
    result = subprocess.run(
        ["git", "checkout", branch],
        capture_output=True,
        text=True,
        cwd=str(path),
        timeout=120,
    )
    if result.returncode != 0:
        raise RuntimeError(result.stderr)


def push_changes(job):
    repo = job.repository
    path = settings.BASE_DIR / "workspaces" / f"job_{job.id}"
    if job.parent_job is not None:
        branch = job.parent_job.branch_name
    else:
        slug = slugify(job.task_text)[:50]
        branch = f"autopr/job-{job.id}-{slug}"
    job.branch_name = branch
    job.save(update_fields=["branch_name"])
    account = getattr(job.user, "github_account", None)
    if account is None:
        raise RuntimeError("GitHub account not connected.")
    token = decrypt_token(account.access_token)
    url = repo.clone_url.replace("https://", f"https://{token}@")
    commands = [
        ["git", "checkout", "-B", branch],
        ["git", "add", "-A"],
        [
            "git",
            "-c",
            "user.name=AutoPR",
            "-c",
            "user.email=autopr@autopr.local",
            "commit",
            "-m",
            job.task_text,
        ],
        ["git", "push", url, branch],
    ]
    for command in commands:
        result = subprocess.run(
            command,
            capture_output=True,
            text=True,
            cwd=str(path),
            timeout=120,
        )
        if result.returncode != 0:
            raise RuntimeError(result.stderr)
    return branch
