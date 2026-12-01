import re
from collections import Counter, defaultdict
from datetime import date, timedelta
from decimal import Decimal

from django.db.models import Sum
from django.utils import timezone

from apps.billing.models import CreditBalance, UsageRecord
from apps.pull_request.models import PullRequest
from apps.repo.models import Repository

from .models import Job, LLMCall

PASSED_STATUSES = {Job.Status.PR_OPENED, Job.Status.DONE}
FAILED_STATUSES = {Job.Status.FAILED, Job.Status.CANCELLED}
ACTIVE_STATUSES = {
    Job.Status.QUEUED,
    Job.Status.CLONING,
    Job.Status.ANALYZING,
    Job.Status.CODING,
    Job.Status.TESTING,
    Job.Status.RETRYING,
    Job.Status.PUSHING,
}
STOPWORDS = {
    "the",
    "and",
    "for",
    "with",
    "that",
    "this",
    "from",
    "into",
    "when",
    "after",
    "before",
    "have",
    "should",
    "could",
    "would",
    "make",
    "issue",
    "task",
    "autopr",
    "custom",
    "your",
    "fix",
    "add",
    "update",
}


def _parse_date(raw):
    if not raw:
        return None
    try:
        return date.fromisoformat(raw.strip())
    except ValueError:
        return None


def _job_trigger(job):
    if job.parent_job_id is not None:
        return "comment"
    if job.issue_number is not None:
        return "issue"
    return "custom"


def _format_duration(seconds):
    if seconds <= 0:
        return "0s"
    if seconds < 60:
        return f"{round(seconds)}s"
    mins = int(seconds // 60)
    secs = round(seconds % 60)
    return f"{mins}m {secs}s"


def _extract_topics(jobs):
    counts = Counter()
    for job in jobs:
        first_line = (job.task_text or "").split("\n")[0]
        tokens = re.findall(r"[A-Za-z][A-Za-z0-9_/-]{2,24}", first_line)
        seen = set()
        for tok in tokens:
            low = tok.lower().strip("-_/")
            if len(low) < 3 or low in STOPWORDS or low in seen:
                continue
            seen.add(low)
            counts[tok.strip("-_/")] += 1
    top = counts.most_common(12)
    if not top:
        return []
    max_val = max(c for _, c in top) or 1
    return [
        {
            "text": word,
            "count": count,
            "weight": round(0.45 + (count / max_val) * 0.55, 2),
        }
        for word, count in top
    ]


def build_user_analytics(user, params):
    """Aggregate real Job, LLMCall, PullRequest, and Billing data."""
    period = params.get("period", "daily")
    if period not in ("daily", "monthly"):
        period = "daily"
    repo_param = params.get("repo")
    trigger_param = params.get("trigger", "all")
    date_from = _parse_date(params.get("from"))
    date_to = _parse_date(params.get("to"))

    repos = list(Repository.objects.filter(owner=user))
    repo_map = {r.id: r.full_name for r in repos}

    jobs_qs = Job.objects.filter(user=user).select_related("repository")
    if repo_param:
        try:
            jobs_qs = jobs_qs.filter(repository_id=int(repo_param))
        except (TypeError, ValueError):
            pass
    if date_from:
        jobs_qs = jobs_qs.filter(created_at__date__gte=date_from)
    if date_to:
        jobs_qs = jobs_qs.filter(created_at__date__lte=date_to)

    all_jobs = list(jobs_qs.order_by("created_at"))
    if trigger_param in ("issue", "custom", "comment"):
        filtered_jobs = [
            j for j in all_jobs if _job_trigger(j) == trigger_param
        ]
    else:
        filtered_jobs = all_jobs

    job_ids = [j.id for j in filtered_jobs]

    prs_qs = PullRequest.objects.filter(repository__owner=user)
    if repo_param:
        try:
            prs_qs = prs_qs.filter(repository_id=int(repo_param))
        except (TypeError, ValueError):
            pass
    if date_from:
        prs_qs = prs_qs.filter(created_at__date__gte=date_from)
    if date_to:
        prs_qs = prs_qs.filter(created_at__date__lte=date_to)
    prs = list(prs_qs)

    usage_qs = UsageRecord.objects.filter(user=user)
    if job_ids and (repo_param or trigger_param != "all"):
        usage_qs = usage_qs.filter(job_id__in=job_ids)
    if date_from:
        usage_qs = usage_qs.filter(created_at__date__gte=date_from)
    if date_to:
        usage_qs = usage_qs.filter(created_at__date__lte=date_to)

    usage_agg = usage_qs.aggregate(
        total_llm=Sum("llm_cost"),
        total_charged=Sum("amount_charged"),
    )
    total_llm_cost = float(usage_agg["total_llm"] or Decimal("0"))
    total_charged = float(usage_agg["total_charged"] or Decimal("0"))

    llm_calls = list(LLMCall.objects.filter(job_id__in=job_ids))
    total_tokens = sum(c.input_tokens + c.output_tokens for c in llm_calls)
    if total_charged == 0 and llm_calls:
        total_charged = float(sum((c.cost for c in llm_calls), Decimal("0")))
        total_llm_cost = total_charged

    balance_obj = (
        CreditBalance.objects.filter(user=user).select_related("plan").first()
    )
    balance_val = float(balance_obj.balance) if balance_obj else 0.0
    plan_name = balance_obj.plan.name if balance_obj else "Free"

    passed_count = sum(1 for j in filtered_jobs if j.status in PASSED_STATUSES)
    failed_count = sum(1 for j in filtered_jobs if j.status in FAILED_STATUSES)
    active_count = sum(1 for j in filtered_jobs if j.status in ACTIVE_STATUSES)
    total_jobs = len(filtered_jobs)
    finished_count = passed_count + failed_count
    success_rate = (
        round((passed_count / finished_count) * 100, 1)
        if finished_count > 0
        else 0.0
    )

    durations = [
        (j.finished_at - j.started_at).total_seconds()
        for j in filtered_jobs
        if j.started_at and j.finished_at and j.finished_at >= j.started_at
    ]
    avg_dur = round(sum(durations) / len(durations), 1) if durations else 0.0

    repo_counts = Counter(j.repository_id for j in filtered_jobs)
    if repo_counts:
        top_repo_id, top_repo_jobs = repo_counts.most_common(1)[0]
        top_repo_name = repo_map.get(top_repo_id, f"Repo #{top_repo_id}")
    else:
        top_repo_name = repos[0].full_name if repos else "No repos synced"
        top_repo_jobs = 0

    # Time-series buckets
    bucket_map = defaultdict(
        lambda: {"total": 0, "passed": 0, "failed": 0, "active": 0}
    )
    for job in filtered_jobs:
        dt = (
            timezone.localtime(job.created_at)
            if timezone.is_aware(job.created_at)
            else job.created_at
        )
        key = (
            dt.strftime("%Y-%m")
            if period == "monthly"
            else dt.strftime("%Y-%m-%d")
        )
        bucket_map[key]["total"] += 1
        if job.status in PASSED_STATUSES:
            bucket_map[key]["passed"] += 1
        elif job.status in FAILED_STATUSES:
            bucket_map[key]["failed"] += 1
        else:
            bucket_map[key]["active"] += 1

    today = timezone.localdate()
    if period == "daily":
        end_d = date_to or today
        start_d = date_from or (end_d - timedelta(days=13))
        if (end_d - start_d).days > 45:
            start_d = end_d - timedelta(days=45)
        keys = []
        cur = start_d
        while cur <= end_d:
            keys.append(cur.strftime("%Y-%m-%d"))
            cur += timedelta(days=1)
    else:
        if bucket_map:
            keys = sorted(bucket_map.keys())
        else:
            keys = [
                (today.replace(day=1) - timedelta(days=30 * i)).strftime(
                    "%Y-%m"
                )
                for i in range(5, -1, -1)
            ]

    buckets = []
    for k in keys:
        entry = bucket_map[k]
        fin = entry["passed"] + entry["failed"]
        rate = round((entry["passed"] / fin) * 100, 1) if fin > 0 else 0.0
        if period == "daily":
            d_obj = date.fromisoformat(k)
            lbl = d_obj.strftime("%d %b")
        else:
            y, m = k.split("-")
            lbl = date(int(y), int(m), 1).strftime("%b %y")
        buckets.append(
            {
                "key": k,
                "label": lbl,
                "total": entry["total"],
                "passed": entry["passed"],
                "failed": entry["failed"],
                "active": entry["active"],
                "pass_rate": rate,
            }
        )

    avg_bucket_count = (
        round(sum(b["total"] for b in buckets) / len(buckets), 1)
        if buckets
        else 0.0
    )
    mid = max(1, len(buckets) // 2)
    prev_half = sum(b["total"] for b in buckets[:mid])
    curr_half = sum(b["total"] for b in buckets[mid:])
    if prev_half > 0:
        delta_pct = round(((curr_half - prev_half) / prev_half) * 100, 1)
    elif curr_half > 0:
        delta_pct = 100.0
    else:
        delta_pct = 0.0

    # Ranked Repo Quality (5-segment stacked bars)
    repo_stats = defaultdict(
        lambda: {
            "pr_opened": 0,
            "done": 0,
            "active": 0,
            "retrying": 0,
            "failed": 0,
            "total": 0,
        }
    )
    for j in filtered_jobs:
        st = repo_stats[j.repository_id]
        st["total"] += 1
        if j.status == Job.Status.PR_OPENED:
            st["pr_opened"] += 1
        elif j.status == Job.Status.DONE:
            st["done"] += 1
        elif j.status == Job.Status.RETRYING:
            st["retrying"] += 1
        elif j.status in FAILED_STATUSES:
            st["failed"] += 1
        else:
            st["active"] += 1

    repo_quality = []
    for rid, st in sorted(
        repo_stats.items(), key=lambda item: item[1]["total"], reverse=True
    )[:7]:
        repo_quality.append(
            {
                "id": rid,
                "name": repo_map.get(rid, f"Repo #{rid}"),
                **st,
            }
        )

    # Trigger Breakdown (for Sentiment Score-style panel)
    trig_buckets = {
        "issue": {
            "key": "issue",
            "label": "GitHub Issues",
            "passed": 0,
            "active": 0,
            "failed": 0,
        },
        "custom": {
            "key": "custom",
            "label": "Custom Prompts",
            "passed": 0,
            "active": 0,
            "failed": 0,
        },
        "comment": {
            "key": "comment",
            "label": "@autopr Comments",
            "passed": 0,
            "active": 0,
            "failed": 0,
        },
    }
    for j in all_jobs:
        tb = trig_buckets[_job_trigger(j)]
        if j.status in PASSED_STATUSES:
            tb["passed"] += 1
        elif j.status in FAILED_STATUSES:
            tb["failed"] += 1
        else:
            tb["active"] += 1

    trigger_cards = []
    for tb in trig_buckets.values():
        tot = tb["passed"] + tb["active"] + tb["failed"]
        fin = tb["passed"] + tb["failed"]
        score = round((tb["passed"] / fin) * 100) if fin > 0 else 0
        trigger_cards.append({**tb, "total": tot, "score": score})

    # Attempt & Model distribution
    attempt_map = defaultdict(
        lambda: {
            "calls": 0,
            "tokens": 0,
            "cost": 0.0,
            "latencies": [],
            "passed": 0,
        }
    )
    model_map = defaultdict(
        lambda: {"calls": 0, "tokens": 0, "cost": 0.0, "latencies": []}
    )
    for call in llm_calls:
        a = attempt_map[call.attempt_number]
        a["calls"] += 1
        a["tokens"] += call.input_tokens + call.output_tokens
        a["cost"] += float(call.cost)
        if call.latency_ms is not None:
            a["latencies"].append(call.latency_ms)
        if call.success:
            a["passed"] += 1

        m = model_map[call.model or "grok"]
        m["calls"] += 1
        m["tokens"] += call.input_tokens + call.output_tokens
        m["cost"] += float(call.cost)
        if call.latency_ms is not None:
            m["latencies"].append(call.latency_ms)

    attempts_dist = [
        {
            "label": f"Attempt {num}",
            "calls": data["calls"],
            "tokens": data["tokens"],
            "cost": round(data["cost"], 6),
            "avg_latency_ms": (
                round(sum(data["latencies"]) / len(data["latencies"]))
                if data["latencies"]
                else 0
            ),
            "pass_rate": (
                round((data["passed"] / data["calls"]) * 100, 1)
                if data["calls"]
                else 0.0
            ),
        }
        for num, data in sorted(attempt_map.items())
    ]

    models_dist = [
        {
            "model": name,
            "calls": data["calls"],
            "tokens": data["tokens"],
            "cost": round(data["cost"], 6),
            "avg_latency_ms": (
                round(sum(data["latencies"]) / len(data["latencies"]))
                if data["latencies"]
                else 0
            ),
        }
        for name, data in sorted(
            model_map.items(), key=lambda x: x[1]["calls"], reverse=True
        )
    ]

    pr_open = sum(1 for p in prs if p.state == PullRequest.State.OPEN)
    pr_merged = sum(1 for p in prs if p.state == PullRequest.State.MERGED)
    pr_closed = sum(1 for p in prs if p.state == PullRequest.State.CLOSED)

    spectrum_items = [
        {
            "key": "pr_opened",
            "label": "PR Opened",
            "count": sum(
                1 for j in filtered_jobs if j.status == Job.Status.PR_OPENED
            ),
            "color": "#2C89FC",
        },
        {
            "key": "done",
            "label": "Completed",
            "count": sum(
                1 for j in filtered_jobs if j.status == Job.Status.DONE
            ),
            "color": "#10B981",
        },
        {
            "key": "active",
            "label": "Running",
            "count": active_count,
            "color": "#F59E0B",
        },
        {
            "key": "failed",
            "label": "Failed",
            "count": sum(
                1 for j in filtered_jobs if j.status == Job.Status.FAILED
            ),
            "color": "#EF4444",
        },
        {
            "key": "cancelled",
            "label": "Cancelled",
            "count": sum(
                1 for j in filtered_jobs if j.status == Job.Status.CANCELLED
            ),
            "color": "#6B7280",
        },
    ]

    return {
        "kpis": {
            "top_repo": {
                "name": top_repo_name,
                "job_count": top_repo_jobs,
            },
            "success_rate": {
                "rate": success_rate,
                "passed": passed_count,
                "failed": failed_count,
                "finished": finished_count,
            },
            "avg_duration": {
                "seconds": avg_dur,
                "label": _format_duration(avg_dur),
                "completed_count": len(durations),
            },
            "total_spend": {
                "amount": round(total_charged, 6),
                "llm_cost": round(total_llm_cost, 6),
                "token_count": total_tokens,
                "balance": round(balance_val, 4),
                "plan_name": plan_name,
            },
            "counts": {
                "jobs": total_jobs,
                "prs": len(prs),
                "repos": len(repos),
                "active_jobs": active_count,
            },
        },
        "distribution": {
            "period": period,
            "total": total_jobs,
            "delta_pct": delta_pct,
            "avg_count": avg_bucket_count,
            "avg_pass_rate": success_rate,
            "buckets": buckets,
        },
        "pass_gauge": {
            "score": round(success_rate),
            "passed": passed_count,
            "active": active_count,
            "failed": failed_count,
            "total": total_jobs,
        },
        "repo_quality": repo_quality,
        "top_topics": _extract_topics(filtered_jobs),
        "trigger_breakdown": trigger_cards,
        "pr_states": {
            "total": len(prs),
            "open": pr_open,
            "merged": pr_merged,
            "closed": pr_closed,
        },
        "attempts_dist": attempts_dist,
        "models_dist": models_dist,
        "spectrum": {
            "total": total_jobs,
            "items": spectrum_items,
        },
    }
