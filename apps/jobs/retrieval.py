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


def _keywords(task_text):
    words = re.findall(r"[a-z0-9]+", task_text.lower())
    return {word for word in words if len(word) > 2 and word not in STOP_WORDS}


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


def find_relevant_files(repo_path, task_text, limit=5):
    keywords = _keywords(task_text)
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
        scored.append((score, rel, path))
    scored.sort(key=lambda item: (-item[0], item[1]))
    files = []
    for _, rel, path in scored[:limit]:
        with path.open("r", encoding="utf-8", errors="ignore") as f:
            chunk = f.read(MAX_FILE_CHARS + 1)
        files.append(
            {
                "path": rel,
                "content": chunk[:MAX_FILE_CHARS],
                "truncated": len(chunk) > MAX_FILE_CHARS,
            }
        )
    return files
