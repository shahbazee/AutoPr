import re

PYTEST_SUMMARY_RE = re.compile(
    r"(\d+\s+(?:failed|passed|errors?|skipped|xfailed|warnings?)(?:,\s*"
    r"\d+\s+(?:failed|passed|errors?|skipped|xfailed|warnings?))*)"
)
FAILED_TEST_LINE_RE = re.compile(r"^(?:FAILED|ERROR)\s+(.+)$")
NODE_FAIL_RE = re.compile(r"^(?:FAIL|not ok \d+|✖|×)\s+(.+)$")
EXCEPTION_LINE_RE = re.compile(
    r"^(?:E\s+)?("
    r"(?:[A-Za-z_][A-Za-z0-9_.]*(?:Error|Exception|Warning)"
    r"(?:\s*\[[A-Za-z0-9_]+\])?|Failed):\s*.+)$"
)
BARE_E_ASSERT_RE = re.compile(r"^E\s+(assert\s+.+)$")
LOCATION_LINE_RE = re.compile(
    r"^([A-Za-z0-9_./\\-]+\.(?:py|js|jsx|ts|tsx):\d+):\s*(.+)$"
)
NOISE_PREFIXES = (
    "For further information visit",
    "See the documentation at",
    "-- Docs:",
    "===",
    "___",
    "---",
    "^^^",
    "~~~",
    "/opt/deps/venv/lib/",
    "site-packages/",
    "node_modules/",
)


def _is_noise_line(stripped: str) -> bool:
    if not stripped:
        return True
    if stripped.startswith(NOISE_PREFIXES):
        return True
    if any(
        token in stripped
        for token in (
            "/opt/deps/venv/lib/",
            "site-packages\\",
            "site-packages/",
            "node_modules/",
        )
    ):
        return True
    if re.fullmatch(r"[=_\-~^! ]+", stripped):
        return True
    return False


def _clean_text(raw: str, max_len: int = 160) -> str:
    text = " ".join((raw or "").split())
    if len(text) <= max_len:
        return text
    return text[: max_len - 3] + "..."


def _extract_test_detail(lines: list[str]) -> str:
    for line in reversed(lines):
        if "during collection" in line and "error" in line:
            match = re.search(r"(\d+\s+errors?\s+during\s+collection)", line)
            if match:
                return match.group(1)
        match = PYTEST_SUMMARY_RE.search(line)
        if match and ("failed" in line or "error" in line):
            return match.group(1)
    for line in lines:
        low = line.lower()
        if "timed out" in low:
            return "timed out"
        if "docker could not run tests" in low:
            return _clean_text(line, 160)
    return ""


def _build_test_headline(prefix: str, detail: str) -> str:
    base = prefix.strip() if prefix else "Tests failed"
    if not detail:
        return base
    if detail == "timed out":
        return f"{base} (timed out)"
    return f"{base} ({detail})"


def _extract_exception_notes(lines: list[str]) -> list[str]:
    notes: list[str] = []
    for line in lines:
        stripped = line.strip()
        if _is_noise_line(stripped):
            continue
        exc_match = EXCEPTION_LINE_RE.match(stripped)
        if exc_match:
            val = _clean_text(exc_match.group(1), 160)
            if val not in notes:
                notes.append(val)
            continue
        assert_match = BARE_E_ASSERT_RE.match(stripped)
        if assert_match:
            val = _clean_text(f"AssertionError: {assert_match.group(1)}", 160)
            if val not in notes:
                notes.append(val)
    return notes


def _extract_failed_items(lines: list[str]) -> list[str]:
    items: list[str] = []
    for line in lines:
        stripped = line.strip()
        if _is_noise_line(stripped):
            continue
        for regex in (FAILED_TEST_LINE_RE, NODE_FAIL_RE):
            match = regex.match(stripped)
            if match:
                item = _clean_text(match.group(1), 160)
                if item not in items:
                    items.append(item)
                break
        else:
            if stripped.startswith("FAIL:") or stripped.startswith("ERROR:"):
                item = _clean_text(stripped, 160)
                if item not in items:
                    items.append(item)
    return items


def format_test_failure_summary(
    output: str,
    prefix: str = "",
    max_items: int = 4,
    max_chars: int = 650,
) -> str:
    """Build a concise, human-readable test failure summary without code."""
    text = (output or "").strip()
    if not text:
        base = "Tests failed with no output."
        return f"{prefix}: {base}" if prefix else base

    lines = text.splitlines()
    headline = _build_test_headline(prefix, _extract_test_detail(lines))

    failed_items = _extract_failed_items(lines)
    exc_notes = _extract_exception_notes(lines)

    bullets: list[str] = []
    for item in failed_items[:max_items]:
        bullets.append(f"- {item}")
    if len(failed_items) > max_items:
        bullets.append(f"- +{len(failed_items) - max_items} more failed")

    for note in exc_notes[:2]:
        if not any(note in b for b in bullets):
            bullets.append(f"- {note}")

    if not bullets:
        for line in reversed(lines):
            stripped = line.strip()
            loc_match = LOCATION_LINE_RE.match(stripped)
            if loc_match:
                bullets.append(f"- {_clean_text(loc_match.group(0), 160)}")
                break
            if not _is_noise_line(stripped):
                bullets.append(f"- {_clean_text(stripped, 160)}")
                break

    summary = "\n".join([headline, *bullets]) if bullets else headline
    if len(summary) <= max_chars:
        return summary
    return summary[: max_chars - 3].rstrip() + "..."


def format_setup_failure_summary(output: str, max_chars: int = 450) -> str:
    """Summarize dependency installation errors cleanly for console logs."""
    text = (output or "").strip()
    if not text:
        return "Dependency installation failed."
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    picked = [
        _clean_text(ln, 180)
        for ln in lines
        if any(
            tok in ln.lower()
            for tok in (
                "error",
                "timed out",
                "could not find",
                "failed",
                "no matching distribution",
                "npm err!",
            )
        )
    ]
    if not picked:
        picked = [_clean_text(ln, 180) for ln in lines[-3:]]
    deduped = list(dict.fromkeys(picked))[:3]
    summary = "Dependency install failed:\n" + "\n".join(
        f"- {ln}" for ln in deduped
    )
    if len(summary) <= max_chars:
        return summary
    return summary[: max_chars - 3].rstrip() + "..."


def _split_earlier_failure(raw_error: str) -> tuple[str, str]:
    marker = "\n\nEarlier test failure:\n"
    if marker in raw_error:
        primary, earlier = raw_error.split(marker, 1)
        return primary.strip(), earlier.strip()
    return raw_error.strip(), ""


def format_job_failure(raw_error: str, attempts: int = 0) -> tuple[str, str]:
    """Return (short_event_message, clean_error_summary) without raw code."""
    text = (raw_error or "").strip()
    if not text:
        msg = "Job failed with an unknown error."
        return msg, msg

    primary, earlier = _split_earlier_failure(text)
    if primary.startswith("Tests failed:\n"):
        body = primary.split("\n", 1)[1]
        attempt_note = (
            f" after {attempts} attempt(s)"
            if attempts and attempts > 1
            else ""
        )
        summary = format_test_failure_summary(
            body, prefix=f"Tests failed{attempt_note}"
        )
        first_line = summary.splitlines()[0]
        bullets = [ln for ln in summary.splitlines()[1:] if ln.strip()]
        headline = (
            f"{first_line} — {bullets[0].lstrip('- ')}"
            if bullets
            else first_line
        )
        return _clean_text(headline, 240), summary

    if primary.startswith("Dependency install failed:\n"):
        body = primary.split("\n", 1)[1]
        summary = format_setup_failure_summary(body)
        first_reason = (
            summary.splitlines()[1].lstrip("- ")
            if len(summary.splitlines()) > 1
            else summary
        )
        return (
            _clean_text(f"Dependency install failed: {first_reason}", 240),
            summary,
        )

    if primary.startswith("Edit failed:\n"):
        detail = _clean_text(primary.split("\n", 1)[1], 220)
        headline = f"Patch failed: {detail}"
    else:
        detail = _clean_text(primary, 240)
        headline = detail

    lines = [headline]
    if earlier:
        earlier_summary = format_test_failure_summary(earlier, max_items=2)
        earlier_head = earlier_summary.splitlines()[0]
        earlier_detail = (
            earlier_summary.splitlines()[1].lstrip("- ")
            if len(earlier_summary.splitlines()) > 1
            else ""
        )
        note = (
            f"Last test issue: {earlier_head} ({earlier_detail})"
            if earlier_detail
            else f"Last test issue: {earlier_head}"
        )
        lines.append(f"- {_clean_text(note, 220)}")

    return _clean_text(headline, 240), "\n".join(lines)
