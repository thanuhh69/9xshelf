"""Customer library entitlements and entitlement-gated short-lived signed reader/download access."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.reader import Download, ReadingProgress, UserLibrary
from app.models.user import User
from app.schemas.reader import DownloadRecordOut, LibraryItemOut, SignedAccessOut
from app.services.serializers import serialize_library_item
from app.services.storage import create_short_lived_signed_url

router = APIRouter(prefix="/library", tags=["Library"])


def _require_active_entitlement(db: Session, user_id: uuid.UUID, book_id: uuid.UUID) -> UserLibrary:
    ent = db.scalar(
        select(UserLibrary).where(
            UserLibrary.user_id == user_id,
            UserLibrary.book_id == book_id,
            UserLibrary.is_active.is_(True),
        )
    )
    if ent is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Active library entitlement required. Purchase and verify payment to access this book.",
        )
    return ent


@router.get("", response_model=list[LibraryItemOut])
def list_my_library(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[LibraryItemOut]:
    entitlements = db.scalars(
        select(UserLibrary)
        .where(UserLibrary.user_id == current_user.id, UserLibrary.is_active.is_(True))
        .order_by(UserLibrary.granted_at.desc())
    ).all()
    progress_rows = db.scalars(
        select(ReadingProgress).where(ReadingProgress.user_id == current_user.id)
    ).all()
    progress_map = {p.book_id: p for p in progress_rows}
    return [serialize_library_item(ent, progress_map.get(ent.book_id)) for ent in entitlements]


@router.get("/downloads/history", response_model=list[DownloadRecordOut])
def list_my_downloads(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[DownloadRecordOut]:
    rows = db.scalars(
        select(Download)
        .where(Download.user_id == current_user.id)
        .order_by(Download.downloaded_at.desc())
        .limit(50)
    ).all()
    from app.models.catalog import Book

    book_ids = {r.book_id for r in rows}
    books = {b.id: b.title for b in db.scalars(select(Book).where(Book.id.in_(book_ids))).all()} if book_ids else {}
    return [
        DownloadRecordOut(
            id=r.id,
            book_id=r.book_id,
            book_title=books.get(r.book_id, "Digital Edition"),
            downloaded_at=r.downloaded_at,
        )
        for r in rows
    ]


@router.get("/{book_id}", response_model=LibraryItemOut)
def get_library_book(
    book_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> LibraryItemOut:
    ent = _require_active_entitlement(db, current_user.id, book_id)
    progress = db.scalar(
        select(ReadingProgress).where(
            ReadingProgress.user_id == current_user.id, ReadingProgress.book_id == book_id
        )
    )
    return serialize_library_item(ent, progress)


@router.post("/{book_id}/reader-access", response_model=SignedAccessOut)
def request_reader_access(
    book_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SignedAccessOut:
    """Issue a short-lived signed URL for PDF.js after verifying active entitlement."""
    ent = _require_active_entitlement(db, current_user.id, book_id)
    if not ent.book or not ent.book.original_pdf_path:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Original PDF file has not been uploaded for this book yet.",
        )

    signed_url, ttl = create_short_lived_signed_url(
        ent.book.original_pdf_path,
        purpose="reader",
        expires_in=300,
    )
    return SignedAccessOut(
        book_id=book_id,
        url=signed_url,
        expires_in_seconds=ttl,
        filename=f"{ent.book.slug}.pdf",
    )


@router.post("/{book_id}/download-access", response_model=SignedAccessOut)
def request_download_access(
    book_id: uuid.UUID,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SignedAccessOut:
    """Log download and issue a short-lived signed download URL after verifying active entitlement."""
    ent = _require_active_entitlement(db, current_user.id, book_id)
    if not ent.book or not ent.book.original_pdf_path:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Original PDF file has not been uploaded for this book yet.",
        )

    db.add(
        Download(
            user_id=current_user.id,
            book_id=book_id,
            ip_address=request.client.host if request.client else None,
            user_agent=request.headers.get("user-agent", "")[:512],
        )
    )
    db.commit()

    filename = f"{ent.book.slug}.pdf"
    signed_url, ttl = create_short_lived_signed_url(
        ent.book.original_pdf_path,
        purpose="download",
        expires_in=180,
        download_filename=filename,
    )
    return SignedAccessOut(
        book_id=book_id,
        url=signed_url,
        expires_in_seconds=ttl,
        filename=filename,
    )
