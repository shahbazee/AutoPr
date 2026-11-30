import subprocess
from pathlib import Path

IMAGE = "autopr-sandbox"


def run_tests(repo_path, timeout=120):
    host_path = str(Path(repo_path).resolve())
    host_path = host_path.replace("\\", "/")
    command = [
        "docker",
        "run",
        "--rm",
        "--cpus=1",
        "--memory=512m",
        "--network=none",
        "-e",
        "PYTHONPATH=/app",
        "-v",
        f"{host_path}:/app",
        "-w",
        "/app",
        IMAGE,
        "python",
        "-m",
        "pytest",
        "-q",
    ]
    try:
        result = subprocess.run(
            command,
            capture_output=True,
            text=True,
            timeout=timeout,
        )
    except subprocess.TimeoutExpired:
        return {"passed": False, "output": "Test timed out."}
    output = result.stdout + result.stderr
    return {
        "passed": result.returncode == 0,
        "output": output[-4000:],
    }
