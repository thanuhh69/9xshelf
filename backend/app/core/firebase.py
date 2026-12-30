"""Firebase Admin SDK initialization and strict ID token verification (no dev bypass)."""

from dataclasses import dataclass
from typing import Optional

import firebase_admin
from firebase_admin import auth as firebase_auth
from firebase_admin import credentials

from app.core.config import settings

_firebase_initialized = False


@dataclass
class VerifiedIdentity:
    firebase_uid: str
    email: str
    full_name: str
    email_verified: bool
    avatar_url: Optional[str] = None


def init_firebase_app() -> bool:
    """Initialize Firebase Admin SDK once when valid credentials are configured."""
    global _firebase_initialized
    if _firebase_initialized or firebase_admin._apps:
        _firebase_initialized = True
        return True

    if settings.FIREBASE_CREDENTIALS_PATH:
        cred = credentials.Certificate(settings.FIREBASE_CREDENTIALS_PATH)
        firebase_admin.initialize_app(cred)
        _firebase_initialized = True
        return True

    if (
        settings.FIREBASE_PROJECT_ID
        and settings.FIREBASE_CLIENT_EMAIL
        and settings.FIREBASE_PRIVATE_KEY
    ):
        raw_key = settings.FIREBASE_PRIVATE_KEY.strip()
        if (raw_key.startswith('"') and raw_key.endswith('"')) or (
            raw_key.startswith("'") and raw_key.endswith("'")
        ):
            raw_key = raw_key[1:-1]
        private_key = raw_key.replace("\\n", "\n")
        try:
            cred = credentials.Certificate(
                {
                    "type": "service_account",
                    "project_id": settings.FIREBASE_PROJECT_ID.strip(),
                    "client_email": settings.FIREBASE_CLIENT_EMAIL.strip(),
                    "private_key": private_key,
                    "token_uri": "https://oauth2.googleapis.com/token",
                }
            )
            firebase_admin.initialize_app(cred)
        except Exception as exc:
            print(f"[firebase] Admin SDK initialization failed: {type(exc).__name__}: {exc}", flush=True)
            raise RuntimeError(
                f"Firebase Admin SDK credentials are invalid ({type(exc).__name__}). Check FIREBASE_PRIVATE_KEY on the server."
            ) from exc
        _firebase_initialized = True
        return True

    return False


def verify_id_token(token: str) -> VerifiedIdentity:
    """
    Strictly verify a Firebase ID token using Firebase Admin SDK.
    Dev/fallback tokens are never accepted; missing Firebase configuration fails closed.
    """
    if not token or token.startswith("dev:"):
        raise ValueError("Invalid Firebase authentication token.")

    if not init_firebase_app():
        raise RuntimeError(
            "Firebase Admin SDK is not configured. Add FIREBASE_CREDENTIALS_PATH or FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY to backend/.env."
        )

    decoded = firebase_auth.verify_id_token(token, check_revoked=False)
    uid = decoded.get("uid")
    email = (decoded.get("email") or "").strip().lower()
    if not uid or not email:
        raise ValueError("Firebase token missing required uid or email claim")

    return VerifiedIdentity(
        firebase_uid=uid,
        email=email,
        full_name=(decoded.get("name") or email.split("@")[0]).strip(),
        email_verified=bool(decoded.get("email_verified", False)),
        avatar_url=decoded.get("picture"),
    )
