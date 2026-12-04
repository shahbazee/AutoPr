import json
import re
import shlex
import tomllib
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
    "COREPACK_ENABLE_DOWNLOAD_PROMPT": "0",
}
DJANGO_SETTINGS_RE = re.compile(
    r"""DJANGO_SETTINGS_MODULE["']\s*,\s*["']([^"']+)["']"""
)
ENV_CALL_RE = re.compile(
    r"""env(?:\.(str|bool|int|float|list|url|db))?\(\s*["']([A-Z0-9_]+)["']([^)]*)\)"""
)
OS_ENVIRON_RE = re.compile(r"""os\.environ\[\s*["']([A-Z0-9_]+)["']\s*\]""")
PYTHON_DEP_FILES = (
    "requirements.txt",
    "requirements-dev.txt",
    "requirements-test.txt",
    "requirements/dev.txt",
    "requirements/test.txt",
    "requirements/local.txt",
    "requirements/base.txt",
    "requirements/prod.txt",
    "pyproject.toml",
    "setup.py",
)
MONOREPO_PYTHON_DIRS = ("backend", "server", "api", "app")
MONOREPO_NODE_DIRS = ("frontend", "web", "client")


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
    test_ext: str = ""


def temp_test_relpath(profile: RuntimeProfile, job_id: int | str) -> str:
    if profile.runtime == "node":
        ext = profile.test_ext or ".test.js"
        return f"test_autopr_job_{job_id}{ext}"
    return f"test_autopr_job_{job_id}.py"


def _read_python_deps(root: Path) -> str:
    chunks = []
    for filename in PYTHON_DEP_FILES:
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


def _default_env_placeholder(key: str, kind: str = "") -> str:
    upper = key.upper()
    if kind == "bool":
        return "False"
    if kind == "int":
        return "1"
    if kind == "float":
        return "1.0"
    if kind == "list":
        return "localhost,127.0.0.1"
    if any(tok in upper for tok in ("REDIS", "CELERY", "CACHE")) and (
        "URL" in upper or kind == "url"
    ):
        return "redis://localhost:6379/0"
    if "URL" in upper or kind == "url":
        return "https://example.com"
    return "autopr-test-value"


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
                loaded[key] = val or _default_env_placeholder(key)
        break
    return loaded


def _scan_settings_env(root: Path) -> dict[str, str]:
    """Infer safe defaults for required env vars in settings files."""
    inferred: dict[str, str] = {}
    patterns = (
        "settings.py",
        "settings/*.py",
        "*/settings.py",
        "*/settings/*.py",
    )
    seen_paths = []
    for pat in patterns:
        seen_paths.extend(root.glob(pat))
    for path in seen_paths[:8]:
        if not path.is_file():
            continue
        text = path.read_text(encoding="utf-8", errors="ignore")
        for match in ENV_CALL_RE.finditer(text):
            kind, key, tail = match.groups()
            if "default=" in tail or key in ("DATABASE_URL", "SECRET_KEY"):
                continue
            inferred.setdefault(key, _default_env_placeholder(key, kind or ""))
        for match in OS_ENVIRON_RE.finditer(text):
            key = match.group(1)
            if key not in ("DATABASE_URL", "SECRET_KEY"):
                inferred.setdefault(key, _default_env_placeholder(key))
    return inferred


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


def _node_test_ext(root: Path, name: str, deps: dict) -> str:
    has_ts = "typescript" in deps or (root / "tsconfig.json").is_file()
    if name == "react":
        return ".test.tsx" if has_ts else ".test.jsx"
    return ".test.ts" if has_ts else ".test.js"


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

    raw_test_script = str(scripts.get("test") or "").strip()
    has_valid_test = bool(
        raw_test_script and "no test specified" not in raw_test_script.lower()
    )
    test_framework = "node"
    generate_tests_supported = False
    if "vitest" in deps:
        test_cmd = ("npx", "--no-install", "vitest", "run")
        test_framework = "vitest"
        generate_tests_supported = True
    elif "@angular/core" in deps and has_valid_test:
        test_cmd = (pm, "run", "test", "--", "--watch=false")
        test_framework = "jest"
    elif ("jest" in deps or "react-scripts" in deps) and has_valid_test:
        test_cmd = (pm, "test", "--", "--watchAll=false")
        test_framework = "jest"
        generate_tests_supported = True
    elif "jest" in deps:
        test_cmd = ("npx", "--no-install", "jest")
        test_framework = "jest"
        generate_tests_supported = True
    elif has_valid_test:
        test_cmd = (pm, "test")
        generate_tests_supported = "node --test" in raw_test_script
    else:
        test_cmd = ("node", "--test")
        generate_tests_supported = name == "node"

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
        test_ext=_node_test_ext(root, name, deps),
    )


def _pyproject_install_cmd(pyproject_path: Path) -> tuple[str, ...]:
    try:
        data = tomllib.loads(
            pyproject_path.read_text(encoding="utf-8", errors="ignore")
        )
    except (OSError, tomllib.TOMLDecodeError):
        return ()
    if "build-system" not in data and "project" not in data:
        return ()
    optional = (data.get("project") or {}).get("optional-dependencies") or {}
    extras = [k for k in ("dev", "test", "tests") if k in optional]
    if extras:
        return ("pip", "install", "-e", f".[{','.join(extras)}]")
    return ("pip", "install", "-e", ".")


def _python_install_cmd(root: Path) -> tuple[str, ...]:
    req_args: list[str] = []
    if (root / "requirements.txt").is_file():
        req_args.extend(["-r", "requirements.txt"])
        for extra in ("requirements-dev.txt", "requirements-test.txt"):
            if (root / extra).is_file():
                req_args.extend(["-r", extra])
        return ("pip", "install", *req_args)

    nested_order = (
        "requirements/dev.txt",
        "requirements/test.txt",
        "requirements/local.txt",
        "requirements/base.txt",
        "requirements/prod.txt",
    )
    for rel in nested_order:
        candidate = root / rel
        if candidate.is_file():
            req_args.extend(["-r", rel])
            text = candidate.read_text(encoding="utf-8", errors="ignore")
            base_file = root / "requirements/base.txt"
            if (
                rel != "requirements/base.txt"
                and base_file.is_file()
                and "base.txt" not in text
            ):
                req_args.extend(["-r", "requirements/base.txt"])
            return ("pip", "install", *req_args)

    for extra in ("requirements-dev.txt", "requirements-test.txt"):
        if (root / extra).is_file():
            return ("pip", "install", "-r", extra)

    pyproject = root / "pyproject.toml"
    if pyproject.is_file():
        cmd = _pyproject_install_cmd(pyproject)
        if cmd:
            return cmd

    if (root / "setup.py").is_file():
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
        settings_env = _scan_settings_env(root)
        django_env = {
            **settings_env,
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
            target_supported=uses_pytest,
            deps_mount="/opt/deps",
            cache_volume="autopr-pip-cache:/root/.cache/pip",
            subdir=subdir,
            test_framework="pytest" if uses_pytest else "django",
            generate_tests_supported=True,
        )

    if "fastapi" in deps_text:
        fastapi_env = {
            **_scan_settings_env(root),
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
            target_supported=True,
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
        test_ext=profile.test_ext,
    )


def _has_python_markers(work_root: Path) -> bool:
    markers = (
        "manage.py",
        "requirements.txt",
        "requirements/base.txt",
        "requirements/dev.txt",
        "pyproject.toml",
        "setup.py",
    )
    return any((work_root / name).is_file() for name in markers)


def _auto_detect_subdir(root: Path) -> str:
    if _has_python_markers(root) or (root / "package.json").is_file():
        return "."
    for sub in MONOREPO_PYTHON_DIRS:
        candidate = root / sub
        if candidate.is_dir() and _has_python_markers(candidate):
            return sub
    for sub in MONOREPO_NODE_DIRS:
        candidate = root / sub
        if candidate.is_dir() and (candidate / "package.json").is_file():
            return sub
    return "."


def detect_profile(repo_path: str | Path) -> RuntimeProfile:
    root = Path(repo_path).resolve()
    config = _read_autopr_config(root)
    if config.get("subdir"):
        subdir = _resolve_safe_subdir(root, config.get("subdir"))
    else:
        subdir = _auto_detect_subdir(root)
    work_root = root if subdir == "." else (root / subdir)

    forced_runtime = str(config.get("runtime") or "").strip().lower()
    pkg = _read_package_json(work_root)

    if forced_runtime == "node":
        base = _build_node_profile(work_root, pkg or {}, subdir=subdir)
    elif forced_runtime == "python":
        base = _build_python_profile(work_root, subdir=subdir)
    else:
        if pkg is not None and not _has_python_markers(work_root):
            base = _build_node_profile(work_root, pkg, subdir=subdir)
        else:
            base = _build_python_profile(work_root, subdir=subdir)

    return _apply_config_overrides(base, config)
