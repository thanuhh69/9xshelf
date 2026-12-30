"""Public catalog endpoints: books listing, book details, concepts/chapters/preview, categories, related, verified reviews, UPI config."""

import math
import uuid
from decimal import Decimal
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.cli.provision_admin import DEFAULT_UPI_SETTINGS
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.catalog import Author, Book, BookAuthor, BookConcept, Category
from app.models.commerce import Order, OrderItem, OrderStatus
from app.models.reader import Review, UserLibrary
from app.models.system import SiteSetting
from app.models.user import User
from app.schemas.catalog import BookOut, CategoryOut, PaginatedBooksOut, ReviewIn, ReviewOut
from app.schemas.commerce import UpiSettingsOut
from app.services.serializers import serialize_book

router = APIRouter(tags=["Catalog"])


@router.get("/books", response_model=PaginatedBooksOut)
def list_books(
    q: Optional[str] = Query(default=None, max_length=120),
    category: Optional[str] = Query(default=None, max_length=140),
    language: Optional[str] = Query(default=None, max_length=64),
    max_price: Optional[Decimal] = Query(default=None, gt=0),
    featured: Optional[bool] = Query(default=None),
    bestsellers: Optional[bool] = Query(default=None),
    sort: str = Query(default="newest", pattern=r"^(newest|price_asc|price_desc|popular)$"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=50),
    db: Session = Depends(get_db),
) -> PaginatedBooksOut:
    stmt = (
        select(Book)
        .join(Category, Category.id == Book.category_id)
        .where(Book.is_published.is_(True), Book.is_archived.is_(False))
    )

    if category and category != "all":
        stmt = stmt.where(Category.slug == category)

    if language and language != "all":
        stmt = stmt.where(func.lower(Book.language) == language.strip().lower())

    if featured is True:
        stmt = stmt.where(Book.is_featured.is_(True))

    if q and q.strip():
        term = f"%{q.strip().lower()}%"
        concept_match = (
            select(BookConcept.book_id)
            .where(func.lower(BookConcept.title).like(term))
            .scalar_subquery()
        )
        author_match = (
            select(BookAuthor.book_id)
            .join(Author, Author.id == BookAuthor.author_id)
            .where(func.lower(Author.name).like(term))
            .scalar_subquery()
        )
        stmt = stmt.where(
            or_(
                func.lower(Book.title).like(term),
                func.lower(Book.short_summary).like(term),
                func.lower(Book.description).like(term),
                func.lower(Category.name).like(term),
                Book.id.in_(concept_match),
                Book.id.in_(author_match),
            )
        )

    books = list(db.scalars(stmt).all())

    # Compute genuine paid sales counts per book
    sales_rows = db.execute(
        select(OrderItem.book_id, func.count(OrderItem.id))
        .join(Order, Order.id == OrderItem.order_id)
        .where(Order.status == OrderStatus.PAID.value)
        .group_by(OrderItem.book_id)
    ).all()
    sales_map = {row[0]: int(row[1]) for row in sales_rows}

    if max_price is not None:
        books = [b for b in books if b.effective_price <= max_price]

    if bestsellers is True:
        # Bestsellers use genuine verified sales only
        books = [b for b in books if sales_map.get(b.id, 0) > 0]
        books.sort(key=lambda b: sales_map.get(b.id, 0), reverse=True)
    elif sort == "price_asc":
        books.sort(key=lambda b: b.effective_price)
    elif sort == "price_desc":
        books.sort(key=lambda b: b.effective_price, reverse=True)
    elif sort == "popular":
        books.sort(key=lambda b: (sales_map.get(b.id, 0), b.created_at), reverse=True)
    else:
        books.sort(key=lambda b: b.published_at or b.created_at, reverse=True)

    total = len(books)
    total_pages = max(1, math.ceil(total / page_size))
    safe_page = min(page, total_pages)
    start = (safe_page - 1) * page_size
    page_books = books[start : start + page_size]

    return PaginatedBooksOut(
        items=[
            serialize_book(db, b, include_details=False, sales_count=sales_map.get(b.id, 0))
            for b in page_books
        ],
        total=total,
        page=safe_page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get("/books/{slug}", response_model=BookOut)
def get_book_detail(slug: str, db: Session = Depends(get_db)) -> BookOut:
    book = db.scalar(
        select(Book).where(
            Book.slug == slug,
            Book.is_published.is_(True),
            Book.is_archived.is_(False),
        )
    )
    if book is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found")
    return serialize_book(db, book, include_details=True)


@router.get("/books/{book_id}/related", response_model=list[BookOut])
def get_related_books(book_id: uuid.UUID, db: Session = Depends(get_db)) -> list[BookOut]:
    target = db.get(Book, book_id)
    if target is None:
        return []
    related = db.scalars(
        select(Book)
        .where(
            Book.id != book_id,
            Book.is_published.is_(True),
            Book.is_archived.is_(False),
        )
        .order_by(
            (Book.category_id == target.category_id).desc(),
            Book.created_at.desc(),
        )
        .limit(4)
    ).all()
    return [serialize_book(db, b, include_details=False) for b in related]


@router.get("/categories", response_model=list[CategoryOut])
def list_categories(db: Session = Depends(get_db)) -> list[CategoryOut]:
    categories = db.scalars(
        select(Category)
        .where(Category.is_active.is_(True))
        .order_by(Category.display_order.asc(), Category.name.asc())
    ).all()

    counts = dict(
        db.execute(
            select(Book.category_id, func.count(Book.id))
            .where(Book.is_published.is_(True), Book.is_archived.is_(False))
            .group_by(Book.category_id)
        ).all()
    )

    return [
        CategoryOut(
            id=cat.id,
            name=cat.name,
            slug=cat.slug,
            description=cat.description,
            display_order=cat.display_order,
            is_active=cat.is_active,
            book_count=int(counts.get(cat.id, 0)),
        )
        for cat in categories
        if int(counts.get(cat.id, 0)) > 0
    ]


@router.get("/books/{book_id}/reviews", response_model=list[ReviewOut])
def list_book_reviews(book_id: uuid.UUID, db: Session = Depends(get_db)) -> list[ReviewOut]:
    reviews = db.scalars(
        select(Review)
        .where(Review.book_id == book_id, Review.is_visible.is_(True))
        .order_by(Review.created_at.desc())
    ).all()
    return [
        ReviewOut(
            id=r.id,
            book_id=r.book_id,
            reviewer_name=(r.user.full_name if r.user and r.user.full_name else "Verified Reader"),
            rating=r.rating,
            title=r.title,
            comment=r.comment,
            verified_purchase=True,
            is_visible=r.is_visible,
            created_at=r.created_at,
        )
        for r in reviews
    ]


@router.post("/books/{book_id}/reviews", response_model=ReviewOut, status_code=status.HTTP_201_CREATED)
def upsert_verified_review(
    book_id: uuid.UUID,
    payload: ReviewIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReviewOut:
    """Only customers with an active library entitlement for this book may submit a review."""
    entitlement = db.scalar(
        select(UserLibrary).where(
            UserLibrary.user_id == current_user.id,
            UserLibrary.book_id == book_id,
            UserLibrary.is_active.is_(True),
        )
    )
    if entitlement is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only verified owners of this book can write a review.",
        )

    review = db.scalar(
        select(Review).where(Review.user_id == current_user.id, Review.book_id == book_id)
    )
    if review is None:
        review = Review(
            user_id=current_user.id,
            book_id=book_id,
            rating=payload.rating,
            title=payload.title.strip() if payload.title else None,
            comment=payload.comment.strip(),
            is_visible=True,
        )
        db.add(review)
    else:
        review.rating = payload.rating
        review.title = payload.title.strip() if payload.title else None
        review.comment = payload.comment.strip()

    db.commit()
    db.refresh(review)

    return ReviewOut(
        id=review.id,
        book_id=review.book_id,
        reviewer_name=current_user.full_name or "Verified Reader",
        rating=review.rating,
        title=review.title,
        comment=review.comment,
        verified_purchase=True,
        is_visible=review.is_visible,
        created_at=review.created_at,
    )


@router.get("/settings/upi", response_model=UpiSettingsOut)
def get_public_upi_settings(db: Session = Depends(get_db)) -> UpiSettingsOut:
    row = db.scalar(select(SiteSetting).where(SiteSetting.key == "upi_settings"))
    data = row.value_json if row and row.value_json else DEFAULT_UPI_SETTINGS
    return UpiSettingsOut(**{**DEFAULT_UPI_SETTINGS, **data})
