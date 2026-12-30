"""Reading progress, bookmarks, and wishlist endpoints."""

import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.catalog import Book
from app.models.reader import Bookmark, ReadingProgress, UserLibrary, Wishlist
from app.models.user import User
from app.schemas.reader import (
    BookmarkIn,
    BookmarkOut,
    ReadingProgressIn,
    ReadingProgressOut,
    WishlistItemOut,
)

router = APIRouter(tags=["Reading & Wishlist"])


def _check_entitlement(db: Session, user_id: uuid.UUID, book_id: uuid.UUID) -> None:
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
            detail="You must own this book in your library to save reading progress or bookmarks.",
        )


# ---- Reading Progress ----


@router.get("/reading-progress", response_model=list[ReadingProgressOut])
def list_reading_progress(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ReadingProgressOut]:
    rows = db.scalars(
        select(ReadingProgress)
        .where(ReadingProgress.user_id == current_user.id)
        .order_by(ReadingProgress.last_read_at.desc())
    ).all()
    return [
        ReadingProgressOut(
            book_id=r.book_id,
            book_title=r.book.title if r.book else None,
            book_slug=r.book.slug if r.book else None,
            current_page=r.current_page,
            total_pages=r.total_pages,
            percent_complete=r.percent_complete,
            status=r.status,
            last_read_at=r.last_read_at,
        )
        for r in rows
    ]


@router.put("/reading-progress/{book_id}", response_model=ReadingProgressOut)
def upsert_reading_progress(
    book_id: uuid.UUID,
    payload: ReadingProgressIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReadingProgressOut:
    _check_entitlement(db, current_user.id, book_id)

    total_pages = max(payload.total_pages, payload.current_page, 1)
    pct = min(
        Decimal("100.00"),
        (Decimal(payload.current_page) * Decimal("100") / Decimal(total_pages)).quantize(Decimal("0.01")),
    )
    reading_status = "completed" if payload.current_page >= total_pages else "reading"
    now = datetime.now(timezone.utc)

    row = db.scalar(
        select(ReadingProgress).where(
            ReadingProgress.user_id == current_user.id, ReadingProgress.book_id == book_id
        )
    )
    if row is None:
        row = ReadingProgress(
            user_id=current_user.id,
            book_id=book_id,
            current_page=payload.current_page,
            total_pages=total_pages,
            percent_complete=pct,
            status=reading_status,
            last_read_at=now,
        )
        db.add(row)
    else:
        row.current_page = payload.current_page
        row.total_pages = total_pages
        row.percent_complete = pct
        row.status = reading_status
        row.last_read_at = now

    db.commit()
    db.refresh(row)

    return ReadingProgressOut(
        book_id=row.book_id,
        book_title=row.book.title if row.book else None,
        book_slug=row.book.slug if row.book else None,
        current_page=row.current_page,
        total_pages=row.total_pages,
        percent_complete=row.percent_complete,
        status=row.status,
        last_read_at=row.last_read_at,
    )


# ---- Bookmarks ----


@router.get("/bookmarks", response_model=list[BookmarkOut])
def list_bookmarks(
    book_id: Optional[uuid.UUID] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[BookmarkOut]:
    stmt = select(Bookmark).where(Bookmark.user_id == current_user.id)
    if book_id is not None:
        stmt = stmt.where(Bookmark.book_id == book_id)
    rows = db.scalars(stmt.order_by(Bookmark.page_number.asc(), Bookmark.created_at.desc())).all()
    book_ids = {r.book_id for r in rows}
    books = {b.id: b.title for b in db.scalars(select(Book).where(Book.id.in_(book_ids))).all()} if book_ids else {}
    return [
        BookmarkOut(
            id=r.id,
            book_id=r.book_id,
            book_title=books.get(r.book_id),
            page_number=r.page_number,
            label=r.label,
            note=r.note,
            created_at=r.created_at,
        )
        for r in rows
    ]


@router.post("/bookmarks/{book_id}", response_model=BookmarkOut, status_code=status.HTTP_201_CREATED)
def upsert_bookmark(
    book_id: uuid.UUID,
    payload: BookmarkIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BookmarkOut:
    _check_entitlement(db, current_user.id, book_id)
    existing = db.scalar(
        select(Bookmark).where(
            Bookmark.user_id == current_user.id,
            Bookmark.book_id == book_id,
            Bookmark.page_number == payload.page_number,
        )
    )
    if existing is None:
        existing = Bookmark(
            user_id=current_user.id,
            book_id=book_id,
            page_number=payload.page_number,
            label=payload.label.strip() or f"Page {payload.page_number}",
            note=payload.note.strip() if payload.note else None,
        )
        db.add(existing)
    else:
        existing.label = payload.label.strip() or existing.label
        existing.note = payload.note.strip() if payload.note is not None else existing.note
    db.commit()
    db.refresh(existing)
    book = db.get(Book, book_id)
    return BookmarkOut(
        id=existing.id,
        book_id=existing.book_id,
        book_title=book.title if book else None,
        page_number=existing.page_number,
        label=existing.label,
        note=existing.note,
        created_at=existing.created_at,
    )


@router.delete("/bookmarks/{bookmark_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_bookmark(
    bookmark_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    row = db.get(Bookmark, bookmark_id)
    if row is None or row.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bookmark not found")
    db.delete(row)
    db.commit()


# ---- Wishlist ----


@router.get("/wishlist", response_model=list[WishlistItemOut])
def list_wishlist(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[WishlistItemOut]:
    rows = db.scalars(
        select(Wishlist)
        .where(Wishlist.user_id == current_user.id)
        .order_by(Wishlist.created_at.desc())
    ).all()
    return [
        WishlistItemOut(
            id=r.id,
            book_id=r.book.id,
            slug=r.book.slug,
            title=r.book.title,
            author_name=r.book.author_names_display,
            category_name=r.book.category.name if r.book.category else "",
            price_inr=r.book.price_inr,
            discount_price_inr=r.book.discount_price_inr,
            cover_image_url=r.book.cover_url,
            created_at=r.created_at,
        )
        for r in rows
        if r.book is not None and not r.book.is_archived
    ]


@router.post("/wishlist/{book_id}", response_model=WishlistItemOut, status_code=status.HTTP_201_CREATED)
def add_to_wishlist(
    book_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WishlistItemOut:
    book = db.get(Book, book_id)
    if book is None or not book.is_published or book.is_archived:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found")

    row = db.scalar(
        select(Wishlist).where(Wishlist.user_id == current_user.id, Wishlist.book_id == book_id)
    )
    if row is None:
        row = Wishlist(user_id=current_user.id, book_id=book_id)
        db.add(row)
        db.commit()
        db.refresh(row)

    return WishlistItemOut(
        id=row.id,
        book_id=book.id,
        slug=book.slug,
        title=book.title,
        author_name=book.author_names_display,
        category_name=book.category.name if book.category else "",
        price_inr=book.price_inr,
        discount_price_inr=book.discount_price_inr,
        cover_image_url=book.cover_url,
        created_at=row.created_at,
    )


@router.delete("/wishlist/{book_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_from_wishlist(
    book_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    row = db.scalar(
        select(Wishlist).where(Wishlist.user_id == current_user.id, Wishlist.book_id == book_id)
    )
    if row is not None:
        db.delete(row)
        db.commit()
