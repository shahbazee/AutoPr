from django.conf import settings
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle
from rest_framework.views import APIView


class AssistantUserThrottle(UserRateThrottle):
    rate = "30/minute"


class AskAssistantView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_classes = [AssistantUserThrottle]

    def post(self, request):
        if not settings.RAG_ENABLED:
            return Response(
                {"detail": "AutoPR assistant is currently disabled."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        question = (request.data.get("question") or "").strip()
        if not question:
            return Response(
                {"detail": "question is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if len(question) > 500:
            return Response(
                {"detail": "question must be 500 characters or fewer."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        raw_history = request.data.get("history") or []
        if not isinstance(raw_history, list):
            return Response(
                {"detail": "history must be a list."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        from .rag_service import ask

        try:
            result = ask(question, history=raw_history)
        except Exception:
            return Response(
                {"detail": "Assistant could not process the request."},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        return Response(result, status=status.HTTP_200_OK)
