"""Local dev/test storage serving endpoints (strictly HMAC-signed for private files)."""

from typing import Optional

from fastapi import APIRouter, HTTPException, Query, status
from fastapi.responses import FileResponse

from app.services.storage import resolve_local_storage_path, verify_local_token

router = APIRouter(prefix="/storage", tags=["Storage"])


@router.get("/public/{object_path:path}")
def serve_public_object(object_path: str) -> FileResponse:
    file_path = resolve_local_storage_path("public", object_path)
    return FileResponse(path=file_path)


@router.get("/signed/{object_path:path}")
def serve_signed_private_object(
    object_path: str,
    exp: int = Query(...),
    purpose: str = Query(...),
    sig: str = Query(...),
    download: Optional[str] = Query(default=None),
) -> FileResponse:
    """Strictly verifies HMAC signature and expiry timestamp before streaming any private file."""
    if not verify_local_token(object_path, exp, purpose, sig):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Signed URL is invalid or has expired.",
        )
    file_path = resolve_local_storage_path("private", object_path)
    headers = {"Cache-Control": "private, no-store, max-age=0"}
    if download:
        return FileResponse(path=file_path, filename=download, headers=headers)
    return FileResponse(path=file_path, headers=headers)
