import re
from pathlib import Path

SKIP_DIRS = {
    ".git",
    "__pycache__",
    ".pytest_cache",
    "node_modules",
    ".venv",
    "venv",
    ".tox",
    "dist",
    "build",
}
SKIP_EXTS = {
    ".pyc",
    ".png",
    ".jpg",
    ".jpeg",
    ".gif",
    ".ico",
    ".pdf",
    ".zip",
    ".lock",
}
MAX_FILE_CHARS = 4000


def _keywords(task_text):
    words = re.findall(r"[a-z0-9]+", task_text.lower())
    return [word for word in words if len(word) > 2]


def find_relevant_files(repo_path, task_text, limit=5):
    repo_path = Path(repo_path)
    keywords = _keywords(task_text)
    scored = []
    for path in repo_path.rglob("*"):
        if not path.is_file():
            continue
        if any(part in SKIP_DIRS for part in path.parts):
            continue
        if path.suffix.lower() in SKIP_EXTS:
            continue
        rel = str(path.relative_to(repo_path))
        score = sum(1 for word in keywords if word in rel.lower())
        scored.append((score, rel))
    scored.sort(key=lambda item: (-item[0], item[1]))
    files = []
    for _, rel in scored[:limit]:
        text = (repo_path / rel).read_text(errors="ignore")
        files.append({"path": rel, "content": text[:MAX_FILE_CHARS]})
    return files
