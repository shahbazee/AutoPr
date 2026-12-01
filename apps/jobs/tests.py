import json
import subprocess
import tempfile
from pathlib import Path
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import SimpleTestCase, TestCase

from apps.jobs.groq_client import (
    build_edit_system_prompt,
    build_test_prompt,
    build_test_system_prompt,
    extract_test_code,
)
from apps.jobs.models import Job
from apps.jobs.patch import reset_repo
from apps.jobs.profiles import detect_profile, temp_test_relpath
from apps.jobs.retrieval import CODE_EXTS
from apps.jobs.sandbox import (
    cleanup_environment,
    deps_volume_name,
    run_tests,
    setup_environment,
)
from apps.jobs.serializers import JobCreateSerializer, JobSerializer
from apps.jobs.services import _cleanup_temp_artifacts
from apps.repo.models import Repository


class ProfileDetectionTests(SimpleTestCase):
    def test_detects_plain_python_fallback(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "app.py").write_text("x = 1\n", encoding="utf-8")
            profile = detect_profile(root)
            self.assertEqual(profile.name, "python")
            self.assertEqual(profile.runtime, "python")
            self.assertEqual(profile.install_cmd, ())
            self.assertEqual(profile.test_framework, "pytest")
            self.assertTrue(profile.target_supported)

    def test_detects_django_profile_settings_and_noinput(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "manage.py").write_text(
                "import os\n"
                'os.environ.setdefault("DJANGO_SETTINGS_MODULE", '
                '"myproj.settings")\n',
                encoding="utf-8",
            )
            (root / "requirements.txt").write_text(
                "Django==5.1\n", encoding="utf-8"
            )
            profile = detect_profile(root)
            self.assertEqual(profile.name, "django")
            self.assertEqual(profile.test_framework, "django")
            self.assertEqual(
                profile.test_cmd,
                ("python", "manage.py", "test", "--noinput"),
            )
            self.assertEqual(
                profile.env.get("DJANGO_SETTINGS_MODULE"),
                "myproj.settings",
            )
            self.assertEqual(
                profile.env.get("DATABASE_URL"),
                "sqlite:////tmp/autopr_test.sqlite3",
            )
            self.assertEqual(
                temp_test_relpath(profile, 7), "test_autopr_job_7.py"
            )

    def test_detects_fastapi_and_example_env(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "requirements.txt").write_text(
                "fastapi==0.115.0\n", encoding="utf-8"
            )
            (root / ".env.example").write_text(
                "# comment\nAPI_KEY=demo-key\nPORT=8000\n",
                encoding="utf-8",
            )
            profile = detect_profile(root)
            self.assertEqual(profile.name, "fastapi")
            self.assertEqual(profile.env.get("API_KEY"), "demo-key")
            self.assertEqual(profile.env.get("PORT"), "8000")

    def test_detects_react_vitest_and_jest_profiles(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            vite_dir = root / "vite_app"
            vite_dir.mkdir()
            (vite_dir / "package.json").write_text(
                json.dumps(
                    {
                        "dependencies": {"react": "^18.2.0"},
                        "devDependencies": {"vitest": "^2.0.0"},
                    }
                ),
                encoding="utf-8",
            )
            vite_profile = detect_profile(vite_dir)
            self.assertEqual(vite_profile.name, "react")
            self.assertEqual(vite_profile.test_framework, "vitest")
            self.assertTrue(vite_profile.generate_tests_supported)
            self.assertEqual(
                vite_profile.test_cmd,
                ("npx", "--no-install", "vitest", "run"),
            )
            self.assertEqual(
                vite_profile.install_cmd,
                ("npm", "install", "--no-package-lock"),
            )
            self.assertEqual(
                temp_test_relpath(vite_profile, 3), "test_autopr_job_3.test.js"
            )

            jest_dir = root / "jest_app"
            jest_dir.mkdir()
            (jest_dir / "package-lock.json").write_text("{}", encoding="utf-8")
            (jest_dir / "package.json").write_text(
                json.dumps(
                    {
                        "dependencies": {"react": "^18.2.0"},
                        "devDependencies": {"jest": "^29.0.0"},
                        "scripts": {"test": "jest"},
                    }
                ),
                encoding="utf-8",
            )
            jest_profile = detect_profile(jest_dir)
            self.assertEqual(jest_profile.test_framework, "jest")
            self.assertEqual(jest_profile.install_cmd, ("npm", "ci"))
            self.assertEqual(
                jest_profile.test_cmd,
                ("npm", "test", "--", "--watchAll=false"),
            )

    def test_autopr_yml_overrides_and_safety_bounds(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            sub = root / "frontend"
            sub.mkdir()
            (sub / "package.json").write_text(
                json.dumps(
                    {
                        "dependencies": {"react": "^18.2.0"},
                        "devDependencies": {"vitest": "^2.0.0"},
                    }
                ),
                encoding="utf-8",
            )
            (root / ".autopr.yml").write_text(
                "subdir: frontend\n"
                "install: npm install --legacy-peer-deps\n"
                "test: npx --no-install vitest run --reporter=dot\n"
                "memory: 64g\n"
                "timeout: 9999\n"
                "env:\n"
                "  CUSTOM_FLAG: enabled\n",
                encoding="utf-8",
            )
            profile = detect_profile(root)
            self.assertEqual(profile.subdir, "frontend")
            self.assertEqual(profile.deps_mount, "/app/frontend/node_modules")
            self.assertEqual(
                profile.install_cmd,
                ("npm", "install", "--legacy-peer-deps"),
            )
            self.assertEqual(
                profile.test_cmd,
                ("npx", "--no-install", "vitest", "run", "--reporter=dot"),
            )
            self.assertEqual(profile.memory, "1g")
            self.assertEqual(profile.timeout, 600)
            self.assertEqual(profile.env.get("CUSTOM_FLAG"), "enabled")
            self.assertFalse(profile.generate_tests_supported)

    def test_autopr_yml_blocks_subdir_traversal(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / ".autopr.yml").write_text(
                "subdir: ../outside\n", encoding="utf-8"
            )
            profile = detect_profile(root)
            self.assertEqual(profile.subdir, ".")


class PromptAndRetrievalTests(SimpleTestCase):
    def test_prompts_adapt_to_profile(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "package.json").write_text(
                json.dumps(
                    {
                        "dependencies": {"react": "^18.2.0"},
                        "devDependencies": {"vitest": "^2.0.0"},
                    }
                ),
                encoding="utf-8",
            )
            profile = detect_profile(root)
            edit_sys = build_edit_system_prompt(profile)
            test_sys = build_test_system_prompt(profile)
            test_user = build_test_prompt(
                "Fix button label",
                [{"path": "src/App.jsx", "content": "export default 1"}],
                profile=profile,
                test_relpath="test_autopr_job_4.test.js",
            )
            self.assertIn("React", edit_sys)
            self.assertIn("Vitest", test_sys)
            self.assertIn("test_autopr_job_4.test.js", test_user)

    def test_extract_test_code_supports_python_and_node(self):
        js_code = extract_test_code(
            "```js\nimport { describe, it, expect } from 'vitest';\n"
            "describe('sum', () => { it('works', () => "
            "{ expect(1 + 1).toBe(2); }); });\n```",
            runtime="node",
        )
        self.assertIn("expect(1 + 1).toBe(2)", js_code)

        with self.assertRaises(ValueError):
            extract_test_code("console.log('not a test');", runtime="node")

        py_code = extract_test_code(
            "```python\ndef test_ok():\n    assert 1 == 1\n```",
            runtime="python",
        )
        self.assertIn("def test_ok():", py_code)

    def test_retrieval_supports_web_and_config_extensions(self):
        for ext in (".vue", ".mjs", ".cjs", ".toml", ".yaml", ".yml"):
            self.assertIn(ext, CODE_EXTS)


class SandboxCommandsTests(SimpleTestCase):
    def test_setup_skips_when_no_install_cmd(self):
        with tempfile.TemporaryDirectory() as tmp:
            profile = detect_profile(tmp)
            res = setup_environment(tmp, profile, deps_volume_name(12))
            self.assertTrue(res["installed"])
            self.assertTrue(res["skipped"])

    @patch("apps.jobs.sandbox.subprocess.run")
    def test_setup_python_installs_with_bridge_and_venv(self, mock_run):
        mock_run.return_value = subprocess.CompletedProcess(
            args=[], returncode=0, stdout="ok", stderr=""
        )
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "requirements.txt").write_text(
                "fastapi==0.115.0\n", encoding="utf-8"
            )
            profile = detect_profile(root)
            res = setup_environment(root, profile, "autopr-deps-job-5")
            self.assertTrue(res["installed"])
            cmd = mock_run.call_args[0][0]
            self.assertIn("--network=bridge", cmd)
            self.assertIn("PIP_DEFAULT_TIMEOUT=60", cmd)
            self.assertIn("autopr-deps-job-5:/opt/deps", cmd)
            self.assertIn("autopr-pip-cache:/root/.cache/pip", cmd)
            self.assertIn("/opt/deps/venv", cmd[-1])

    @patch("apps.jobs.sandbox.subprocess.run")
    def test_run_tests_uses_subdir_workdir_and_network_none(self, mock_run):
        mock_run.return_value = subprocess.CompletedProcess(
            args=[], returncode=0, stdout="ok", stderr=""
        )
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            sub = root / "web"
            sub.mkdir()
            (sub / "package.json").write_text(
                json.dumps(
                    {
                        "dependencies": {"vue": "^3.0.0"},
                        "devDependencies": {"vitest": "^2.0.0"},
                    }
                ),
                encoding="utf-8",
            )
            (root / ".autopr.yml").write_text(
                "subdir: web\n", encoding="utf-8"
            )
            profile = detect_profile(root)
            res = run_tests(root, profile=profile, volume_name="vol-web")
            self.assertTrue(res["passed"])
            cmd = mock_run.call_args[0][0]
            self.assertIn("--network=none", cmd)
            self.assertIn("/app/web", cmd)
            self.assertIn("vol-web:/app/web/node_modules", cmd)

    @patch("apps.jobs.sandbox.subprocess.run")
    def test_cleanup_environment_removes_volume(self, mock_run):
        cleanup_environment("autopr-deps-job-7")
        cmd = mock_run.call_args[0][0]
        self.assertEqual(
            cmd, ["docker", "volume", "rm", "-f", "autopr-deps-job-7"]
        )


class CleanupAndSerializerTests(SimpleTestCase):
    @patch("apps.jobs.patch.subprocess.run")
    def test_reset_repo_preserves_dep_dirs(self, mock_run):
        mock_run.return_value = subprocess.CompletedProcess(
            args=[], returncode=0, stdout="", stderr=""
        )
        reset_repo("C:/tmp/repo")
        commands = [call[0][0] for call in mock_run.call_args_list]
        self.assertIn(
            ["git", "clean", "-fd", "-e", "node_modules", "-e", ".venv"],
            commands,
        )

    def test_cleanup_removes_js_and_py_temp_tests_and_empty_mounts(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            sub = root / "frontend"
            sub.mkdir()
            (sub / "node_modules").mkdir()
            (root / ".venv").mkdir()
            vitest_cache = root / ".vitest"
            vitest_cache.mkdir()
            (vitest_cache / "cache.json").write_text("{}", encoding="utf-8")
            js_test = sub / "test_autopr_job_42.test.js"
            js_test.write_text("test('x', () => {});", encoding="utf-8")
            tests_dir = root / "tests"
            tests_dir.mkdir()
            py_test = tests_dir / "test_autopr_job_42.py"
            py_test.write_text("def test_x(): pass\n", encoding="utf-8")

            src = sub / "src"
            src.mkdir()
            (src / "index.js").write_text("x", encoding="utf-8")

            _cleanup_temp_artifacts(root, job_id=42)
            self.assertFalse((sub / "node_modules").exists())
            self.assertFalse((root / ".venv").exists())
            self.assertFalse(vitest_cache.exists())
            self.assertFalse(js_test.exists())
            self.assertFalse(py_test.exists())
            self.assertFalse(tests_dir.exists())
            self.assertTrue((src / "index.js").exists())


class JobSerializerTests(TestCase):
    def test_job_serializer_exposes_runtime_profile(self):
        user = get_user_model().objects.create_user(
            username="dev", password="x"
        )
        repo = Repository.objects.create(
            owner=user,
            github_id=101,
            full_name="dev/demo",
            default_branch="main",
            clone_url="https://github.com/dev/demo.git",
            is_private=False,
        )
        job = Job.objects.create(
            user=user,
            repository=repo,
            task_text="Fix endpoint",
            runtime_profile="django",
        )
        self.assertEqual(JobSerializer(job).data["runtime_profile"], "django")
        create_ser = JobCreateSerializer(
            data={
                "repository": repo.id,
                "task_text": "Fix bug",
                "runtime_profile": "override-ignored",
            }
        )
        self.assertTrue(create_ser.is_valid(), create_ser.errors)
        self.assertNotIn("runtime_profile", create_ser.validated_data)
