import time
from decimal import Decimal
from pathlib import Path

from celery import shared_task

from apps.pull_request.models import PRComment
from apps.pull_request.services import create_pull_request

from .groq_client import ask_groq, generate_tests
from .models import Job, JobEvent, LLMCall
from .patch import apply_patch, reset_repo
from .retrieval import find_relevant_files
from .sandbox import run_tests
from .services import checkout_branch, clone_repo, push_changes

MODEL = "openai/gpt-oss-120b"
INPUT_PRICE = Decimal("0.15")
OUTPUT_PRICE = Decimal("0.60")


def _set_status(job, status, message):
    job.status = status
    job.save(update_fields=["status"])
    JobEvent.objects.create(
        job=job,
        level=JobEvent.Level.INFO,
        step=status,
        message=message,
    )


def _call_cost(result):
    total = (
        Decimal(result["input_tokens"]) * INPUT_PRICE
        + Decimal(result["output_tokens"]) * OUTPUT_PRICE
    )
    return total / Decimal(1_000_000)


def _total_cost(job):
    total = Decimal("0")
    for call in job.llm_calls.all():
        total += Decimal(str(call.cost))
    return total


@shared_task
def process_job(job_id):
    job = Job.objects.get(id=job_id)
    repo_path = Path("workspaces") / f"job_{job.id}"
    try:
        _set_status(job, Job.Status.CLONING, "Cloning repository")
        clone_repo(job)
        if job.parent_job is not None:
            checkout_branch(job, job.parent_job.branch_name)

        _set_status(job, Job.Status.ANALYZING, "Analyzing codebase")
        test_dir = repo_path / "tests"
        if test_dir.is_dir():
            for old_test in test_dir.glob("test_autopr_job_*.py"):
                old_test.unlink()
        files = find_relevant_files(repo_path, job.task_text)

        error_feedback = None
        generated_test_path = None
        generated_test_code = None
        for attempt in range(1, job.max_attempts + 1):
            if _total_cost(job) >= job.max_cost:
                job.status = Job.Status.FAILED
                job.error_message = "Cost cap reached."
                job.save(update_fields=["status", "error_message"])
                return job_id
            job.attempt_count = attempt
            job.save(update_fields=["attempt_count"])
            _set_status(
                job,
                Job.Status.CODING,
                f"Writing code (attempt {attempt})",
            )
            task_text = job.task_text
            if error_feedback:
                task_text = (
                    f"{task_text}\n\nPrevious attempt failed:\n"
                    f"{error_feedback}"
                )
            started = time.monotonic()
            try:
                result = ask_groq(task_text, files, model=MODEL)
                latency = int((time.monotonic() - started) * 1000)
                LLMCall.objects.create(
                    job=job,
                    attempt_number=attempt,
                    model=result["model"],
                    input_tokens=result["input_tokens"],
                    output_tokens=result["output_tokens"],
                    cost=_call_cost(result),
                    latency_ms=latency,
                    success=True,
                )
                diff = result["diff"]
            except Exception as exc:
                latency = int((time.monotonic() - started) * 1000)
                LLMCall.objects.create(
                    job=job,
                    attempt_number=attempt,
                    model=MODEL,
                    input_tokens=0,
                    output_tokens=0,
                    cost=Decimal("0"),
                    latency_ms=latency,
                    success=False,
                )
                error_feedback = str(exc)
                _set_status(
                    job,
                    Job.Status.RETRYING,
                    f"Attempt {attempt} failed",
                )
                continue
            if attempt > 1:
                reset_repo(repo_path)
                test_dir = repo_path / "tests"
                own_test = f"test_autopr_job_{job.id}.py"
                if test_dir.is_dir():
                    for old_test in test_dir.glob("test_autopr_job_*.py"):
                        if old_test.name != own_test:
                            old_test.unlink()
            try:
                apply_patch(repo_path, diff)
            except Exception as exc:
                error_feedback = f"Patch failed:\n{exc}"
                _set_status(
                    job,
                    Job.Status.RETRYING,
                    f"Attempt {attempt} failed",
                )
                continue
            if generated_test_path is None:
                try:
                    gen_started = time.monotonic()
                    gen = generate_tests(job.task_text, files, model=MODEL)
                    gen_latency = int((time.monotonic() - gen_started) * 1000)
                    LLMCall.objects.create(
                        job=job,
                        attempt_number=attempt,
                        model=gen["model"],
                        input_tokens=gen["input_tokens"],
                        output_tokens=gen["output_tokens"],
                        cost=_call_cost(gen),
                        latency_ms=gen_latency,
                        success=True,
                    )
                    test_dir = repo_path / "tests"
                    test_dir.mkdir(exist_ok=True)
                    generated_test_code = gen["test_code"]
                    generated_test_path = (
                        test_dir / f"test_autopr_job_{job.id}.py"
                    )
                    generated_test_path.write_text(generated_test_code)
                except Exception:
                    generated_test_path = None
                    generated_test_code = None
            elif (
                generated_test_code is not None
                and not generated_test_path.exists()
            ):
                generated_test_path.parent.mkdir(exist_ok=True)
                generated_test_path.write_text(generated_test_code)
            _set_status(job, Job.Status.TESTING, "Running tests")
            test_result = run_tests(repo_path)
            if test_result["passed"]:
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
                    pr_number = job.parent_job.pull_request.github_pr_number
                    for comment in job.triggering_comments.all():
                        comment.status = PRComment.Status.PROCESSED
                        comment.save()
                    _set_status(
                        job,
                        Job.Status.PR_OPENED,
                        f"Pull request #{pr_number} updated",
                    )
                    return job_id
                pull_request = create_pull_request(job)
                _set_status(
                    job,
                    Job.Status.PR_OPENED,
                    f"Pull request #{pull_request.github_pr_number} "
                    "created",
                )
                return job_id

            error_feedback = f"Tests failed:\n{test_result['output']}"
            _set_status(
                job,
                Job.Status.RETRYING,
                f"Attempt {attempt} failed",
            )
        job.status = Job.Status.FAILED
        job.error_message = error_feedback
        job.save(update_fields=["status", "error_message"])
        return job_id
    except Exception as exc:
        job.status = Job.Status.FAILED
        job.error_message = str(exc)
        job.save(update_fields=["status", "error_message"])
        return job_id
