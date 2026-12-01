import hashlib
import hmac
import json
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import SimpleTestCase, override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from apps.jobs.models import Job
from apps.pull_request.models import PRComment, PullRequest
from apps.pull_request.webhooks import verify_signature
from apps.repo.models import Repository

User = get_user_model()


def _sign(secret: str, body: bytes) -> str:
    digest = hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
    return f"sha256={digest}"


class WebhookSignatureTests(SimpleTestCase):
    def test_verify_signature_accepts_valid_and_rejects_invalid(self):
        payload = b'{"hello":"world"}'
        with override_settings(GITHUB_WEBHOOK_SECRET="whsec"):
            sig = _sign("whsec", payload)
            self.assertTrue(verify_signature(payload, sig))
            self.assertFalse(verify_signature(payload + b"!", sig))
            self.assertFalse(verify_signature(payload, "sha256=wrong"))


class PullRequestAndWebhookTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="dev1", email="dev1@example.com", password="x"
        )
        self.other = User.objects.create_user(
            username="dev2", email="dev2@example.com", password="x"
        )
        self.repo = Repository.objects.create(
            owner=self.user,
            github_id=2001,
            full_name="dev1/proj",
            default_branch="main",
            clone_url="https://github.com/dev1/proj.git",
            is_private=False,
        )
        self.job = Job.objects.create(
            user=self.user,
            repository=self.repo,
            task_text="Fix login",
            status=Job.Status.PR_OPENED,
        )
        self.pr = PullRequest.objects.create(
            job=self.job,
            repository=self.repo,
            github_pr_number=14,
            url="https://github.com/dev1/proj/pull/14",
            title="Fix login",
            body="body",
            head_branch="autopr/job-1-fix",
            base_branch="main",
            state=PullRequest.State.OPEN,
        )

    def test_pr_list_and_detail_enforce_ownership(self):
        self.client.force_authenticate(user=self.user)
        listed = self.client.get("/api/pull-requests/")
        self.assertEqual(listed.status_code, status.HTTP_200_OK)
        self.assertEqual(listed.data[0]["pr_number"], 14)
        self.assertEqual(listed.data[0]["status"], "open")

        self.client.force_authenticate(user=self.other)
        blocked = self.client.get(f"/api/pull-requests/{self.pr.id}/")
        self.assertEqual(blocked.status_code, status.HTTP_404_NOT_FOUND)

    @override_settings(GITHUB_WEBHOOK_SECRET="hook-secret")
    def test_webhook_rejects_bad_sig_and_queues_followup_job(self):
        payload = {
            "repository": {"full_name": "dev1/proj"},
            "issue": {"number": 14},
            "comment": {
                "id": 9991,
                "user": {"login": "dev1", "type": "User"},
                "body": "@autopr add error handling",
            },
        }
        raw = json.dumps(payload).encode()

        bad = self.client.post(
            "/api/webhooks/github/",
            data=raw,
            content_type="application/json",
            HTTP_X_HUB_SIGNATURE_256="sha256=invalid",
            HTTP_X_GITHUB_EVENT="issue_comment",
        )
        self.assertEqual(bad.status_code, status.HTTP_403_FORBIDDEN)

        with patch("apps.pull_request.views.process_job.delay") as mock_delay:
            ok = self.client.post(
                "/api/webhooks/github/",
                data=raw,
                content_type="application/json",
                HTTP_X_HUB_SIGNATURE_256=_sign("hook-secret", raw),
                HTTP_X_GITHUB_EVENT="issue_comment",
            )
        self.assertEqual(ok.status_code, status.HTTP_200_OK)
        self.assertTrue(
            PRComment.objects.filter(github_comment_id=9991).exists()
        )
        followup = Job.objects.get(parent_job=self.job)
        self.assertEqual(followup.task_text, "add error handling")
        mock_delay.assert_called_once_with(followup.id)
