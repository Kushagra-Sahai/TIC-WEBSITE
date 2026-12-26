from datetime import datetime, timedelta, timezone
import hashlib
import secrets
import jwt
from pwdlib import PasswordHash
from ..config import settings

password_hash = PasswordHash.recommended()


def hash_password(password: str) -> str:
    return password_hash.hash(password)


def verify_password(password: str, encoded: str) -> bool:
    try:
        return password_hash.verify(password, encoded)
    except Exception:
        return False


def issue_token(subject: str, role: str, token_type: str, lifetime: timedelta, jti: str | None = None) -> tuple[str, datetime, str]:
    if not settings.jwt_secret:
        raise RuntimeError("JWT_SECRET must be configured")
    now = datetime.now(timezone.utc)
    token_id = jti or secrets.token_urlsafe(24)
    expires = now + lifetime
    token = jwt.encode({"sub": subject, "role": role, "type": token_type, "jti": token_id,
                        "iss": settings.jwt_issuer, "iat": now, "exp": expires}, settings.jwt_secret, algorithm="HS256")
    digest = hashlib.sha256(token_id.encode()).hexdigest()
    return token, expires, digest


def decode_token(token: str, expected_type: str) -> dict:
    payload = jwt.decode(token, settings.jwt_secret, algorithms=["HS256"], issuer=settings.jwt_issuer)
    if payload.get("type") != expected_type:
        raise jwt.InvalidTokenError("wrong token type")
    return payload
