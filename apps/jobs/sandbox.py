import shlex
import subprocess
from pathlib import Path

from .profiles import RuntimeProfile, detect_profile


def _combine_output(result) -> str:
    return f"{result.stdout or ''}{result.stderr or ''}"


def deps_volume_name(job_id: int | str) -> str:
    return f"autopr-deps-job-{job_id}"


def job_container_name(job_id: int | str) -> str:
    return f"autopr-run-{job_id}"


def stop_job_containers(job_id: int | str) -> None:
    try:
        subprocess.run(
            ["docker", "rm", "-f", job_container_name(job_id)],
            capture_output=True,
            text=True,
            timeout=5,
        )
    except (subprocess.SubprocessError, OSError):
        pass


def _base_docker_args(
    host_path: str,
    profile: RuntimeProfile,
    *,
    memory: str,
    network: str | None,
    volume_name: str | None = None,
    cache_volume: str = "",
    extra_env: dict[str, str] | None = None,
    drop_caps: bool = False,
    pids_limit: int = 128,
    container_name: str | None = None,
) -> list[str]:
    cmd = [
        "docker",
        "run",
        "--rm",
        "--cpus=1",
        f"--memory={memory}",
        f"--pids-limit={pids_limit}",
        "--security-opt=no-new-privileges",
    ]
    if container_name:
        cmd.extend(["--name", container_name])
    if drop_caps:
        cmd.append("--cap-drop=ALL")
    if network:
        cmd.append(f"--network={network}")

    merged_env = {**profile.env, **(extra_env or {})}
    for key, value in merged_env.items():
        cmd.extend(["-e", f"{key}={value}"])

    workdir = "/app" if profile.subdir == "." else f"/app/{profile.subdir}"
    cmd.extend(["-v", f"{host_path}:/app", "-w", workdir])
    if volume_name and profile.deps_mount:
        cmd.extend(["-v", f"{volume_name}:{profile.deps_mount}"])
    if cache_volume:
        cmd.extend(["-v", cache_volume])
    return cmd


def setup_environment(
    repo_path,
    profile: RuntimeProfile,
    volume_name: str,
    timeout: int = 300,
    job_id: int | str | None = None,
):
    if not profile.install_cmd:
        return {
            "installed": True,
            "skipped": True,
            "returncode": 0,
            "output": "No install step required.",
        }

    host_path = str(Path(repo_path).resolve()).replace("\\", "/")
    install_env = (
        {
            "PIP_DEFAULT_TIMEOUT": "60",
            "PIP_PROGRESS_BAR": "off",
        }
        if profile.runtime == "python"
        else None
    )
    cname = job_container_name(job_id) if job_id is not None else None
    cmd = _base_docker_args(
        host_path,
        profile,
        memory="1536m",
        network="bridge",
        volume_name=volume_name,
        cache_volume=profile.cache_volume,
        extra_env=install_env,
        drop_caps=False,
        pids_limit=256,
        container_name=cname,
    )
    cmd.append(profile.image)

    if profile.runtime == "python":
        venv = "/opt/deps/venv"
        joined = shlex.join(profile.install_cmd)
        script = (
            f"if [ ! -x {venv}/bin/python ]; then "
            f"python -m venv --system-site-packages {venv}; fi && "
            f"export PATH={venv}/bin:$PATH && exec {joined}"
        )
        cmd.extend(["sh", "-c", script])
    else:
        cmd.extend(profile.install_cmd)

    try:
        result = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=timeout,
        )
    except subprocess.TimeoutExpired:
        return {
            "installed": False,
            "skipped": False,
            "returncode": -1,
            "output": "Dependency installation timed out.",
        }
    except OSError as exc:
        return {
            "installed": False,
            "skipped": False,
            "returncode": -1,
            "output": f"Docker could not start dependency setup: {exc}",
        }

    output = _combine_output(result)[-4000:]
    return {
        "installed": result.returncode == 0,
        "skipped": False,
        "returncode": result.returncode,
        "output": output,
    }


def cleanup_environment(volume_name: str) -> None:
    try:
        subprocess.run(
            ["docker", "volume", "rm", "-f", volume_name],
            capture_output=True,
            text=True,
            timeout=30,
        )
    except OSError:
        pass


def _run_docker_tests(
    host_path: str,
    profile: RuntimeProfile,
    timeout: int,
    target: str | None = None,
    volume_name: str | None = None,
    job_id: int | str | None = None,
):
    extra_env = None
    if volume_name and profile.runtime == "python":
        venv = "/opt/deps/venv"
        extra_env = {
            "VIRTUAL_ENV": venv,
            "PATH": f"{venv}/bin:/usr/local/bin:/usr/bin:/bin",
        }

    cname = job_container_name(job_id) if job_id is not None else None
    command = _base_docker_args(
        host_path,
        profile,
        memory=profile.memory,
        network="none",
        volume_name=volume_name,
        extra_env=extra_env,
        drop_caps=True,
        pids_limit=128,
        container_name=cname,
    )
    command.extend([profile.image, *profile.test_cmd])
    if target and profile.target_supported:
        command.append(target)

    return subprocess.run(
        command,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=timeout,
    )


def run_tests(
    repo_path,
    timeout=None,
    test_target=None,
    profile=None,
    volume_name=None,
    job_id=None,
):
    profile = profile or detect_profile(repo_path)
    effective_timeout = timeout or profile.timeout
    host_path = str(Path(repo_path).resolve()).replace("\\", "/")

    try:
        result = _run_docker_tests(
            host_path,
            profile,
            effective_timeout,
            volume_name=volume_name,
            job_id=job_id,
        )
    except subprocess.TimeoutExpired:
        return {
            "passed": False,
            "returncode": -1,
            "output": "Test timed out.",
            "profile": profile.name,
        }
    except OSError as exc:
        return {
            "passed": False,
            "returncode": -1,
            "output": f"Docker could not run tests: {exc}",
            "profile": profile.name,
        }

    output = _combine_output(result)
    should_retry_target = (
        profile.target_supported
        and test_target
        and (
            (result.returncode == 2 and "ModuleNotFoundError" in output)
            or result.returncode == 5
        )
    )
    if should_retry_target:
        try:
            targeted = _run_docker_tests(
                host_path,
                profile,
                effective_timeout,
                target=test_target,
                volume_name=volume_name,
                job_id=job_id,
            )
        except subprocess.TimeoutExpired:
            return {
                "passed": False,
                "returncode": -1,
                "output": "Test timed out.",
                "profile": profile.name,
            }
        except OSError as exc:
            return {
                "passed": False,
                "returncode": -1,
                "output": f"Docker could not run tests: {exc}",
                "profile": profile.name,
            }
        note = f"[sandbox] Ran targeted test {test_target}:\n"
        output = note + _combine_output(targeted)
        result = targeted

    if (
        profile.runtime == "python"
        and result.returncode == 5
        and not output.strip()
    ):
        output = "No tests collected (pytest exit code 5)."

    return {
        "passed": result.returncode == 0,
        "returncode": result.returncode,
        "output": output[-4000:],
        "profile": profile.name,
    }
