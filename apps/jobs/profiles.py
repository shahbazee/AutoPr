import json
import re
import shlex
from dataclasses import dataclass, field
from pathlib import Path

import yaml

PYTHON_IMAGE = "autopr-sandbox-python:latest"
NODE_IMAGE = "autopr-sandbox-node:latest"
ALLOWED_MEMORY = {"512m", "1g", "1536m", "2g"}
PYTEST_CMD = (
    "python",
    "-m",
    "pytest",
    "-q",
    "-o",
    "cache_dir=/tmp/pytest_cache",
)
PYTHON_ENV = {
    "PYTHONPATH": "/app",
    "PYTHONDONTWRITEBYTECODE": "1",
}
NODE_ENV = {
    "CI": "true",
    "NODE_ENV": "test",
    "FORCE_COLOR": "0",
}
DJANGO_SETTINGS_RE = re.compile(
    r"""DJANGO_SETTINGS_MODULE["']\s*,\s*["']([^"']+)["']"""
)


@dataclass(frozen=True)
class RuntimeProfile:
    name: str
    runtime: str
    image: str
    test_cmd: tuple[str, ...]
    install_cmd: tuple[str, ...] = ()
    env: dict[str, str] = field(default_factory=dict)
    memory: str = "512m"
    timeout: int = 120
    target_supported: bool = False
    deps_mount: str = ""
    cache_volume: str = ""
    subdir: str = "."
    test_framework: str = "pytest"
    generate_tests_supported: bool = True


def temp_test_relpath(profile: RuntimeProfile, job_id: int | str) -> str:
    if profile.runtime == "node":
        return f"test_autopr_job_{job_id}.test.js"
    if profile.test_framework == "django":
        return f"test_autopr_job_{job_id}.py"
    return f"tests/test_autopr_job_{job_id}.py"


def _read_python_deps(root: Path) -> str:
    candidates = ("requirements.txt", "requirements-dev.txt", "pyproject.toml")
    chunks = []
    for filename in candidates:
        file_path = root / filename
        if file_path.is_file():
            chunks.append(
                file_path.read_text(encoding="utf-8", errors="ignore")
            )
    return "\n".join(chunks).lower()


def _read_package_json(root: Path) -> dict | None:
    pkg_path = root / "package.json"
    if not pkg_path.is_file():
        return None
    try:
        data = json.loads(pkg_path.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else None
    except (OSError, ValueError):
        return None


def _load_example_env(root: Path) -> dict[str, str]:
    loaded: dict[str, str] = {}
    for name in (".env.example", ".env.sample", ".env.template"):
        env_path = root / name
        if not env_path.is_file():
            continue
        text = env_path.read_text(encoding="utf-8", errors="ignore")
        for raw in text.splitlines():
            line = raw.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, val = line.split("=", 1)
            key = key.strip().removeprefix("export ").strip()
            val = val.strip().strip('"').strip("'")
            if key and key not in loaded:
                loaded[key] = val or "autopr-test-value"
        break
    return loaded


def _detect_django_settings_module(root: Path) -> str | None:
    manage_py = root / "manage.py"
    if not manage_py.is_file():
        return None
    text = manage_py.read_text(encoding="utf-8", errors="ignore")
    match = DJANGO_SETTINGS_RE.search(text)
    return match.group(1) if match else None


def _detect_node_pm(root: Path) -> str:
    if (root / "pnpm-lock.yaml").is_file():
        return "pnpm"
    if (root / "yarn.lock").is_file():
        return "yarn"
    return "npm"


def _node_install_cmd(root: Path, pm: str) -> tuple[str, ...]:
    if pm == "pnpm":
        if (root / "pnpm-lock.yaml").is_file():
            return ("pnpm", "install", "--frozen-lockfile")
        return ("pnpm", "install")
    if pm == "yarn":
        if (root / "yarn.lock").is_file():
            return ("yarn", "install", "--frozen-lockfile")
        return ("yarn", "install")
    if (root / "package-lock.json").is_file():
        return ("npm", "ci")
    return ("npm", "install", "--no-package-lock")


def _build_node_profile(
    root: Path, pkg: dict, subdir: str = "."
) -> RuntimeProfile:
    deps = {
        **(pkg.get("dependencies") or {}),
        **(pkg.get("devDependencies") or {}),
    }
    scripts = pkg.get("scripts") or {}
    pm = _detect_node_pm(root)

    if "@angular/core" in deps:
        name = "angular"
    elif "react" in deps:
        name = "react"
    elif "vue" in deps:
        name = "vue"
    else:
        name = "node"

    test_framework = "node"
    generate_tests_supported = False
    if "vitest" in deps:
        test_cmd = ("npx", "--no-install", "vitest", "run")
        test_framework = "vitest"
        generate_tests_supported = True
    elif "@angular/core" in deps and "test" in scripts:
        test_cmd = (pm, "run", "test", "--", "--watch=false")
        test_framework = "jest"
    elif ("jest" in deps or "react-scripts" in deps) and "test" in scripts:
        test_cmd = (pm, "test", "--", "--watchAll=false")
        test_framework = "jest"
        generate_tests_supported = True
    else:
        test_cmd = (pm, "test")

    deps_mount = (
        "/app/node_modules" if subdir == "." else f"/app/{subdir}/node_modules"
    )
    return RuntimeProfile(
        name=name,
        runtime="node",
        image=NODE_IMAGE,
        test_cmd=test_cmd,
        install_cmd=_node_install_cmd(root, pm),
        env=dict(NODE_ENV),
        memory="1g",
        timeout=180,
        deps_mount=deps_mount,
        cache_volume="autopr-npm-cache:/root/.npm",
        subdir=subdir,
        test_framework=test_framework,
        generate_tests_supported=generate_tests_supported,
    )


def _python_install_cmd(root: Path) -> tuple[str, ...]:
    if (root / "requirements.txt").is_file():
        return ("pip", "install", "-r", "requirements.txt")
    if (root / "pyproject.toml").is_file():
        return ("pip", "install", "-e", ".")
    return ()


def _build_python_profile(root: Path, subdir: str = ".") -> RuntimeProfile:
    deps_text = _read_python_deps(root)
    install_cmd = _python_install_cmd(root)
    example_env = _load_example_env(root)
    container_dir = "/app" if subdir == "." else f"/app/{subdir}"

    if (root / "manage.py").is_file() or "django" in deps_text:
        uses_pytest = (
            "pytest-django" in deps_text
            or (root / "pytest.ini").is_file()
            or "[tool.pytest" in deps_text
        )
        test_cmd = (
            PYTEST_CMD
            if uses_pytest
            else ("python", "manage.py", "test", "--noinput")
        )
        django_env = {
            **example_env,
            "SECRET_KEY": example_env.get(
                "SECRET_KEY", "autopr-sandbox-secret-key"
            ),
            "DEBUG": "True",
            "ALLOWED_HOSTS": "*",
            "DATABASE_URL": "sqlite:////tmp/autopr_test.sqlite3",
            **PYTHON_ENV,
            "PYTHONPATH": container_dir,
        }
        settings_module = _detect_django_settings_module(root)
        if settings_module:
            django_env.setdefault("DJANGO_SETTINGS_MODULE", settings_module)

        return RuntimeProfile(
            name="django",
            runtime="python",
            image=PYTHON_IMAGE,
            test_cmd=test_cmd,
            install_cmd=install_cmd,
            env=django_env,
            memory="1g",
            timeout=180,
            deps_mount="/opt/deps",
            cache_volume="autopr-pip-cache:/root/.cache/pip",
            subdir=subdir,
            test_framework="pytest" if uses_pytest else "django",
            generate_tests_supported=True,
        )

    if "fastapi" in deps_text:
        fastapi_env = {
            **example_env,
            **PYTHON_ENV,
            "PYTHONPATH": container_dir,
        }
        return RuntimeProfile(
            name="fastapi",
            runtime="python",
            image=PYTHON_IMAGE,
            test_cmd=PYTEST_CMD,
            install_cmd=install_cmd,
            env=fastapi_env,
            memory="512m",
            timeout=120,
            deps_mount="/opt/deps",
            cache_volume="autopr-pip-cache:/root/.cache/pip",
            subdir=subdir,
            test_framework="pytest",
            generate_tests_supported=True,
        )

    py_env = {**example_env, **PYTHON_ENV, "PYTHONPATH": container_dir}
    return RuntimeProfile(
        name="python",
        runtime="python",
        image=PYTHON_IMAGE,
        test_cmd=PYTEST_CMD,
        install_cmd=install_cmd,
        env=py_env,
        memory="512m",
        timeout=120,
        target_supported=True,
        deps_mount="/opt/deps",
        cache_volume="autopr-pip-cache:/root/.cache/pip",
        subdir=subdir,
        test_framework="pytest",
        generate_tests_supported=True,
    )


def _read_autopr_config(root: Path) -> dict:
    for filename in (".autopr.yml", ".autopr.yaml"):
        cfg_path = root / filename
        if not cfg_path.is_file():
            continue
        try:
            raw = yaml.safe_load(cfg_path.read_text(encoding="utf-8"))
            return raw if isinstance(raw, dict) else {}
        except (OSError, yaml.YAMLError):
            return {}
    return {}


def _resolve_safe_subdir(root: Path, raw_subdir: object) -> str:
    if not isinstance(raw_subdir, str) or not raw_subdir.strip():
        return "."
    cleaned = raw_subdir.strip().replace("\\", "/").strip("/")
    if not cleaned or cleaned == ".":
        return "."
    target = (root / cleaned).resolve()
    if not target.is_relative_to(root) or not target.is_dir():
        return "."
    return target.relative_to(root).as_posix()


def _parse_cmd(raw_cmd: object) -> tuple[str, ...] | None:
    if isinstance(raw_cmd, str) and raw_cmd.strip():
        return tuple(shlex.split(raw_cmd.strip()))
    if isinstance(raw_cmd, list):
        parts = [str(item) for item in raw_cmd if str(item).strip()]
        return tuple(parts) if parts else None
    return None


def _apply_config_overrides(
    profile: RuntimeProfile, config: dict
) -> RuntimeProfile:
    if not config:
        return profile

    install_override = _parse_cmd(config.get("install"))
    test_override = _parse_cmd(config.get("test"))

    merged_env = dict(profile.env)
    raw_env = config.get("env")
    if isinstance(raw_env, dict):
        for key, value in raw_env.items():
            if isinstance(key, str) and key.strip():
                merged_env[key.strip()] = str(value)

    raw_mem = str(config.get("memory") or "").strip().lower()
    memory = raw_mem if raw_mem in ALLOWED_MEMORY else profile.memory

    timeout = profile.timeout
    raw_timeout = config.get("timeout")
    if isinstance(raw_timeout, int) and not isinstance(raw_timeout, bool):
        timeout = max(30, min(raw_timeout, 600))

    return RuntimeProfile(
        name=profile.name,
        runtime=profile.runtime,
        image=profile.image,
        test_cmd=test_override or profile.test_cmd,
        install_cmd=(
            install_override
            if install_override is not None
            else profile.install_cmd
        ),
        env=merged_env,
        memory=memory,
        timeout=timeout,
        target_supported=False if test_override else profile.target_supported,
        deps_mount=profile.deps_mount,
        cache_volume=profile.cache_volume,
        subdir=profile.subdir,
        test_framework=profile.test_framework,
        generate_tests_supported=(
            False if test_override else profile.generate_tests_supported
        ),
    )


def detect_profile(repo_path: str | Path) -> RuntimeProfile:
    root = Path(repo_path).resolve()
    config = _read_autopr_config(root)
    subdir = _resolve_safe_subdir(root, config.get("subdir"))
    work_root = root if subdir == "." else (root / subdir)

    forced_runtime = str(config.get("runtime") or "").strip().lower()
    pkg = _read_package_json(work_root)

    if forced_runtime == "node":
        base = _build_node_profile(work_root, pkg or {}, subdir=subdir)
    elif forced_runtime == "python":
        base = _build_python_profile(work_root, subdir=subdir)
    else:
        has_python_markers = any(
            (work_root / name).is_file()
            for name in ("manage.py", "requirements.txt", "pyproject.toml")
        )
        if pkg is not None and not has_python_markers:
            base = _build_node_profile(work_root, pkg, subdir=subdir)
        else:
            base = _build_python_profile(work_root, subdir=subdir)

    return _apply_config_overrides(base, config)
