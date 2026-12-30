"""Storage service: Supabase Storage (private/public buckets) + secure signed local fallback for dev/test."""

import hashlib
import hmac
import time
import uuid
from pathlib import Path
from typing import Optional
from urllib.parse import urlencode

from fastapi import HTTPException, UploadFile, status

from app.core.config import settings

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}
ALLOWED_PDF_TYPES = {"application/pdf"}
MAX_IMAGE_BYTES = 5 * 1024 * 1024  # 5 MB
MAX_PDF_BYTES = 50 * 1024 * 1024  # 50 MB


def _has_supabase() -> bool:
    return bool(settings.SUPABASE_URL and settings.SUPABASE_SERVICE_ROLE_KEY)


def _get_supabase_client():
    from supabase import create_client

    return create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_ROLE_KEY)


def _sanitize_ext(filename: Optional[str], fallback: str) -> str:
    if not filename or "." not in filename:
        return fallback
    ext = filename.rsplit(".", 1)[-1].lower()
    if ext.isalnum() and len(ext) <= 6:
        return ext
    return fallback


async def validate_and_read_upload(
    file: UploadFile,
    *,
    allowed_types: set[str],
    max_bytes: int,
) -> tuple[bytes, str]:
    content_type = (file.content_type or "").lower().strip()
    if content_type not in allowed_types:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file type '{content_type}'. Allowed: {', '.join(sorted(allowed_types))}.",
        )
    data = await file.read()
    if not data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if len(data) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum size of {max_bytes // (1024 * 1024)} MB.",
        )
    if content_type == "application/pdf" and not data.startswith(b"%PDF"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid PDF header. Please upload a genuine PDF file.",
        )
    return data, content_type


def upload_bytes(
    *,
    data: bytes,
    content_type: str,
    folder: str,
    original_filename: Optional[str],
    is_private: bool,
) -> tuple[str, Optional[str]]:
    """
    Upload bytes to Supabase Storage (or local_storage in dev/test when Supabase isn't configured).
    Returns (storage_path, public_url_or_None). Private objects NEVER return a permanent public URL.
    """
    default_ext = "pdf" if content_type == "application/pdf" else "png"
    ext = _sanitize_ext(original_filename, default_ext)
    object_path = f"{folder.strip('/')}/{uuid.uuid4().hex}.{ext}"

    if _has_supabase():
        try:
            client = _get_supabase_client()
            bucket = settings.SUPABASE_PRIVATE_BUCKET if is_private else settings.SUPABASE_PUBLIC_BUCKET
            client.storage.from_(bucket).upload(
                path=object_path,
                file=data,
                file_options={"content-type": content_type, "upsert": "false"},
            )
            if is_private:
                return object_path, None
            public_url = client.storage.from_(bucket).get_public_url(object_path)
            if isinstance(public_url, str):
                public_url = public_url.rstrip("?")
            return object_path, public_url
        except Exception as exc:
            print(f"[storage] Supabase upload failed (bucket={settings.SUPABASE_PRIVATE_BUCKET if is_private else settings.SUPABASE_PUBLIC_BUCKET}): {type(exc).__name__}: {exc}", flush=True)
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=(
                    f"Storage upload failed ({type(exc).__name__}). "
                    f"Verify Supabase buckets ('{settings.SUPABASE_PUBLIC_BUCKET}', '{settings.SUPABASE_PRIVATE_BUCKET}') and SUPABASE_SERVICE_ROLE_KEY."
                ),
            ) from exc

    # Local dev/test filesystem storage (never used when Supabase is configured)
    bucket_dir = "private" if is_private else "public"
    full_path = Path(settings.LOCAL_STORAGE_DIR).resolve() / bucket_dir / object_path
    full_path.parent.mkdir(parents=True, exist_ok=True)
    full_path.write_bytes(data)

    if is_private:
        return object_path, None
    return object_path, f"{settings.API_V1_PREFIX}/storage/public/{object_path}"


def sign_local_token(object_path: str, expires_at: int, purpose: str) -> str:
    payload = f"{purpose}:{object_path}:{expires_at}".encode("utf-8")
    return hmac.new(
        settings.LOCAL_SIGNING_SECRET.encode("utf-8"), payload, hashlib.sha256
    ).hexdigest()


def verify_local_token(object_path: str, expires_at: int, purpose: str, sig: str) -> bool:
    if int(time.time()) > expires_at:
        return False
    expected = sign_local_token(object_path, expires_at, purpose)
    return hmac.compare_digest(expected, sig)


def create_short_lived_signed_url(
    object_path: str,
    *,
    purpose: str = "reader",
    expires_in: Optional[int] = None,
    download_filename: Optional[str] = None,
) -> tuple[str, int]:
    """
    Create a short-lived signed URL for a private bucket object (original PDF or payment screenshot).
    Never exposes a permanent URL.
    """
    ttl = expires_in or settings.SIGNED_URL_TTL_SECONDS

    if _has_supabase():
        client = _get_supabase_client()
        options = {"download": download_filename} if download_filename else {}
        res = client.storage.from_(settings.SUPABASE_PRIVATE_BUCKET).create_signed_url(
            object_path, ttl, options=options
        )
        signed = res.get("signedURL") or res.get("signedUrl")
        if not signed:
            raise RuntimeError("Supabase Storage failed to generate signed URL")
        return signed, ttl

    expires_at = int(time.time()) + ttl
    sig = sign_local_token(object_path, expires_at, purpose)
    params = {"exp": str(expires_at), "purpose": purpose, "sig": sig}
    if download_filename:
        params["download"] = download_filename
    url = f"{settings.API_V1_PREFIX}/storage/signed/{object_path}?{urlencode(params)}"
    return url, ttl


def resolve_local_storage_path(bucket_dir: str, object_path: str) -> Path:
    base = (Path(settings.LOCAL_STORAGE_DIR).resolve() / bucket_dir).resolve()
    target = (base / object_path).resolve()
    if not str(target).startswith(str(base)):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid storage path")
    if not target.exists() or not target.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found")
    return target
