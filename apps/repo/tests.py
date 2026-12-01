from unittest.mock import patch

from cryptography.fernet import Fernet
from django.contrib.auth import get_user_model
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.models import GitHubAccount
from apps.accounts.services.crypto import encrypt_token
from apps.repo.models import Repository

User = get_user_model()


class RepoViewsTests(APITestCase):
    def setUp(self):
        self.owner = User.objects.create_user(
            username="owner", email="owner@example.com", password="x"
        )
        self.other = User.objects.create_user(
            username="other", email="other@example.com", password="x"
        )
        self.repo = Repository.objects.create(
            owner=self.owner,
            github_id=1001,
            full_name="owner/app",
            default_branch="main",
            clone_url="https://github.com/owner/app.git",
            is_private=False,
            is_active=True,
        )
        self.other_repo = Repository.objects.create(
            owner=self.other,
            github_id=1002,
            full_name="other/secret",
            default_branch="main",
            clone_url="https://github.com/other/secret.git",
            is_private=True,
            is_active=True,
        )

    def test_repo_list_requires_auth_and_isolates_by_owner(self):
        unauth = self.client.get("/api/repos/")
        self.assertEqual(unauth.status_code, status.HTTP_401_UNAUTHORIZED)

        self.client.force_authenticate(user=self.owner)
        res = self.client.get("/api/repos/")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        names = [item["full_name"] for item in res.data]
        self.assertEqual(names, ["owner/app"])

    def test_repo_patch_toggles_and_validates_is_active(self):
        self.client.force_authenticate(user=self.owner)
        bad = self.client.patch(
            f"/api/repos/{self.repo.id}/",
            {"is_active": "yes"},
            format="json",
        )
        self.assertEqual(bad.status_code, status.HTTP_400_BAD_REQUEST)

        off = self.client.patch(
            f"/api/repos/{self.repo.id}/",
            {"is_active": False},
            format="json",
        )
        self.assertEqual(off.status_code, status.HTTP_200_OK)
        self.assertFalse(off.data["is_active"])

        forbidden = self.client.patch(
            f"/api/repos/{self.other_repo.id}/",
            {"is_active": False},
            format="json",
        )
        self.assertEqual(forbidden.status_code, status.HTTP_404_NOT_FOUND)

    def test_repo_issues_requires_github_and_fetches_when_connected(self):
        self.client.force_authenticate(user=self.owner)
        no_gh = self.client.get(f"/api/repos/{self.repo.id}/issues/")
        self.assertEqual(no_gh.status_code, status.HTTP_400_BAD_REQUEST)

        key = Fernet.generate_key()
        with override_settings(TOKEN_ENCRYPTION_KEY=key):
            GitHubAccount.objects.create(
                user=self.owner,
                github_user_id=501,
                github_login="owner",
                access_token=encrypt_token("gho_tok"),
            )
            with patch(
                "apps.repo.views.fetch_repo_issues",
                return_value=[{"number": 1, "title": "Bug"}],
            ) as mock_fetch:
                ok = self.client.get(f"/api/repos/{self.repo.id}/issues/")
            self.assertEqual(ok.status_code, status.HTTP_200_OK)
            self.assertEqual(ok.data[0]["title"], "Bug")
            mock_fetch.assert_called_once_with("gho_tok", "owner/app")
