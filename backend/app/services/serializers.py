"""Shared ORM-to-Pydantic serialization helpers."""

import uuid
from typing import Optional

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.catalog import Book
from app.models.commerce import Order, OrderItem, OrderStatus, PaymentSubmission
from app.models.reader import ReadingProgress, Review, UserLibrary
from app.models.user import User
from app.schemas.catalog import AuthorOut, BookOut, CategoryOut, ChapterOut, ConceptOut, ReviewOut
from app.schemas.commerce import OrderItemOut, OrderOut, PaymentSubmissionOut
from app.schemas.reader import LibraryItemOut
from app.schemas.user import UserOut
from app.services.storage import create_short_lived_signed_url


def serialize_user(user: User) -> UserOut:
    return UserOut(
        id=user.id,
        firebase_uid=user.firebase_uid,
        email=user.email,
        full_name=user.full_name,
        avatar_url=user.avatar_url,
        phone=user.phone,
        is_active=user.is_active,
        email_verified=user.email_verified,
        roles=user.role_names,
        is_admin=user.is_admin,
        created_at=user.created_at,
        last_login_at=user.last_login_at,
    )


def get_book_sales_count(db: Session, book_id: uuid.UUID) -> int:
    count = db.scalar(
        select(func.count(OrderItem.id))
        .join(Order, Order.id == OrderItem.order_id)
        .where(OrderItem.book_id == book_id, Order.status == OrderStatus.PAID.value)
    )
    return int(count or 0)


def serialize_book(
    db: Session,
    book: Book,
    *,
    include_details: bool = False,
    sales_count: Optional[int] = None,
) -> BookOut:
    sc = sales_count if sales_count is not None else get_book_sales_count(db, book.id)
    reviews_out: list[ReviewOut] = []
    if include_details:
        reviews = db.scalars(
            select(Review)
            .where(Review.book_id == book.id, Review.is_visible.is_(True))
            .order_by(Review.created_at.desc())
        ).all()
        reviews_out = [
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

    return BookOut(
        id=book.id,
        slug=book.slug,
        title=book.title,
        subtitle=book.subtitle,
        author_name=book.author_names_display,
        authors=[AuthorOut.model_validate(link.author) for link in book.author_links if link.author],
        category=CategoryOut(
            id=book.category.id,
            name=book.category.name,
            slug=book.category.slug,
            description=book.category.description,
            display_order=book.category.display_order,
            is_active=book.category.is_active,
        ),
        short_summary=book.short_summary,
        description=book.description,
        price_inr=book.price_inr,
        discount_price_inr=book.discount_price_inr,
        effective_price_inr=book.effective_price,
        language=book.language,
        page_count=book.page_count,
        isbn=book.isbn,
        edition_label=book.edition_label,
        accent_color=book.accent_color,
        cover_image_url=book.cover_url,
        preview_pdf_url=book.preview_pdf_url,
        has_original_pdf=bool(book.original_pdf_path),
        rights_confirmed=book.rights_confirmed,
        is_featured=book.is_featured,
        is_published=book.is_published,
        is_archived=book.is_archived,
        is_purchasable=book.is_purchasable,
        sales_count=sc,
        published_at=book.published_at,
        concepts=[
            ConceptOut(
                id=c.id,
                order=c.order_index,
                title=c.title,
                summary=c.summary,
                chapter_label=c.chapter_label,
            )
            for c in book.concepts
        ],
        chapters=[
            ChapterOut(
                id=ch.id,
                number=ch.chapter_number,
                title=ch.title,
                summary=ch.summary,
                start_page=ch.start_page,
            )
            for ch in book.chapters
        ]
        if include_details
        else [],
        preview_pages=(book.preview_pages_json or []) if include_details else [],
        reviews=reviews_out,
    )


def serialize_payment(
    payment: PaymentSubmission, *, include_signed_screenshot: bool = False
) -> PaymentSubmissionOut:
    signed_url = None
    if include_signed_screenshot and payment.screenshot_path:
        try:
            signed_url, _ = create_short_lived_signed_url(
                payment.screenshot_path, purpose="screenshot", expires_in=300
            )
        except Exception:
            signed_url = None

    order = payment.order
    book_title = order.items[0].book_title_snapshot if order and order.items else None

    return PaymentSubmissionOut(
        id=payment.id,
        order_id=payment.order_id,
        order_number=order.order_number if order else None,
        user_id=payment.user_id,
        customer_name=payment.user.full_name if payment.user else None,
        customer_email=payment.user.email if payment.user else None,
        book_title=book_title,
        utr_reference=payment.utr_reference,
        amount_submitted=payment.amount_submitted,
        payer_upi_id=payment.payer_upi_id,
        has_screenshot=bool(payment.screenshot_path),
        screenshot_signed_url=signed_url,
        status=payment.status,
        attempt_number=payment.attempt_number,
        admin_note=payment.admin_note,
        rejection_reason=payment.rejection_reason,
        verified_at=payment.verified_at,
        created_at=payment.created_at,
    )


def serialize_order(order: Order, *, include_signed_screenshots: bool = False) -> OrderOut:
    return OrderOut(
        id=order.id,
        order_number=order.order_number,
        user_id=order.user_id,
        customer_name=order.user.full_name if order.user else None,
        customer_email=order.user.email if order.user else None,
        status=order.status,
        subtotal_amount=order.subtotal_amount,
        discount_amount=order.discount_amount,
        total_amount=order.total_amount,
        currency=order.currency,
        locked_utr=order.locked_utr,
        expires_at=order.expires_at,
        paid_at=order.paid_at,
        admin_notes=order.admin_notes,
        created_at=order.created_at,
        items=[
            OrderItemOut(
                id=item.id,
                book_id=item.book_id,
                book_slug=item.book.slug if item.book else None,
                book_title_snapshot=item.book_title_snapshot,
                unit_price_snapshot=item.unit_price_snapshot,
                final_price_snapshot=item.final_price_snapshot,
                cover_image_url=item.book.cover_url if item.book else None,
            )
            for item in order.items
        ],
        payments=[
            serialize_payment(p, include_signed_screenshot=include_signed_screenshots)
            for p in order.payments
        ],
    )


def serialize_library_item(
    entitlement: UserLibrary, progress: Optional[ReadingProgress] = None
) -> LibraryItemOut:
    book = entitlement.book
    return LibraryItemOut(
        entitlement_id=entitlement.id,
        book_id=book.id,
        slug=book.slug,
        title=book.title,
        subtitle=book.subtitle,
        author_name=book.author_names_display,
        category_name=book.category.name if book.category else "",
        cover_image_url=book.cover_url,
        accent_color=book.accent_color,
        page_count=book.page_count,
        granted_at=entitlement.granted_at,
        current_page=progress.current_page if progress else 1,
        total_pages=progress.total_pages if progress else (book.page_count or 1),
        percent_complete=progress.percent_complete if progress else 0,
        reading_status=progress.status if progress else "not_started",
        last_read_at=progress.last_read_at if progress else None,
    )
