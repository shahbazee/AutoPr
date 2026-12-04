import re
from pathlib import Path

SKIP_DIRS = {
    ".git",
    "__pycache__",
    ".pytest_cache",
    ".ruff_cache",
    ".mypy_cache",
    "node_modules",
    ".venv",
    "venv",
    ".tox",
    "dist",
    "build",
    "staticfiles",
}
SKIP_EXTS = {
    ".pyc",
    ".png",
    ".jpg",
    ".jpeg",
    ".gif",
    ".ico",
    ".svg",
    ".pdf",
    ".zip",
    ".lock",
    ".woff",
    ".woff2",
    ".map",
    ".db",
    ".sqlite3",
}
CODE_EXTS = {
    ".py",
    ".js",
    ".jsx",
    ".ts",
    ".tsx",
    ".vue",
    ".mjs",
    ".cjs",
    ".html",
    ".css",
    ".json",
    ".toml",
    ".yaml",
    ".yml",
}
STOP_WORDS = {
    "the",
    "and",
    "for",
    "with",
    "add",
    "make",
    "full",
    "this",
    "that",
    "into",
    "from",
    "code",
    "file",
    "want",
}
MAX_FILE_CHARS = 6000
MAX_SCAN_CHARS = 8000
MAX_TOTAL_CHARS = 30000
PRIORITY_FILENAMES = {
    "settings.py",
    "urls.py",
    "models.py",
    "views.py",
    "serializers.py",
    "package.json",
    "conftest.py",
    "manage.py",
    "main.py",
    "app.py",
}
MANIFEST_FILENAMES = {
    "package.json",
    "requirements.txt",
    "pyproject.toml",
    "pytest.ini",
    "tsconfig.json",
}


def _keywords(task_text):
    words = re.findall(r"[a-z0-9]+", task_text.lower())
    return {word for word in words if len(word) > 2 and word not in STOP_WORDS}


def _mentioned_paths(task_text):
    """Extract explicit file paths or dotted module names from task text."""
    hits = set()
    for match in re.findall(r"[\w./\\-]+\.[A-Za-z0-9]{1,8}", task_text):
        cleaned = match.strip(".,:;\"'`()[]{}").replace("\\", "/")
        cleaned = cleaned.lstrip("./").lower()
        if cleaned:
            hits.add(cleaned)
    pattern = r"\b[a-z_][a-z0-9_]*\.[a-z_][a-z0-9_.]*\b"
    for mod in re.findall(pattern, task_text):
        as_path = mod.replace(".", "/").lower() + ".py"
        hits.add(as_path)
    return hits


def _iter_repo_files(repo_path):
    repo_path = Path(repo_path)
    for path in repo_path.rglob("*"):
        if not path.is_file():
            continue
        rel_parts = path.relative_to(repo_path).parts
        if any(
            part in SKIP_DIRS or part.startswith(".") for part in rel_parts
        ):
            continue
        if path.suffix.lower() in SKIP_EXTS:
            continue
        if path.name.startswith("test_autopr_job_"):
            continue
        yield path, path.relative_to(repo_path).as_posix()


def get_repo_tree(repo_path, max_files=120):
    paths = sorted(rel for _, rel in _iter_repo_files(repo_path))
    return paths[:max_files]


def _read_focused_chunk(path, keywords, max_chars=MAX_FILE_CHARS):
    """Read file content, centering on keyword hits when truncated."""
    with path.open("r", encoding="utf-8", errors="ignore") as f:
        text = f.read(120_000)
    if len(text) <= max_chars:
        return text, False

    head_size = min(1800, max_chars // 3)
    head = text[:head_size]
    tail_budget = max_chars - head_size - 60
    best_pos = -1
    best_hits = 0
    lines = text.splitlines(keepends=True)
    offset = 0
    for line in lines:
        if offset >= head_size:
            line_low = line.lower()
            hits = sum(1 for kw in keywords if kw in line_low)
            if hits > best_hits:
                best_hits = hits
                best_pos = offset
        offset += len(line)

    if best_pos == -1:
        return text[:max_chars], True

    start = max(head_size, best_pos - tail_budget // 3)
    end = min(len(text), start + tail_budget)
    snippet = text[start:end]
    if start > head_size:
        marker = "\n# ... [truncated middle section] ...\n"
        combined = f"{head}{marker}{snippet}"
    else:
        combined = text[:max_chars]
    return combined[:max_chars], True


def find_relevant_files(
    repo_path,
    task_text,
    limit=10,
    max_total_chars=MAX_TOTAL_CHARS,
):
    """Return top relevant files for task_text within character budget."""
    keywords = _keywords(task_text)
    mentioned = _mentioned_paths(task_text)
    scored = []
    for path, rel in _iter_repo_files(repo_path):
        with path.open("r", encoding="utf-8", errors="ignore") as f:
            head = f.read(MAX_SCAN_CHARS)
        rel_lower = rel.lower()
        head_lower = head.lower()
        score = sum(5 for word in keywords if word in rel_lower)
        score += sum(2 for word in keywords if word in head_lower)
        if path.suffix.lower() in CODE_EXTS:
            score += 3
        if rel_lower in mentioned or any(
            rel_lower.endswith(f"/{m}") for m in mentioned
        ):
            score += 100
        if path.name.lower() in PRIORITY_FILENAMES:
            score += 4
        if (
            path.name.lower() in MANIFEST_FILENAMES
            and len(rel.split("/")) <= 2
        ):
            score += 40
        if "requirements" in rel_lower:
            score += 3
        scored.append((score, rel, path))
    scored.sort(key=lambda item: (-item[0], item[1]))
    files = []
    total_chars = 0
    for _, rel, path in scored[:limit]:
        chunk, truncated = _read_focused_chunk(path, keywords)
        if files and total_chars + len(chunk) > max_total_chars:
            if len(files) >= 5:
                break
            remaining = max(1000, max_total_chars - total_chars)
            chunk = chunk[:remaining]
            truncated = True
        total_chars += len(chunk)
        files.append(
            {
                "path": rel,
                "content": chunk,
                "truncated": truncated,
            }
        )
    return files
