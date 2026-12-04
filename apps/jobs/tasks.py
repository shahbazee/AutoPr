import json
import logging
import os
import re
import shutil
import stat
import time
from decimal import Decimal
from pathlib import Path

from celery import shared_task
from django.conf import settings
from django.core.exceptions import ObjectDoesNotExist
from django.db import transaction
from django.db.models import F
from django.db.models.functions import Greatest
from django.utils import timezone

from apps.billing.models import CreditBalance, UsageRecord
from apps.pull_request.models import PRComment
from apps.pull_request.services import (
    create_pull_request,
    format_pr_update_comment,
    post_pr_comment,
)

from .errors import (
    format_job_failure,
    format_test_failure_summary,
)
from .groq_client import (
    GroqResponseError,
    generate_tests,
    request_code_edits,
)
from .models import Job, JobEvent, LLMCall
from .patch import apply_edits, reset_repo
from .profiles import detect_profile, temp_test_relpath
from .retrieval import find_relevant_files, get_repo_tree
from .sandbox import (
    cleanup_environment,
    deps_volume_name,
    run_tests,
    setup_environment,
    stop_job_containers,
)
from .services import checkout_branch, clone_repo, get_head_sha, push_changes

logger = logging.getLogger(__name__)
MODEL = "openai/gpt-oss-120b"
INPUT_PRICE = Decimal("0.15")
OUTPUT_PRICE = Decimal("0.60")
FAIL_LINE_RE = re.compile(
    r"^\s*(?:FAILED|ERROR:?|FAIL:?|not ok \d+|✖|×)\s+(.+)$",
    re.MULTILINE,
)


def _summarize_failure(output: str, max_chars: int = 1200) -> str:
    """Extract concise failure lines from test or setup output."""
    return format_test_failure_summary(output, max_chars=max_chars)


def _only_generated_tests_failed(output: str, test_token: str) -> bool:
    """Return True when failure lines exist and belong only to temp tests."""
    matches = FAIL_LINE_RE.findall(output or "")
    return bool(matches) and all(test_token in line for line in matches)


def _record_retry_failure(job, attempt, kind, detail, last_test_failure):
    """Build retry feedback cleanly and emit concise warning event."""
    feedback = detail
    if last_test_failure:
        feedback = (
            f"{detail}\n\n" f"Earlier test failure:\n{last_test_failure}"
        )
    short_detail = " ".join((detail or "").split())[:220]
    _set_status(
        job,
        Job.Status.RETRYING,
        f"Attempt {attempt} failed ({kind}): {short_detail}",
        level=JobEvent.Level.WARNING,
    )
    return feedback


def _record_billing_usage(job):
    total_cost = _total_cost(job)
    if total_cost <= 0:
        return
    with transaction.atomic():
        if UsageRecord.objects.filter(job=job).exists():
            return
        UsageRecord.objects.create(
            user=job.user,
            job=job,
            llm_cost=total_cost,
            amount_charged=total_cost,
        )
        CreditBalance.objects.filter(user=job.user).update(
            balance=Greatest(F("balance") - total_cost, Decimal("0"))
        )


def _set_status(job, status, message, level=JobEvent.Level.INFO):
    if status != Job.Status.CANCELLED and _is_cancelled(job):
        return False
    job.status = status
    job.save(update_fields=["status"])
    JobEvent.objects.create(
        job=job,
        level=level,
        step=status,
        message=message,
    )
    return True


def _call_cost(input_tokens, output_tokens):
    total = (
        Decimal(input_tokens) * INPUT_PRICE
        + Decimal(output_tokens) * OUTPUT_PRICE
    )
    return total / Decimal(1_000_000)


def _total_cost(job):
    total = Decimal("0")
    for call in job.llm_calls.all():
        total += Decimal(str(call.cost))
    return total


def _record_llm_call(
    job, attempt, model, input_tokens, output_tokens, latency_ms, success
):
    LLMCall.objects.create(
        job=job,
        attempt_number=attempt,
        model=model,
        input_tokens=input_tokens,
        output_tokens=output_tokens,
        cost=_call_cost(input_tokens, output_tokens),
        latency_ms=latency_ms,
        success=success,
    )


def _is_cancelled(job):
    job.refresh_from_db(fields=["status"])
    return job.status == Job.Status.CANCELLED


def _finish_cancelled(job):
    _record_billing_usage(job)
    job.finished_at = timezone.now()
    job.save(update_fields=["finished_at"])
    JobEvent.objects.create(
        job=job,
        level=JobEvent.Level.WARNING,
        step=Job.Status.CANCELLED,
        message="Job cancelled",
    )


def _notify_followup_failure(job, message):
    if job.parent_job is None:
        return
    job.triggering_comments.filter(status=PRComment.Status.PROCESSING).update(
        status=PRComment.Status.IGNORED
    )
    try:
        pr = job.parent_job.pull_request
    except ObjectDoesNotExist:
        return
    summary = (message or "").strip()[:600]
    post_pr_comment(
        pr,
        f"AutoPR could not complete update job #{job.id}:\n\n"
        f"```\n{summary}\n```",
    )


def _finish_failed(job, message):
    logger.warning("Job #%s failed: %s", job.id, message)
    event_msg, summary_msg = format_job_failure(
        message, attempts=job.attempt_count
    )
    _record_billing_usage(job)
    job.status = Job.Status.FAILED
    job.error_message = summary_msg
    job.finished_at = timezone.now()
    job.save(update_fields=["status", "error_message", "finished_at"])
    JobEvent.objects.create(
        job=job,
        level=JobEvent.Level.ERROR,
        step=Job.Status.FAILED,
        message=event_msg,
    )
    _notify_followup_failure(job, summary_msg)


def _remove_readonly(func, path, _exc):
    try:
        os.chmod(path, stat.S_IWRITE)
        func(path)
    except OSError:
        pass


def _prune_old_workspaces(workspaces_dir: Path, keep_latest: int = 15):
    if not workspaces_dir.is_dir():
        return
    dirs = [
        d
        for d in workspaces_dir.iterdir()
        if d.is_dir() and d.name.startswith("job_")
    ]
    if len(dirs) <= keep_latest:
        return
    active_ids = set(
        Job.objects.filter(
            status__in=(
                Job.Status.QUEUED,
                Job.Status.CLONING,
                Job.Status.ANALYZING,
                Job.Status.CODING,
                Job.Status.TESTING,
                Job.Status.RETRYING,
                Job.Status.PUSHING,
            )
        ).values_list("id", flat=True)
    )
    dirs.sort(key=lambda p: p.stat().st_mtime, reverse=True)
    for old_dir in dirs[keep_latest:]:
        try:
            jid = int(old_dir.name.split("_", 1)[1])
        except (IndexError, ValueError):
            continue
        if jid not in active_ids:
            shutil.rmtree(old_dir, onexc=_remove_readonly)


@shared_task
def process_job(job_id):
    job = Job.objects.get(id=job_id)
    workspaces_dir = settings.BASE_DIR / "workspaces"
    repo_path = workspaces_dir / f"job_{job.id}"
    volume_name = None
    try:
        if _is_cancelled(job):
            _finish_cancelled(job)
            return job_id
        job.started_at = timezone.now()
        job.save(update_fields=["started_at"])

        _set_status(job, Job.Status.CLONING, "Cloning repository")
        clone_repo(job)
        if job.parent_job is not None:
            checkout_branch(job, job.parent_job.branch_name)

        _set_status(job, Job.Status.ANALYZING, "Analyzing codebase")
        profile = detect_profile(repo_path)
        job.runtime_profile = profile.name
        job.save(update_fields=["runtime_profile"])
        work_root = (
            repo_path
            if profile.subdir == "."
            else (repo_path / profile.subdir)
        )
        subdir_note = f" in {profile.subdir}/" if profile.subdir != "." else ""
        JobEvent.objects.create(
            job=job,
            level=JobEvent.Level.INFO,
            step=Job.Status.ANALYZING,
            message=(
                f"Detected stack: {profile.name} "
                f"({profile.runtime}){subdir_note}"
            ),
        )
        if profile.install_cmd:
            volume_name = deps_volume_name(job.id)
            setup_result = setup_environment(
                repo_path, profile, volume_name, job_id=job.id
            )
            if not setup_result["installed"]:
                _finish_failed(
                    job,
                    f"Dependency install failed:\n{setup_result['output']}",
                )
                return job_id
            JobEvent.objects.create(
                job=job,
                level=JobEvent.Level.INFO,
                step=Job.Status.ANALYZING,
                message=f"Dependencies installed for {profile.name}",
            )

        for stale in repo_path.rglob(f"test_autopr_job_{job.id}.*"):
            if stale.is_file() and ".git" not in stale.parts:
                stale.unlink()

        files = find_relevant_files(repo_path, job.task_text)
        repo_tree = get_repo_tree(repo_path)
        truncated_paths = {f["path"] for f in files if f.get("truncated")}

        error_feedback = None
        last_test_failure = None
        last_edits_summary = None
        last_diff_summary = None
        generated_test_path = None
        generated_test_code = None
        test_regen_note = None

        for attempt in range(1, job.max_attempts + 1):
            if _is_cancelled(job):
                _finish_cancelled(job)
                return job_id
            if _total_cost(job) >= job.max_cost:
                _finish_failed(job, "Cost cap reached.")
                return job_id
            if attempt > 1:
                reset_repo(repo_path)

            job.attempt_count = attempt
            job.save(update_fields=["attempt_count"])
            _set_status(
                job,
                Job.Status.CODING,
                f"Writing code (attempt {attempt})",
            )

            task_text = job.task_text
            if error_feedback:
                retry_parts = [
                    task_text,
                    (
                        "IMPORTANT RETRY NOTICE: The repository was reset to "
                        "its clean initial state before this retry. None of "
                        "the newly created files from earlier attempts exist "
                        "on disk. Emit a COMPLETE 'edits' list from scratch "
                        "(use 'create' for all new files, and 'replace'/"
                        "'write' only for existing repository files)."
                    ),
                    f"Previous attempt failed:\n{error_feedback}",
                ]
                if last_diff_summary:
                    retry_parts.append(
                        "Previous attempt diff (reverted before this retry):\n"
                        f"{last_diff_summary}"
                    )
                elif last_edits_summary:
                    retry_parts.append(
                        f"Previous attempted edits:\n{last_edits_summary}"
                    )
                task_text = "\n\n".join(retry_parts)

            started = time.monotonic()
            try:
                result = request_code_edits(
                    task_text,
                    files,
                    repo_tree=repo_tree,
                    model=MODEL,
                    profile=profile,
                )
                latency = int((time.monotonic() - started) * 1000)
                _record_llm_call(
                    job,
                    attempt,
                    result["model"],
                    result["input_tokens"],
                    result["output_tokens"],
                    latency,
                    True,
                )
                edits = result["edits"]
                last_edits_summary = json.dumps(
                    [
                        {"path": e.get("path"), "action": e.get("action")}
                        for e in edits
                    ]
                )[:1500]
            except GroqResponseError as exc:
                latency = int((time.monotonic() - started) * 1000)
                _record_llm_call(
                    job,
                    attempt,
                    MODEL,
                    exc.input_tokens,
                    exc.output_tokens,
                    latency,
                    False,
                )
                error_feedback = _record_retry_failure(
                    job, attempt, "LLM response", str(exc), last_test_failure
                )
                continue
            except Exception as exc:
                latency = int((time.monotonic() - started) * 1000)
                _record_llm_call(job, attempt, MODEL, 0, 0, latency, False)
                error_feedback = _record_retry_failure(
                    job, attempt, "LLM error", str(exc), last_test_failure
                )
                continue

            try:
                diff = apply_edits(
                    repo_path, edits, truncated_paths=truncated_paths
                )
                last_diff_summary = diff[:2500]
            except Exception as exc:
                last_diff_summary = None
                error_feedback = _record_retry_failure(
                    job,
                    attempt,
                    "patch error",
                    f"Edit failed:\n{exc}",
                    last_test_failure,
                )
                continue

            if _is_cancelled(job):
                _finish_cancelled(job)
                return job_id

            test_relpath = (
                temp_test_relpath(profile, job.id)
                if profile.generate_tests_supported
                else None
            )
            if test_relpath and generated_test_path is None:
                gen_started = time.monotonic()
                try:
                    gen = generate_tests(
                        job.task_text,
                        files,
                        diff=diff,
                        repo_tree=repo_tree,
                        model=MODEL,
                        profile=profile,
                        test_relpath=test_relpath,
                        regen_note=test_regen_note,
                    )
                    test_regen_note = None
                    gen_latency = int((time.monotonic() - gen_started) * 1000)
                    _record_llm_call(
                        job,
                        attempt,
                        gen["model"],
                        gen["input_tokens"],
                        gen["output_tokens"],
                        gen_latency,
                        True,
                    )
                    generated_test_code = gen["test_code"]
                    generated_test_path = work_root / test_relpath
                    generated_test_path.parent.mkdir(
                        parents=True, exist_ok=True
                    )
                    generated_test_path.write_text(
                        generated_test_code, encoding="utf-8"
                    )
                except GroqResponseError as exc:
                    gen_latency = int((time.monotonic() - gen_started) * 1000)
                    _record_llm_call(
                        job,
                        attempt,
                        MODEL,
                        exc.input_tokens,
                        exc.output_tokens,
                        gen_latency,
                        False,
                    )
                    generated_test_path = None
                    generated_test_code = None
                    JobEvent.objects.create(
                        job=job,
                        level=JobEvent.Level.WARNING,
                        step=Job.Status.TESTING,
                        message=f"Test generation skipped: {str(exc)[:180]}",
                    )
                except Exception as exc:
                    generated_test_path = None
                    generated_test_code = None
                    JobEvent.objects.create(
                        job=job,
                        level=JobEvent.Level.WARNING,
                        step=Job.Status.TESTING,
                        message=f"Test generation skipped: {str(exc)[:180]}",
                    )
            elif (
                generated_test_path is not None
                and generated_test_code is not None
                and not generated_test_path.exists()
            ):
                generated_test_path.parent.mkdir(parents=True, exist_ok=True)
                generated_test_path.write_text(
                    generated_test_code, encoding="utf-8"
                )

            test_target = (
                test_relpath if generated_test_path is not None else None
            )
            _set_status(job, Job.Status.TESTING, "Running tests")
            test_result = run_tests(
                repo_path,
                test_target=test_target,
                profile=profile,
                volume_name=volume_name,
                job_id=job.id,
            )
            if test_result["passed"]:
                if _is_cancelled(job):
                    _finish_cancelled(job)
                    return job_id
                job.diff = diff
                job.save(update_fields=["diff"])
                JobEvent.objects.create(
                    job=job,
                    level=JobEvent.Level.INFO,
                    step=Job.Status.TESTING,
                    message="Tests passed, diff saved",
                )
                _set_status(job, Job.Status.PUSHING, "Pushing changes")
                push_changes(job)
                JobEvent.objects.create(
                    job=job,
                    level=JobEvent.Level.INFO,
                    step=Job.Status.PUSHING,
                    message="Changes pushed",
                )
                if job.parent_job is not None:
                    parent_pr = job.parent_job.pull_request
                    pr_number = parent_pr.github_pr_number
                    commit_sha = get_head_sha(repo_path)
                    for comment in job.triggering_comments.all():
                        comment.status = PRComment.Status.PROCESSED
                        comment.save()
                    post_pr_comment(
                        parent_pr,
                        format_pr_update_comment(job, commit_sha=commit_sha),
                    )
                    _record_billing_usage(job)
                    job.finished_at = timezone.now()
                    job.save(update_fields=["finished_at"])
                    sha_note = f" ({commit_sha})" if commit_sha else ""
                    _set_status(
                        job,
                        Job.Status.PR_OPENED,
                        f"Pull request #{pr_number} updated{sha_note}",
                    )
                    return job_id
                pull_request = create_pull_request(job)
                _record_billing_usage(job)
                job.finished_at = timezone.now()
                job.save(update_fields=["finished_at"])
                _set_status(
                    job,
                    Job.Status.PR_OPENED,
                    f"Pull request #{pull_request.github_pr_number} "
                    "created",
                )
                return job_id

            output = test_result["output"]
            last_test_failure = output
            error_feedback = f"Tests failed:\n{output}"
            test_token = f"test_autopr_job_{job.id}"
            has_test_infra_error = any(
                err in output
                for err in (
                    "SyntaxError",
                    "ImportError",
                    "ModuleNotFoundError",
                    "Cannot find module",
                    "ERR_MODULE_NOT_FOUND",
                    "Cannot use import statement outside a module",
                    "Failed to resolve import",
                    "NameError",
                    "ReferenceError",
                    "AttributeError",
                    "FileNotFoundError",
                    "[Errno 2]",
                    "can't open file",
                    "PydanticUserError",
                    "async def functions are not natively supported",
                )
            )
            broken_generated_test = test_token in output and (
                test_result.get("returncode") == 2
                or has_test_infra_error
                or (
                    attempt >= 2
                    and _only_generated_tests_failed(output, test_token)
                )
            )
            if broken_generated_test:
                test_regen_note = format_test_failure_summary(
                    output, max_chars=500
                )
                generated_test_path = None
                generated_test_code = None
            failure_summary = format_test_failure_summary(
                output,
                prefix=f"Attempt {attempt} failed — Tests failed",
                max_chars=500,
            )
            _set_status(
                job,
                Job.Status.RETRYING,
                failure_summary,
                level=JobEvent.Level.WARNING,
            )

        _finish_failed(job, error_feedback or "All attempts failed.")
        return job_id
    except Exception as exc:
        _finish_failed(job, str(exc))
        return job_id
    finally:
        stop_job_containers(job.id)
        if volume_name:
            cleanup_environment(volume_name)
        _prune_old_workspaces(workspaces_dir)
