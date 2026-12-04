import hashlib
import hmac

from django.conf import settings


def verify_signature(payload, signature):
    if not signature:
        return False
    secret = settings.GITHUB_WEBHOOK_SECRET.encode()
    expected = (
        "sha256=" + hmac.new(secret, payload, hashlib.sha256).hexdigest()
    )
    return hmac.compare_digest(expected, signature)
