import subprocess
from pathlib import Path


def apply_patch(repo_path, diff):
    result = subprocess.run(
        ["git", "apply", "--recount", "--ignore-whitespace"],
        input=diff,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        cwd=str(repo_path),
        timeout=60,
    )
    if result.returncode != 0:
        raise RuntimeError(result.stderr or "")
    return True


def reset_repo(repo_path):
    commands = (
        ["git", "reset"],
        ["git", "checkout", "--", "."],
        ["git", "clean", "-fd", "-e", "node_modules", "-e", ".venv"],
    )
    for command in commands:
        result = subprocess.run(
            command,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            cwd=str(repo_path),
            timeout=60,
        )
        if result.returncode != 0:
            raise RuntimeError(result.stderr or "")
    return True


def _resolve_safe_path(repo_path, raw_path):
    cleaned = (raw_path or "").strip().replace("\\", "/")
    while cleaned.startswith("./"):
        cleaned = cleaned[2:]
    cleaned = cleaned.lstrip("/")
    if not cleaned:
        raise ValueError("Edit path cannot be empty.")
    root = Path(repo_path).resolve()
    target = (root / cleaned).resolve()
    if target == root or not target.is_relative_to(root):
        raise ValueError(f"Unsafe path outside workspace: {raw_path}")
    if ".git" in target.relative_to(root).parts:
        raise ValueError(f"Cannot modify .git path: {raw_path}")
    return target, cleaned


def _apply_replace(target, rel_path, old_code, new_code):
    if not target.is_file():
        raise ValueError(f"File not found for replace: {rel_path}")
    if not old_code:
        raise ValueError(f"old_code cannot be empty for {rel_path}")
    text = target.read_text(encoding="utf-8").replace("\r\n", "\n")
    old_norm = old_code.replace("\r\n", "\n")
    new_norm = new_code.replace("\r\n", "\n")
    count = text.count(old_norm)
    if count == 1:
        updated = text.replace(old_norm, new_norm, 1)
    elif count > 1:
        raise ValueError(
            f"old_code matched {count} times in {rel_path}; "
            "provide more context."
        )
    else:
        lines = text.splitlines()
        old_lines = [line.rstrip() for line in old_norm.splitlines()]
        matches = [
            idx
            for idx in range(len(lines) - len(old_lines) + 1)
            if [line.rstrip() for line in lines[idx : idx + len(old_lines)]]
            == old_lines
        ]
        if len(matches) != 1:
            raise ValueError(f"old_code not found in {rel_path}")
        start = matches[0]
        merged = (
            lines[:start]
            + new_norm.splitlines()
            + lines[start + len(old_lines) :]
        )
        updated = "\n".join(merged) + "\n"
    if updated and not updated.endswith("\n"):
        updated += "\n"
    target.write_text(updated, encoding="utf-8", newline="\n")


def generate_git_diff(repo_path, paths):
    unique_paths = list(dict.fromkeys(paths))
    if not unique_paths:
        return ""
    root = Path(repo_path)
    existing = [p for p in unique_paths if (root / p).exists()]
    if existing:
        add_res = subprocess.run(
            ["git", "add", "-N", "--", *existing],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            cwd=str(repo_path),
            timeout=60,
        )
        if add_res.returncode != 0:
            raise RuntimeError(add_res.stderr or "")
    diff_res = subprocess.run(
        ["git", "diff", "--", *unique_paths],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        cwd=str(repo_path),
        timeout=60,
    )
    if diff_res.returncode != 0:
        raise RuntimeError(diff_res.stderr or "")
    return diff_res.stdout or ""


def apply_edits(repo_path, edits, truncated_paths=None):
    if not isinstance(edits, list) or not edits:
        raise ValueError("Edits list is empty.")
    truncated = set(truncated_paths or ())
    touched = []
    for edit in edits:
        action = (edit.get("action") or "").strip().lower()
        target, rel_path = _resolve_safe_path(repo_path, edit.get("path", ""))
        if action in {"create", "write", "update"}:
            if target.exists() and rel_path in truncated:
                raise ValueError(
                    f"{rel_path} was truncated; use 'replace' action."
                )
            content = edit.get("content")
            if not isinstance(content, str):
                raise ValueError(f"Missing content for {rel_path}")
            if content and not content.endswith("\n"):
                content += "\n"
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(content, encoding="utf-8", newline="\n")
        elif action == "replace":
            old_code = edit.get("old_code")
            new_code = edit.get("new_code")
            if not isinstance(old_code, str) or not isinstance(new_code, str):
                raise ValueError(
                    f"replace requires string old_code/new_code for {rel_path}"
                )
            _apply_replace(target, rel_path, old_code, new_code)
        elif action == "delete":
            if target.exists():
                target.unlink()
        else:
            raise ValueError(f"Unsupported edit action: {action}")
        touched.append(rel_path)
    diff = generate_git_diff(repo_path, touched)
    if not diff.strip():
        raise ValueError("Edits produced no changes.")
    return diff
