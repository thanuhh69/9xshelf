"""Storage service: Supabase Storage REST API (private/public buckets) + secure signed local fallback for dev/test."""

import hashlib
import hmac
import time
import uuid
from pathlib import Path
from typing import Optional
from urllib.parse import quote, urlencode

import httpx
from fastapi import HTTPException, UploadFile, status

from app.core.config import settings

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}
ALLOWED_PDF_TYPES = {"application/pdf"}
MAX_IMAGE_BYTES = 5 * 1024 * 1024  # 5 MB
MAX_PDF_BYTES = 50 * 1024 * 1024  # 50 MB


def _has_supabase() -> bool:
    return bool(settings.SUPABASE_URL and settings.SUPABASE_SERVICE_ROLE_KEY)


def _supabase_base_url() -> str:
    return settings.SUPABASE_URL.strip().rstrip("/")


def _supabase_headers(content_type: Optional[str] = None) -> dict[str, str]:
    """
    Build headers compatible with BOTH legacy Supabase service_role JWTs (eyJ...)
    and new Supabase secret API keys (sb_secret_...).
    Supabase Storage parses `Authorization: Bearer <token>` strictly as a Compact JWS (JWT),
    so non-JWT `sb_secret_...` keys must be sent ONLY via the `apikey` header.
    """
    key = settings.SUPABASE_SERVICE_ROLE_KEY.strip()
    headers = {
        "apikey": key,
    }
    if key.count(".") == 2:
        headers["Authorization"] = f"Bearer {key}"
    if content_type:
        headers["Content-Type"] = content_type
    return headers


def _ensure_supabase_bucket(bucket: str, is_public: bool) -> None:
    """Create the bucket if it doesn't exist yet (idempotent)."""
    url = f"{_supabase_base_url()}/storage/v1/bucket"
    try:
        httpx.post(
            url,
            headers=_supabase_headers("application/json"),
            json={"id": bucket, "name": bucket, "public": is_public},
            timeout=15.0,
        )
    except Exception:
        pass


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
    # Handle browsers that send image/jpg or application/octet-stream with a valid extension
    if content_type == "image/jpg":
        content_type = "image/jpeg"
    elif content_type in {"", "application/octet-stream"} and file.filename:
        ext = _sanitize_ext(file.filename, "")
        ext_map = {
            "pdf": "application/pdf",
            "png": "image/png",
            "jpg": "image/jpeg",
            "jpeg": "image/jpeg",
            "webp": "image/webp",
        }
        content_type = ext_map.get(ext, content_type)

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
    Upload bytes directly to Supabase Storage REST API (or local_storage in dev/test when Supabase isn't configured).
    Returns (storage_path, public_url_or_None). Private objects NEVER return a permanent public URL.
    """
    default_ext = "pdf" if content_type == "application/pdf" else "png"
    ext = _sanitize_ext(original_filename, default_ext)
    object_path = f"{folder.strip('/')}/{uuid.uuid4().hex}.{ext}"

    if _has_supabase():
        bucket = settings.SUPABASE_PRIVATE_BUCKET if is_private else settings.SUPABASE_PUBLIC_BUCKET
        base = _supabase_base_url()
        encoded_path = quote(object_path, safe="/")
        upload_url = f"{base}/storage/v1/object/{bucket}/{encoded_path}"
        headers = {
            **_supabase_headers(content_type),
            "x-upsert": "true",
        }
        try:
            resp = httpx.post(upload_url, headers=headers, content=data, timeout=60.0)
            if resp.status_code in {400, 404} and "not found" in resp.text.lower():
                _ensure_supabase_bucket(bucket, is_public=not is_private)
                resp = httpx.post(upload_url, headers=headers, content=data, timeout=60.0)
            if resp.status_code >= 400:
                print(
                    f"[storage] Supabase upload error {resp.status_code} (bucket={bucket}): {resp.text[:300]}",
                    flush=True,
                )
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    detail=f"Supabase Storage upload failed ({resp.status_code}): {resp.text[:180]}",
                )
        except HTTPException:
            raise
        except Exception as exc:
            print(f"[storage] Supabase upload exception (bucket={bucket}): {type(exc).__name__}: {exc}", flush=True)
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Could not connect to Supabase Storage ({type(exc).__name__}). Please try again.",
            ) from exc

        if is_private:
            return object_path, None
        public_url = f"{base}/storage/v1/object/public/{bucket}/{encoded_path}"
        return object_path, public_url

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
        base = _supabase_base_url()
        bucket = settings.SUPABASE_PRIVATE_BUCKET
        encoded_path = quote(object_path, safe="/")
        sign_url = f"{base}/storage/v1/object/sign/{bucket}/{encoded_path}"
        try:
            resp = httpx.post(
                sign_url,
                headers=_supabase_headers("application/json"),
                json={"expiresIn": ttl},
                timeout=20.0,
            )
            if resp.status_code >= 400:
                print(
                    f"[storage] Supabase sign error {resp.status_code}: {resp.text[:300]}",
                    flush=True,
                )
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    detail=f"Could not generate private access URL ({resp.status_code}).",
                )
            body = resp.json()
            signed_rel = body.get("signedURL") or body.get("signedUrl") or ""
            if not signed_rel:
                raise RuntimeError("Supabase Storage response missing signedURL")
            if signed_rel.startswith("http://") or signed_rel.startswith("https://"):
                signed = signed_rel
            else:
                signed = f"{base}/storage/v1{signed_rel if signed_rel.startswith('/') else '/' + signed_rel}"
            if download_filename:
                sep = "&" if "?" in signed else "?"
                signed = f"{signed}{sep}download={quote(download_filename)}"
            return signed, ttl
        except HTTPException:
            raise
        except Exception as exc:
            print(f"[storage] Supabase sign exception: {type(exc).__name__}: {exc}", flush=True)
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Could not generate secure file link from Supabase Storage.",
            ) from exc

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
