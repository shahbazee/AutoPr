from cryptography.fernet import Fernet
from django.contrib.auth import get_user_model
from django.test import SimpleTestCase, override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.models import GitHubAccount
from apps.accounts.services.crypto import (
    CryptoError,
    decrypt_token,
    encrypt_token,
)

User = get_user_model()


class TokenCryptoTests(SimpleTestCase):
    def test_encrypt_decrypt_roundtrip_and_invalid_token(self):
        key = Fernet.generate_key()
        with override_settings(TOKEN_ENCRYPTION_KEY=key):
            cipher = encrypt_token("gho_secret_token")
            self.assertNotEqual(cipher, "gho_secret_token")
            self.assertEqual(decrypt_token(cipher), "gho_secret_token")
            with self.assertRaises(CryptoError):
                decrypt_token("not-a-valid-fernet-token")


class AccountsViewsTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(username="alice", password="x")

    def test_me_requires_authentication(self):
        res = self.client.get("/api/me/")
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_me_returns_github_connection_state(self):
        self.client.force_authenticate(user=self.user)
        res = self.client.get("/api/me/")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertFalse(res.data["github_connected"])
        self.assertIsNone(res.data["github_login"])

        GitHubAccount.objects.create(
            user=self.user,
            github_user_id=9001,
            github_login="alice-gh",
            access_token="enc",
        )
        res2 = self.client.get("/api/me/")
        self.assertTrue(res2.data["github_connected"])
        self.assertEqual(res2.data["github_login"], "alice-gh")

    def test_callback_rejects_missing_or_invalid_state(self):
        res = self.client.get("/api/auth/github/callback/?code=abc&state=bad")
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_disconnect_github_account(self):
        self.client.force_authenticate(user=self.user)
        missing = self.client.delete("/api/auth/github/disconnect/")
        self.assertEqual(missing.status_code, status.HTTP_404_NOT_FOUND)

        GitHubAccount.objects.create(
            user=self.user,
            github_user_id=9002,
            github_login="alice-gh",
            access_token="enc",
        )
        ok = self.client.delete("/api/auth/github/disconnect/")
        self.assertEqual(ok.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(GitHubAccount.objects.filter(user=self.user).exists())
