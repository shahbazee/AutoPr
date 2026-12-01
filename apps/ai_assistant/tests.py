from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from rest_framework import status
from rest_framework.test import APIClient

User = get_user_model()


class AskAssistantViewTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.url = "/api/assistant/ask/"
        self.user = User.objects.create_user(username="rag_tester")

    def test_unauthenticated_request_is_rejected(self):
        response = self.client.post(
            self.url, {"question": "What is AutoPR?"}, format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    @override_settings(RAG_ENABLED=True)
    @patch("apps.ai_assistant.rag_service.ask")
    def test_authenticated_request_returns_answer(self, mock_ask):
        mock_ask.return_value = {
            "answer": "AutoPR is an AI GitHub developer agent.",
            "in_scope": True,
        }
        self.client.force_authenticate(user=self.user)
        response = self.client.post(
            self.url, {"question": "What is AutoPR?"}, format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            response.data,
            {
                "answer": "AutoPR is an AI GitHub developer agent.",
                "in_scope": True,
            },
        )
        mock_ask.assert_called_once_with("What is AutoPR?", history=[])
