import subprocess


def apply_patch(repo_path, diff):
    result = subprocess.run(
        ["git", "apply", "--recount", "--ignore-whitespace"],
        input=diff,
        capture_output=True,
        text=True,
        cwd=str(repo_path),
        timeout=60,
    )
    if result.returncode != 0:
        raise RuntimeError(result.stderr)
    return True


def reset_repo(repo_path):
    commands = (
        ["git", "checkout", "--", "."],
        ["git", "clean", "-fd"],
    )
    for command in commands:
        result = subprocess.run(
            command,
            capture_output=True,
            text=True,
            cwd=str(repo_path),
            timeout=60,
        )
        if result.returncode != 0:
            raise RuntimeError(result.stderr)
    return True
