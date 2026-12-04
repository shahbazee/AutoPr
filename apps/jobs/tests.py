import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from apps.jobs.errors import (
    format_job_failure,
    format_test_failure_summary,
)
from apps.jobs.groq_client import (
    TEST_PROMPT_SPECS,
    extract_edits,
    extract_test_code,
)
from apps.jobs.patch import apply_edits
from apps.jobs.profiles import detect_profile
from apps.jobs.retrieval import find_relevant_files
from apps.jobs.tasks import _only_generated_tests_failed
from apps.pull_request.webhooks import verify_signature


class ErrorSummaryTests(unittest.TestCase):
    def test_captures_pytest_failed_reason(self):
        output = (
            "E   Failed: async def functions are not natively supported.\n"
            "FAILED test_autopr_job_102.py::test_async - Faile...\n"
            "3 failed, 6 passed, 3 warnings in 0.12s\n"
        )
        summary = format_test_failure_summary(output, max_chars=500)
        self.assertIn("3 failed, 6 passed, 3 warnings", summary)
        self.assertIn(
            "async def functions are not natively supported", summary
        )

    def test_captures_node_err_assertion(self):
        output = (
            "not ok 1 - token refill\n"
            "  AssertionError [ERR_ASSERTION]: Expected 2 to equal 3\n"
        )
        summary = format_test_failure_summary(output, max_chars=500)
        self.assertIn("AssertionError [ERR_ASSERTION]", summary)

    def test_format_job_failure_tests_prefix(self):
        event_msg, summary = format_job_failure(
            "Tests failed:\n1 failed, 2 passed\nFAILED test_x.py::test_a\n",
            attempts=2,
        )
        self.assertIn("Tests failed after 2 attempt(s)", event_msg)
        self.assertIn("test_x.py::test_a", summary)


class TaskHelpersTests(unittest.TestCase):
    def test_only_generated_tests_failed_across_runners(self):
        pytest_out = "FAILED test_autopr_job_5.py::test_one - err\n"
        self.assertTrue(
            _only_generated_tests_failed(pytest_out, "test_autopr_job_5")
        )
        django_out = "FAIL: test_one (test_autopr_job_5.MyTests)\n"
        self.assertTrue(
            _only_generated_tests_failed(django_out, "test_autopr_job_5")
        )
        vitest_out = "  FAIL  test_autopr_job_5.test.jsx > renders\n"
        self.assertTrue(
            _only_generated_tests_failed(vitest_out, "test_autopr_job_5")
        )
        mixed_out = (
            "FAILED test_autopr_job_5.py::test_one - err\n"
            "FAILED test_existing.py::test_two - err\n"
        )
        self.assertFalse(
            _only_generated_tests_failed(mixed_out, "test_autopr_job_5")
        )


class GroqClientTests(unittest.TestCase):
    def test_pytest_prompt_avoids_undeclared_asyncio_plugin(self):
        prompt = TEST_PROMPT_SPECS["pytest"][0]
        self.assertIn("pytest-asyncio", prompt)
        self.assertIn("asyncio.run", prompt)

    def test_extract_edits_and_test_code(self):
        edits = extract_edits(
            '```json\n{"edits": [{"path": "a.py", "action": "create", '
            '"content": "x = 1"}]}\n```'
        )
        self.assertEqual(len(edits), 1)
        py_code = extract_test_code(
            "```python\ndef test_ok():\n    assert 1 == 1\n```",
            runtime="python",
        )
        self.assertIn("def test_ok():", py_code)
        js_code = extract_test_code(
            "test('ok', () => { expect(1).toBe(1); });",
            runtime="node",
        )
        self.assertIn("expect(1)", js_code)


class ProfileDetectionTests(unittest.TestCase):
    def test_detects_python_fastapi_django(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "requirements.txt").write_text(
                "fastapi\npydantic\n", encoding="utf-8"
            )
            prof = detect_profile(root)
            self.assertEqual(prof.name, "fastapi")
            self.assertEqual(prof.test_framework, "pytest")

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "manage.py").write_text("# django", encoding="utf-8")
            prof = detect_profile(root)
            self.assertEqual(prof.name, "django")
            self.assertEqual(prof.test_framework, "django")

    def test_detects_react_jest_even_without_test_script(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "package.json").write_text(
                '{"dependencies": {"react": "^19.0.0"}, '
                '"devDependencies": {"jest": "^29.0.0"}}',
                encoding="utf-8",
            )
            prof = detect_profile(root)
            self.assertEqual(prof.name, "react")
            self.assertEqual(prof.test_framework, "jest")
            self.assertTrue(prof.generate_tests_supported)
            self.assertEqual(prof.test_cmd, ("npx", "--no-install", "jest"))


class RetrievalAndPatchTests(unittest.TestCase):
    def test_find_relevant_files_keeps_manifest(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "package.json").write_text(
                '{"type": "module"}', encoding="utf-8"
            )
            for idx in range(12):
                (root / f"widget_{idx}.js").write_text(
                    "export const widget = 1;\n", encoding="utf-8"
                )
            files = find_relevant_files(
                root, "Update widget logic across files", limit=10
            )
            paths = [f["path"] for f in files]
            self.assertIn("package.json", paths)

    def test_apply_edits_guards_null_replace_and_traversal(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "app.py").write_text("x = 1\n", encoding="utf-8")
            with self.assertRaises(ValueError):
                apply_edits(
                    root,
                    [
                        {
                            "path": "app.py",
                            "action": "replace",
                            "old_code": "x = 1",
                            "new_code": None,
                        }
                    ],
                )
            with self.assertRaises(ValueError):
                apply_edits(
                    root,
                    [
                        {
                            "path": "../escape.py",
                            "action": "create",
                            "content": "x = 1",
                        }
                    ],
                )


class WebhookSignatureTests(unittest.TestCase):
    def test_verify_signature_handles_empty_or_none(self):
        with patch("apps.pull_request.webhooks.settings") as mock_settings:
            mock_settings.GITHUB_WEBHOOK_SECRET = "topsecret"
            self.assertFalse(verify_signature(b"{}", None))
            self.assertFalse(verify_signature(b"{}", ""))
