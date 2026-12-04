import shutil
import subprocess

from django.conf import settings
from django.utils.text import slugify

from apps.accounts.services.crypto import decrypt_token


def _get_token(job):
    account = getattr(job.user, "github_account", None)
    if account is None:
        raise RuntimeError("GitHub account not connected.")
    return decrypt_token(account.access_token)


def _run_git(command, cwd=None, token=None):
    result = subprocess.run(
        command,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        cwd=str(cwd) if cwd else None,
        timeout=120,
    )
    if result.returncode != 0:
        err = result.stderr or ""
        if token:
            err = err.replace(token, "***")
        raise RuntimeError(err)
    return result


def clone_repo(job):
    repo = job.repository
    path = settings.BASE_DIR / "workspaces" / f"job_{job.id}"
    if (path / ".git").is_dir():
        return path
    if path.exists():
        shutil.rmtree(path, ignore_errors=True)
    url = repo.clone_url
    token = None
    if repo.is_private:
        token = _get_token(job)
        url = url.replace("https://", f"https://{token}@")
    _run_git(["git", "clone", url, str(path)], token=token)
    head_check = subprocess.run(
        ["git", "rev-parse", "--verify", "HEAD"],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        cwd=str(path),
        timeout=30,
    )
    if head_check.returncode != 0:
        raise RuntimeError(
            "Repository has no commits yet. "
            "Push at least one initial commit before running AutoPR."
        )
    return path


def checkout_branch(job, branch):
    path = settings.BASE_DIR / "workspaces" / f"job_{job.id}"
    repo = job.repository
    token = None
    url = repo.clone_url
    if repo.is_private:
        token = _get_token(job)
        url = url.replace("https://", f"https://{token}@")
    fetch_res = subprocess.run(
        ["git", "fetch", url, branch],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        cwd=str(path),
        timeout=120,
    )
    if fetch_res.returncode == 0:
        _run_git(
            ["git", "checkout", "-B", branch, "FETCH_HEAD"],
            cwd=path,
            token=token,
        )
    else:
        _run_git(["git", "checkout", branch], cwd=path)


def get_head_sha(repo_path):
    res = subprocess.run(
        ["git", "rev-parse", "--short", "HEAD"],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        cwd=str(repo_path),
        timeout=30,
    )
    return (res.stdout or "").strip() if res.returncode == 0 else ""


def _cleanup_temp_artifacts(repo_path, job_id):
    for cache_name in ("__pycache__", ".pytest_cache", ".vitest"):
        for cache_dir in repo_path.rglob(cache_name):
            if cache_dir.is_dir() and ".git" not in cache_dir.parts:
                shutil.rmtree(cache_dir, ignore_errors=True)
    for egg_dir in repo_path.rglob("*.egg-info"):
        if egg_dir.is_dir() and ".git" not in egg_dir.parts:
            shutil.rmtree(egg_dir, ignore_errors=True)
    for env_dir_name in ("node_modules", ".venv"):
        for env_dir in repo_path.rglob(env_dir_name):
            if (
                env_dir.is_dir()
                and ".git" not in env_dir.parts
                and not any(env_dir.iterdir())
            ):
                env_dir.rmdir()
    for temp_test in repo_path.rglob(f"test_autopr_job_{job_id}.*"):
        if temp_test.is_file() and ".git" not in temp_test.parts:
            temp_test.unlink()
    for tests_dir in repo_path.rglob("tests"):
        if (
            tests_dir.is_dir()
            and ".git" not in tests_dir.parts
            and not any(tests_dir.iterdir())
        ):
            tests_dir.rmdir()


def push_changes(job):
    repo = job.repository
    path = settings.BASE_DIR / "workspaces" / f"job_{job.id}"
    if job.parent_job is not None:
        branch = job.parent_job.branch_name
    else:
        slug = slugify(job.task_text)[:50].strip("-") or "task"
        branch = f"autopr/job-{job.id}-{slug}"
    job.branch_name = branch
    job.save(update_fields=["branch_name"])
    _cleanup_temp_artifacts(path, job.id)
    status_res = _run_git(["git", "status", "--porcelain"], cwd=path)
    if not (status_res.stdout or "").strip():
        raise RuntimeError("No code changes were produced to commit.")
    token = _get_token(job)
    url = repo.clone_url.replace("https://", f"https://{token}@")
    commit_msg = job.task_text.strip() or f"AutoPR job #{job.id}"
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
            commit_msg,
        ],
        ["git", "push", url, branch],
    ]
    for command in commands[:-1]:
        _run_git(command, cwd=path, token=token)
    try:
        _run_git(commands[-1], cwd=path, token=token)
    except RuntimeError:
        if job.parent_job is None:
            raise
        _run_git(
            ["git", "pull", "--rebase", url, branch], cwd=path, token=token
        )
        _run_git(commands[-1], cwd=path, token=token)
    return branch
