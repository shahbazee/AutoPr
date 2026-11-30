from cryptography.fernet import Fernet, InvalidToken
from django.conf import settings


class CryptoError(Exception):
    pass


def _get_fernet():
    return Fernet(settings.TOKEN_ENCRYPTION_KEY)


def encrypt_token(text):
    return _get_fernet().encrypt(text.encode()).decode()


def decrypt_token(value):
    try:
        return _get_fernet().decrypt(value.encode()).decode()
    except InvalidToken as exc:
        raise CryptoError("Could not decrypt the stored token") from exc
