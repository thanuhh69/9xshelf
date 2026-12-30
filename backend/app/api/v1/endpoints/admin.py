"""Protected Admin API endpoints (/api/v1/admin/*) with server-side RBAC, atomic payment approval, and audit logs."""

import csv
import io
import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import Any, Optional

from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, UploadFile, status
from fastapi.responses import StreamingResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.cli.provision_admin import DEFAULT_SITE_SETTINGS, DEFAULT_UPI_SETTINGS
from app.core.config import settings
from app.core.database import get_db
from app.core.security import ensure_default_roles, require_admin
from app.models.catalog import Author, Book, BookAuthor, BookChapter, BookConcept, Category
from app.models.commerce import (
    Coupon,
    Order,
    OrderItem,
    OrderStatus,
    PaymentStatus,
    PaymentSubmission,
    PaymentVerificationLog,
)
from app.models.reader import Review, UserLibrary
from app.models.system import AuditLog, SiteSetting
from app.models.user import User, UserRole
from app.schemas.admin import (
    AdminAnalyticsOut,
    AdminPromoteIn,
    AuditLogOut,
    PopularBookMetric,
    SiteSettingsIn,
)
from app.schemas.catalog import (
    AdminBookCreateIn,
    AdminBookUpdateIn,
    AuthorIn,
    AuthorOut,
    BookOut,
    CategoryIn,
    CategoryOut,
    ChapterIn,
    ConceptIn,
    ReviewOut,
)
from app.schemas.commerce import (
    AdminOrderRefundIn,
    AdminPaymentApproveIn,
    AdminPaymentRejectIn,
    CouponIn,
    CouponOut,
    OrderOut,
    PaymentSubmissionOut,
    UpiSettingsIn,
    UpiSettingsOut,
)
from app.schemas.user import AdminCustomerSummaryOut, CustomerStatusUpdateIn
from app.services.audit import record_audit_log
from app.services.email import send_payment_approved_email, send_payment_rejected_email
from app.services.serializers import serialize_book, serialize_order, serialize_payment
from app.services.storage import (
    ALLOWED_IMAGE_TYPES,
    ALLOWED_PDF_TYPES,
    MAX_IMAGE_BYTES,
    MAX_PDF_BYTES,
    upload_bytes,
    validate_and_read_upload,
)

router = APIRouter(prefix="/admin", tags=["Admin"], dependencies=[Depends(require_admin)])


# ---- Analytics (Genuine DB Data Only) ----


@router.get("/analytics", response_model=AdminAnalyticsOut)
def get_admin_analytics(db: Session = Depends(get_db)) -> AdminAnalyticsOut:
    total_books = int(db.scalar(select(func.count(Book.id)).where(Book.is_archived.is_(False))) or 0)
    published_books = int(
        db.scalar(
            select(func.count(Book.id)).where(Book.is_published.is_(True), Book.is_archived.is_(False))
        )
        or 0
    )
    total_customers = int(db.scalar(select(func.count(User.id))) or 0)
    total_orders = int(db.scalar(select(func.count(Order.id))) or 0)

    pending_payments = int(
        db.scalar(
            select(func.count(PaymentSubmission.id)).where(
                PaymentSubmission.status == PaymentStatus.PENDING_VERIFICATION.value
            )
        )
        or 0
    )
    approved_payments = int(
        db.scalar(
            select(func.count(PaymentSubmission.id)).where(
                PaymentSubmission.status == PaymentStatus.APPROVED.value
            )
        )
        or 0
    )
    rejected_payments = int(
        db.scalar(
            select(func.count(PaymentSubmission.id)).where(
                PaymentSubmission.status == PaymentStatus.REJECTED.value
            )
        )
        or 0
    )

    # Revenue strictly from PAID orders (excludes REFUND_INITIATED, REFUNDED, PENDING, REJECTED, EXPIRED, CANCELLED)
    revenue_raw = db.scalar(
        select(func.coalesce(func.sum(Order.total_amount), 0)).where(
            Order.status == OrderStatus.PAID.value
        )
    )
    approved_revenue = Decimal(str(revenue_raw or 0)).quantize(Decimal("0.01"))

    recent_order_rows = db.scalars(select(Order).order_by(Order.created_at.desc()).limit(8)).all()
    recent_orders = [
        {
            "id": str(o.id),
            "order_number": o.order_number,
            "customer_name": o.user.full_name if o.user else "",
            "customer_email": o.user.email if o.user else "",
            "book_title": o.items[0].book_title_snapshot if o.items else "",
            "total_amount": str(o.total_amount),
            "status": o.status,
            "created_at": o.created_at.isoformat(),
        }
        for o in recent_order_rows
    ]

    popular_rows = db.execute(
        select(
            Book.id,
            Book.title,
            Book.slug,
            func.count(OrderItem.id).label("cnt"),
            func.coalesce(func.sum(OrderItem.final_price_snapshot), 0).label("rev"),
        )
        .join(OrderItem, OrderItem.book_id == Book.id)
        .join(Order, Order.id == OrderItem.order_id)
        .where(Order.status == OrderStatus.PAID.value)
        .group_by(Book.id, Book.title, Book.slug)
        .order_by(func.count(OrderItem.id).desc())
        .limit(5)
    ).all()

    popular_books = [
        PopularBookMetric(
            book_id=r[0],
            title=r[1],
            slug=r[2],
            paid_orders_count=int(r[3]),
            revenue_inr=Decimal(str(r[4])).quantize(Decimal("0.01")),
        )
        for r in popular_rows
    ]

    return AdminAnalyticsOut(
        total_books=total_books,
        published_books=published_books,
        total_customers=total_customers,
        total_orders=total_orders,
        pending_payments=pending_payments,
        approved_payments=approved_payments,
        rejected_payments=rejected_payments,
        approved_revenue_inr=approved_revenue,
        recent_orders=recent_orders,
        popular_books=popular_books,
    )


# ---- Books CRUD, Uploads, Concepts & Chapters ----


@router.get("/books", response_model=list[BookOut])
def admin_list_books(
    include_archived: bool = Query(default=True),
    db: Session = Depends(get_db),
) -> list[BookOut]:
    stmt = select(Book).order_by(Book.created_at.desc())
    if not include_archived:
        stmt = stmt.where(Book.is_archived.is_(False))
    books = db.scalars(stmt).all()
    return [serialize_book(db, b, include_details=True) for b in books]


@router.post("/books", response_model=BookOut, status_code=status.HTTP_201_CREATED)
def admin_create_book(
    payload: AdminBookCreateIn,
    request: Request,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> BookOut:
    if db.scalar(select(Book).where(Book.slug == payload.slug)) is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="A book with this slug already exists.")
    if db.get(Category, payload.category_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found.")

    book = Book(
        title=payload.title.strip(),
        slug=payload.slug.strip(),
        subtitle=payload.subtitle.strip() if payload.subtitle else None,
        short_summary=payload.short_summary.strip(),
        description=payload.description.strip(),
        category_id=payload.category_id,
        price_inr=payload.price_inr,
        discount_price_inr=payload.discount_price_inr,
        language=payload.language.strip(),
        page_count=payload.page_count,
        isbn=payload.isbn.strip() if payload.isbn else None,
        edition_label=payload.edition_label.strip() if payload.edition_label else None,
        accent_color=payload.accent_color,
        rights_confirmed=payload.rights_confirmed,
        is_featured=payload.is_featured,
        is_published=payload.is_published,
        is_archived=payload.is_archived,
        published_at=datetime.now(timezone.utc) if payload.is_published else None,
        preview_pages_json=payload.preview_pages,
    )
    db.add(book)
    db.flush()

    for idx, aid in enumerate(payload.author_ids):
        if db.get(Author, aid) is not None:
            db.add(BookAuthor(book_id=book.id, author_id=aid, display_order=idx))

    record_audit_log(
        db,
        actor_user_id=admin_user.id,
        action="book.created",
        entity_type="book",
        entity_id=str(book.id),
        details={"title": book.title, "slug": book.slug, "price_inr": str(book.price_inr)},
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    db.refresh(book)
    return serialize_book(db, book, include_details=True)


@router.patch("/books/{book_id}", response_model=BookOut)
def admin_update_book(
    book_id: uuid.UUID,
    payload: AdminBookUpdateIn,
    request: Request,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> BookOut:
    book = db.get(Book, book_id)
    if book is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found.")

    update_data = payload.model_dump(exclude_unset=True)
    if "slug" in update_data and update_data["slug"]:
        new_slug = update_data["slug"].strip()
        conflict = db.scalar(select(Book).where(Book.slug == new_slug, Book.id != book.id))
        if conflict is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Another book already uses this URL slug.",
            )
        update_data["slug"] = new_slug
    author_ids = update_data.pop("author_ids", None)
    preview_pages = update_data.pop("preview_pages", None)

    for key, val in update_data.items():
        setattr(book, key, val)

    if preview_pages is not None:
        book.preview_pages_json = preview_pages

    if book.is_published and book.published_at is None:
        book.published_at = datetime.now(timezone.utc)

    if author_ids is not None:
        for link in list(book.author_links):
            db.delete(link)
        db.flush()
        for idx, aid in enumerate(author_ids):
            if db.get(Author, aid) is not None:
                db.add(BookAuthor(book_id=book.id, author_id=aid, display_order=idx))

    record_audit_log(
        db,
        actor_user_id=admin_user.id,
        action="book.updated",
        entity_type="book",
        entity_id=str(book.id),
        details={"fields": list(update_data.keys())},
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    db.refresh(book)
    return serialize_book(db, book, include_details=True)


@router.post("/books/{book_id}/upload-cover", response_model=BookOut)
async def admin_upload_cover(
    book_id: uuid.UUID,
    file: UploadFile = File(...),
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> BookOut:
    book = db.get(Book, book_id)
    if book is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found.")
    data, content_type = await validate_and_read_upload(
        file, allowed_types=ALLOWED_IMAGE_TYPES, max_bytes=MAX_IMAGE_BYTES
    )
    path, public_url = upload_bytes(
        data=data,
        content_type=content_type,
        folder=f"books/covers/{book.slug}",
        original_filename=file.filename,
        is_private=False,
    )
    book.cover_path = path
    book.cover_url = public_url
    record_audit_log(
        db,
        actor_user_id=admin_user.id,
        action="book.cover_uploaded",
        entity_type="book",
        entity_id=str(book.id),
        details={"cover_path": path},
    )
    db.commit()
    db.refresh(book)
    return serialize_book(db, book, include_details=True)


@router.post("/books/{book_id}/upload-pdf", response_model=BookOut)
async def admin_upload_original_pdf(
    book_id: uuid.UUID,
    file: UploadFile = File(...),
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> BookOut:
    """Uploads the original full e-book PDF strictly into the PRIVATE bucket."""
    book = db.get(Book, book_id)
    if book is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found.")
    data, content_type = await validate_and_read_upload(
        file, allowed_types=ALLOWED_PDF_TYPES, max_bytes=MAX_PDF_BYTES
    )
    path, _ = upload_bytes(
        data=data,
        content_type=content_type,
        folder=f"books/originals/{book.slug}",
        original_filename=file.filename,
        is_private=True,
    )
    book.original_pdf_path = path
    record_audit_log(
        db,
        actor_user_id=admin_user.id,
        action="book.original_pdf_uploaded",
        entity_type="book",
        entity_id=str(book.id),
        details={"private_path": path},
    )
    db.commit()
    db.refresh(book)
    return serialize_book(db, book, include_details=True)


@router.post("/books/{book_id}/upload-preview-pdf", response_model=BookOut)
async def admin_upload_preview_pdf(
    book_id: uuid.UUID,
    file: UploadFile = File(...),
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> BookOut:
    """Uploads the dedicated separate public preview PDF (never the original book PDF)."""
    book = db.get(Book, book_id)
    if book is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found.")
    data, content_type = await validate_and_read_upload(
        file, allowed_types=ALLOWED_PDF_TYPES, max_bytes=MAX_PDF_BYTES
    )
    path, public_url = upload_bytes(
        data=data,
        content_type=content_type,
        folder=f"books/previews/{book.slug}",
        original_filename=file.filename,
        is_private=False,
    )
    book.preview_pdf_path = path
    book.preview_pdf_url = public_url
    record_audit_log(
        db,
        actor_user_id=admin_user.id,
        action="book.preview_pdf_uploaded",
        entity_type="book",
        entity_id=str(book.id),
        details={"preview_path": path},
    )
    db.commit()
    db.refresh(book)
    return serialize_book(db, book, include_details=True)


@router.put("/books/{book_id}/concepts", response_model=BookOut)
def admin_replace_concepts(
    book_id: uuid.UUID,
    concepts: list[ConceptIn],
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> BookOut:
    book = db.get(Book, book_id)
    if book is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found.")
    for existing in list(book.concepts):
        db.delete(existing)
    db.flush()
    for c in concepts:
        db.add(
            BookConcept(
                book_id=book.id,
                order_index=c.order_index,
                title=c.title.strip(),
                summary=c.summary.strip(),
                chapter_label=c.chapter_label.strip(),
            )
        )
    record_audit_log(
        db,
        actor_user_id=admin_user.id,
        action="book.concepts_updated",
        entity_type="book",
        entity_id=str(book.id),
        details={"count": len(concepts)},
    )
    db.commit()
    db.refresh(book)
    return serialize_book(db, book, include_details=True)


@router.put("/books/{book_id}/chapters", response_model=BookOut)
def admin_replace_chapters(
    book_id: uuid.UUID,
    chapters: list[ChapterIn],
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> BookOut:
    book = db.get(Book, book_id)
    if book is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found.")
    for existing in list(book.chapters):
        db.delete(existing)
    db.flush()
    for ch in chapters:
        db.add(
            BookChapter(
                book_id=book.id,
                chapter_number=ch.chapter_number,
                title=ch.title.strip(),
                summary=ch.summary.strip(),
                start_page=ch.start_page,
            )
        )
    record_audit_log(
        db,
        actor_user_id=admin_user.id,
        action="book.chapters_updated",
        entity_type="book",
        entity_id=str(book.id),
        details={"count": len(chapters)},
    )
    db.commit()
    db.refresh(book)
    return serialize_book(db, book, include_details=True)


# ---- Categories & Authors ----


@router.get("/categories", response_model=list[CategoryOut])
def admin_list_categories(db: Session = Depends(get_db)) -> list[CategoryOut]:
    cats = db.scalars(select(Category).order_by(Category.display_order.asc(), Category.name.asc())).all()
    counts = dict(db.execute(select(Book.category_id, func.count(Book.id)).group_by(Book.category_id)).all())
    return [
        CategoryOut(
            id=c.id,
            name=c.name,
            slug=c.slug,
            description=c.description,
            display_order=c.display_order,
            is_active=c.is_active,
            book_count=int(counts.get(c.id, 0)),
        )
        for c in cats
    ]


@router.post("/categories", response_model=CategoryOut, status_code=status.HTTP_201_CREATED)
def admin_create_category(
    payload: CategoryIn,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> CategoryOut:
    if db.scalar(select(Category).where(Category.slug == payload.slug)) is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Category slug already exists.")
    cat = Category(**payload.model_dump())
    db.add(cat)
    record_audit_log(
        db,
        actor_user_id=admin_user.id,
        action="category.created",
        entity_type="category",
        entity_id=payload.slug,
        details=payload.model_dump(),
    )
    db.commit()
    db.refresh(cat)
    return CategoryOut(
        id=cat.id,
        name=cat.name,
        slug=cat.slug,
        description=cat.description,
        display_order=cat.display_order,
        is_active=cat.is_active,
        book_count=0,
    )


@router.patch("/categories/{category_id}", response_model=CategoryOut)
def admin_update_category(
    category_id: uuid.UUID,
    payload: CategoryIn,
    db: Session = Depends(get_db),
) -> CategoryOut:
    cat = db.get(Category, category_id)
    if cat is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found.")
    for k, v in payload.model_dump().items():
        setattr(cat, k, v)
    db.commit()
    db.refresh(cat)
    return CategoryOut.model_validate(cat)


@router.get("/authors", response_model=list[AuthorOut])
def admin_list_authors(db: Session = Depends(get_db)) -> list[AuthorOut]:
    rows = db.scalars(select(Author).order_by(Author.name.asc())).all()
    return [AuthorOut.model_validate(a) for a in rows]


@router.post("/authors", response_model=AuthorOut, status_code=status.HTTP_201_CREATED)
def admin_create_author(
    payload: AuthorIn,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AuthorOut:
    if db.scalar(select(Author).where(Author.slug == payload.slug)) is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Author slug already exists.")
    author = Author(**payload.model_dump())
    db.add(author)
    record_audit_log(
        db,
        actor_user_id=admin_user.id,
        action="author.created",
        entity_type="author",
        entity_id=payload.slug,
        details={"name": payload.name},
    )
    db.commit()
    db.refresh(author)
    return AuthorOut.model_validate(author)


# ---- Direct UPI Payment Verification (Atomic Transaction & Idempotent Approval) ----


@router.get("/payments", response_model=list[PaymentSubmissionOut])
def admin_list_payments(
    status_filter: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
) -> list[PaymentSubmissionOut]:
    stmt = select(PaymentSubmission).order_by(PaymentSubmission.created_at.desc())
    if status_filter and status_filter != "all":
        stmt = stmt.where(PaymentSubmission.status == status_filter)
    rows = db.scalars(stmt).all()
    return [serialize_payment(r, include_signed_screenshot=True) for r in rows]


@router.post("/payments/{payment_id}/approve", response_model=PaymentSubmissionOut)
def admin_approve_payment(
    payment_id: uuid.UUID,
    payload: AdminPaymentApproveIn,
    request: Request,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> PaymentSubmissionOut:
    """
    Single atomic database transaction for manual UPI payment approval:
    1. Confirms payment & order are still pending (idempotent if already approved for this exact submission).
    2. Marks payment APPROVED and order PAID.
    3. Grants active UserLibrary entitlement(s) without duplicates.
    4. Records PaymentVerificationLog and AuditLog.
    5. Commits transaction.
    6. ONLY AFTER COMMIT sends the Resend approval confirmation email.
    """
    payment = db.get(PaymentSubmission, payment_id)
    if payment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment submission not found.")

    order = db.get(Order, payment.order_id)
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")

    # Idempotency guard: repeated approve call on an already-approved payment succeeds without duplicating entitlements or emails
    if payment.status == PaymentStatus.APPROVED.value and order.status == OrderStatus.PAID.value:
        return serialize_payment(payment, include_signed_screenshot=True)

    if order.status == OrderStatus.PAID.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This order has already been paid and approved via another payment submission.",
        )

    if payment.status != PaymentStatus.PENDING_VERIFICATION.value or order.status != OrderStatus.PENDING_VERIFICATION.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Payment cannot be approved from current state (payment={payment.status}, order={order.status}).",
        )

    now = datetime.now(timezone.utc)
    prev_status = payment.status

    payment.status = PaymentStatus.APPROVED.value
    payment.verified_by_user_id = admin_user.id
    payment.verified_at = now
    payment.admin_note = payload.admin_note.strip() if payload.admin_note else None

    order.status = OrderStatus.PAID.value
    order.paid_at = now

    granted_books: list[tuple[str, str]] = []
    for item in order.items:
        existing_ent = db.scalar(
            select(UserLibrary).where(
                UserLibrary.user_id == order.user_id,
                UserLibrary.book_id == item.book_id,
            )
        )
        if existing_ent is None:
            db.add(
                UserLibrary(
                    user_id=order.user_id,
                    book_id=item.book_id,
                    order_id=order.id,
                    granted_at=now,
                    is_active=True,
                )
            )
        else:
            existing_ent.is_active = True
            existing_ent.order_id = order.id
        granted_books.append((str(item.book_id), item.book_title_snapshot))

    db.add(
        PaymentVerificationLog(
            payment_submission_id=payment.id,
            order_id=order.id,
            actor_user_id=admin_user.id,
            action="payment.approved",
            previous_status=prev_status,
            new_status=PaymentStatus.APPROVED.value,
            utr_reference=payment.utr_reference,
            amount=payment.amount_submitted,
            note=payment.admin_note or "Manually verified UTR and amount",
        )
    )
    record_audit_log(
        db,
        actor_user_id=admin_user.id,
        action="payment.approved",
        entity_type="payment_submission",
        entity_id=str(payment.id),
        details={
            "order_id": str(order.id),
            "order_number": order.order_number,
            "utr_reference": payment.utr_reference,
            "amount": str(payment.amount_submitted),
            "books_granted": [b[1] for b in granted_books],
        },
        ip_address=request.client.host if request.client else None,
    )

    # Atomic commit BEFORE sending any notification email
    db.commit()
    db.refresh(payment)

    if order.user and granted_books:
        first_book_id, first_book_title = granted_books[0]
        send_payment_approved_email(
            order.user.email,
            order.user.full_name,
            order.order_number,
            first_book_title,
            first_book_id,
        )

    return serialize_payment(payment, include_signed_screenshot=True)


@router.post("/payments/{payment_id}/reject", response_model=PaymentSubmissionOut)
def admin_reject_payment(
    payment_id: uuid.UUID,
    payload: AdminPaymentRejectIn,
    request: Request,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> PaymentSubmissionOut:
    payment = db.get(PaymentSubmission, payment_id)
    if payment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment submission not found.")

    order = db.get(Order, payment.order_id)
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")

    if payment.status != PaymentStatus.PENDING_VERIFICATION.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Cannot reject payment in status '{payment.status}'.",
        )

    now = datetime.now(timezone.utc)
    prev_status = payment.status
    payment.status = PaymentStatus.REJECTED.value
    payment.rejection_reason = payload.rejection_reason.strip()
    payment.admin_note = payload.admin_note.strip() if payload.admin_note else None
    payment.verified_by_user_id = admin_user.id
    payment.verified_at = now

    order.status = OrderStatus.REJECTED.value

    db.add(
        PaymentVerificationLog(
            payment_submission_id=payment.id,
            order_id=order.id,
            actor_user_id=admin_user.id,
            action="payment.rejected",
            previous_status=prev_status,
            new_status=PaymentStatus.REJECTED.value,
            utr_reference=payment.utr_reference,
            amount=payment.amount_submitted,
            note=payment.rejection_reason,
        )
    )
    record_audit_log(
        db,
        actor_user_id=admin_user.id,
        action="payment.rejected",
        entity_type="payment_submission",
        entity_id=str(payment.id),
        details={
            "order_id": str(order.id),
            "order_number": order.order_number,
            "utr_reference": payment.utr_reference,
            "reason": payment.rejection_reason,
        },
        ip_address=request.client.host if request.client else None,
    )

    db.commit()
    db.refresh(payment)

    if order.user:
        send_payment_rejected_email(
            order.user.email,
            order.user.full_name,
            order.order_number,
            payment.rejection_reason,
            str(order.id),
        )

    return serialize_payment(payment, include_signed_screenshot=True)


# ---- Orders Management & Refunds ----


@router.get("/orders", response_model=list[OrderOut])
def admin_list_orders(
    status_filter: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
) -> list[OrderOut]:
    stmt = select(Order).order_by(Order.created_at.desc())
    if status_filter and status_filter != "all":
        stmt = stmt.where(Order.status == status_filter)
    rows = db.scalars(stmt).all()
    return [serialize_order(o, include_signed_screenshots=True) for o in rows]


@router.post("/orders/{order_id}/reopen", response_model=OrderOut)
def admin_reopen_order(
    order_id: uuid.UUID,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> OrderOut:
    """Reopen an EXPIRED or REJECTED order (e.g. when a customer paid late and contacted support)."""
    order = db.get(Order, order_id)
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")
    if order.status not in {OrderStatus.EXPIRED.value, OrderStatus.REJECTED.value, OrderStatus.CANCELLED.value}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot reopen order in status '{order.status}'.",
        )
    prev = order.status
    order.status = OrderStatus.AWAITING_PAYMENT.value
    order.expires_at = datetime.now(timezone.utc) + timedelta(hours=settings.UNPAID_ORDER_EXPIRY_HOURS)
    record_audit_log(
        db,
        actor_user_id=admin_user.id,
        action="order.reopened",
        entity_type="order",
        entity_id=str(order.id),
        details={"previous_status": prev, "order_number": order.order_number},
    )
    db.commit()
    db.refresh(order)
    return serialize_order(order, include_signed_screenshots=True)


@router.post("/orders/{order_id}/refund", response_model=OrderOut)
def admin_record_refund(
    order_id: uuid.UUID,
    payload: AdminOrderRefundIn,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> OrderOut:
    """Manually record an external UPI/bank refund (excludes refunded orders from revenue)."""
    order = db.get(Order, order_id)
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")
    if order.status not in {OrderStatus.PAID.value, OrderStatus.REFUND_INITIATED.value}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PAID or REFUND_INITIATED orders can be marked for refund.",
        )

    order.status = payload.status
    order.admin_notes = payload.note.strip()
    for p in order.payments:
        if p.status in {PaymentStatus.APPROVED.value, PaymentStatus.REFUND_INITIATED.value}:
            p.status = payload.status
            p.admin_note = payload.note.strip()

    if payload.revoke_library_access:
        entitlements = db.scalars(select(UserLibrary).where(UserLibrary.order_id == order.id)).all()
        for ent in entitlements:
            ent.is_active = False

    record_audit_log(
        db,
        actor_user_id=admin_user.id,
        action=f"order.{payload.status.lower()}",
        entity_type="order",
        entity_id=str(order.id),
        details={"order_number": order.order_number, "note": payload.note, "revoked": payload.revoke_library_access},
    )
    db.commit()
    db.refresh(order)
    return serialize_order(order, include_signed_screenshots=True)


# ---- Customers, Coupons, Reviews, Settings, Reports, Admins, Audit Logs ----


@router.get("/customers", response_model=list[AdminCustomerSummaryOut])
def admin_list_customers(db: Session = Depends(get_db)) -> list[AdminCustomerSummaryOut]:
    users = db.scalars(select(User).order_by(User.created_at.desc())).all()
    order_counts = dict(db.execute(select(Order.user_id, func.count(Order.id)).group_by(Order.user_id)).all())
    lib_counts = dict(
        db.execute(
            select(UserLibrary.user_id, func.count(UserLibrary.id))
            .where(UserLibrary.is_active.is_(True))
            .group_by(UserLibrary.user_id)
        ).all()
    )
    return [
        AdminCustomerSummaryOut(
            id=u.id,
            email=u.email,
            full_name=u.full_name,
            phone=u.phone,
            is_active=u.is_active,
            roles=u.role_names,
            orders_count=int(order_counts.get(u.id, 0)),
            library_count=int(lib_counts.get(u.id, 0)),
            created_at=u.created_at,
            last_login_at=u.last_login_at,
        )
        for u in users
    ]


@router.patch("/customers/{user_id}/status", response_model=AdminCustomerSummaryOut)
def admin_toggle_customer_status(
    user_id: uuid.UUID,
    payload: CustomerStatusUpdateIn,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminCustomerSummaryOut:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found.")
    if user.id == admin_user.id and not payload.is_active:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You cannot deactivate your own admin account.")
    user.is_active = payload.is_active
    record_audit_log(
        db,
        actor_user_id=admin_user.id,
        action="customer.status_changed",
        entity_type="user",
        entity_id=str(user.id),
        details={"is_active": payload.is_active},
    )
    db.commit()
    db.refresh(user)
    return AdminCustomerSummaryOut(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        phone=user.phone,
        is_active=user.is_active,
        roles=user.role_names,
        orders_count=0,
        library_count=0,
        created_at=user.created_at,
        last_login_at=user.last_login_at,
    )


@router.get("/coupons", response_model=list[CouponOut])
def admin_list_coupons(db: Session = Depends(get_db)) -> list[CouponOut]:
    rows = db.scalars(select(Coupon).order_by(Coupon.created_at.desc())).all()
    return [CouponOut.model_validate(c) for c in rows]


@router.post("/coupons", response_model=CouponOut, status_code=status.HTTP_201_CREATED)
def admin_create_coupon(
    payload: CouponIn,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> CouponOut:
    code = payload.code.strip().upper()
    if db.scalar(select(Coupon).where(Coupon.code == code)) is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Coupon code already exists.")
    coupon = Coupon(**{**payload.model_dump(), "code": code})
    db.add(coupon)
    record_audit_log(
        db,
        actor_user_id=admin_user.id,
        action="coupon.created",
        entity_type="coupon",
        entity_id=code,
        details={"discount_type": payload.discount_type, "discount_value": str(payload.discount_value)},
    )
    db.commit()
    db.refresh(coupon)
    return CouponOut.model_validate(coupon)


@router.delete("/coupons/{coupon_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_coupon(coupon_id: uuid.UUID, db: Session = Depends(get_db)) -> None:
    coupon = db.get(Coupon, coupon_id)
    if coupon is not None:
        db.delete(coupon)
        db.commit()


@router.get("/reviews", response_model=list[ReviewOut])
def admin_list_reviews(db: Session = Depends(get_db)) -> list[ReviewOut]:
    rows = db.scalars(select(Review).order_by(Review.created_at.desc())).all()
    return [
        ReviewOut(
            id=r.id,
            book_id=r.book_id,
            reviewer_name=r.user.full_name if r.user else "Verified Reader",
            rating=r.rating,
            title=r.title,
            comment=r.comment,
            verified_purchase=True,
            is_visible=r.is_visible,
            created_at=r.created_at,
        )
        for r in rows
    ]


@router.patch("/reviews/{review_id}", response_model=ReviewOut)
def admin_toggle_review_visibility(
    review_id: uuid.UUID,
    is_visible: bool = Query(...),
    db: Session = Depends(get_db),
) -> ReviewOut:
    r = db.get(Review, review_id)
    if r is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Review not found.")
    r.is_visible = is_visible
    db.commit()
    db.refresh(r)
    return ReviewOut(
        id=r.id,
        book_id=r.book_id,
        reviewer_name=r.user.full_name if r.user else "Verified Reader",
        rating=r.rating,
        title=r.title,
        comment=r.comment,
        verified_purchase=True,
        is_visible=r.is_visible,
        created_at=r.created_at,
    )


@router.get("/settings/upi", response_model=UpiSettingsOut)
def admin_get_upi_settings(db: Session = Depends(get_db)) -> UpiSettingsOut:
    row = db.scalar(select(SiteSetting).where(SiteSetting.key == "upi_settings"))
    data = row.value_json if row and row.value_json else DEFAULT_UPI_SETTINGS
    return UpiSettingsOut(**{**DEFAULT_UPI_SETTINGS, **data})


@router.put("/settings/upi", response_model=UpiSettingsOut)
def admin_update_upi_settings(
    payload: UpiSettingsIn,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> UpiSettingsOut:
    row = db.scalar(select(SiteSetting).where(SiteSetting.key == "upi_settings"))
    if row is None:
        row = SiteSetting(
            key="upi_settings",
            value_json=payload.model_dump(),
            description="Direct UPI merchant checkout configuration",
            updated_by_user_id=admin_user.id,
        )
        db.add(row)
    else:
        row.value_json = payload.model_dump()
        row.updated_by_user_id = admin_user.id
    record_audit_log(
        db,
        actor_user_id=admin_user.id,
        action="settings.upi_updated",
        entity_type="site_setting",
        entity_id="upi_settings",
        details={"upi_id": payload.upi_id, "receiver_name": payload.receiver_name},
    )
    db.commit()
    return payload


@router.post("/settings/upi/upload-qr", response_model=UpiSettingsOut)
async def admin_upload_upi_qr(
    file: UploadFile = File(...),
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> UpiSettingsOut:
    """Upload a merchant UPI QR scanner image (PNG/JPEG/WebP) to public storage and save it to UPI settings."""
    data, content_type = await validate_and_read_upload(
        file, allowed_types=ALLOWED_IMAGE_TYPES, max_bytes=MAX_IMAGE_BYTES
    )
    path, public_url = upload_bytes(
        data=data,
        content_type=content_type,
        folder="upi/qr",
        original_filename=file.filename,
        is_private=False,
    )
    row = db.scalar(select(SiteSetting).where(SiteSetting.key == "upi_settings"))
    current = {**DEFAULT_UPI_SETTINGS, **(row.value_json if row and row.value_json else {})}
    current["qr_image_url"] = public_url or ""

    if row is None:
        row = SiteSetting(
            key="upi_settings",
            value_json=current,
            description="Direct UPI merchant checkout configuration",
            updated_by_user_id=admin_user.id,
        )
        db.add(row)
    else:
        row.value_json = current
        row.updated_by_user_id = admin_user.id

    record_audit_log(
        db,
        actor_user_id=admin_user.id,
        action="settings.upi_qr_uploaded",
        entity_type="site_setting",
        entity_id="upi_settings",
        details={"qr_path": path},
    )
    db.commit()
    return UpiSettingsOut(**current)


@router.get("/settings/site")
def admin_get_site_settings(db: Session = Depends(get_db)) -> dict[str, Any]:
    row = db.scalar(select(SiteSetting).where(SiteSetting.key == "site_settings"))
    return {**DEFAULT_SITE_SETTINGS, **(row.value_json if row and row.value_json else {})}


@router.put("/settings/site")
def admin_update_site_settings(
    payload: SiteSettingsIn,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    row = db.scalar(select(SiteSetting).where(SiteSetting.key == "site_settings"))
    if row is None:
        row = SiteSetting(
            key="site_settings",
            value_json=payload.model_dump(),
            description="General 9X Shelf platform settings",
            updated_by_user_id=admin_user.id,
        )
        db.add(row)
    else:
        row.value_json = payload.model_dump()
        row.updated_by_user_id = admin_user.id
    db.commit()
    return payload.model_dump()


@router.get("/reports/orders.csv")
def admin_export_orders_csv(db: Session = Depends(get_db)) -> StreamingResponse:
    orders = db.scalars(select(Order).order_by(Order.created_at.desc())).all()
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "Order Number",
            "Created UTC",
            "Customer Name",
            "Customer Email",
            "Book Title",
            "Status",
            "Subtotal INR",
            "Discount INR",
            "Total INR",
            "UTR Reference",
            "Paid UTC",
        ]
    )
    for o in orders:
        writer.writerow(
            [
                o.order_number,
                o.created_at.isoformat(),
                o.user.full_name if o.user else "",
                o.user.email if o.user else "",
                o.items[0].book_title_snapshot if o.items else "",
                o.status,
                str(o.subtotal_amount),
                str(o.discount_amount),
                str(o.total_amount),
                o.locked_utr or "",
                o.paid_at.isoformat() if o.paid_at else "",
            ]
        )
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="9xshelf-orders-report.csv"'},
    )


@router.get("/admins", response_model=list[AdminCustomerSummaryOut])
def admin_list_admins(db: Session = Depends(get_db)) -> list[AdminCustomerSummaryOut]:
    users = db.scalars(select(User).order_by(User.created_at.asc())).all()
    admins = [u for u in users if u.is_admin]
    return [
        AdminCustomerSummaryOut(
            id=u.id,
            email=u.email,
            full_name=u.full_name,
            phone=u.phone,
            is_active=u.is_active,
            roles=u.role_names,
            orders_count=0,
            library_count=0,
            created_at=u.created_at,
            last_login_at=u.last_login_at,
        )
        for u in admins
    ]


@router.post("/admins/promote", response_model=AdminCustomerSummaryOut)
def admin_promote_user(
    payload: AdminPromoteIn,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminCustomerSummaryOut:
    target = db.scalar(select(User).where(User.email == payload.email.strip().lower()))
    if target is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User must sign in at least once before being promoted to admin.",
        )
    _, admin_role = ensure_default_roles(db)
    if not target.is_admin:
        db.add(UserRole(user_id=target.id, role_id=admin_role.id))
        record_audit_log(
            db,
            actor_user_id=admin_user.id,
            action="admin.promoted",
            entity_type="user",
            entity_id=str(target.id),
            details={"email": target.email},
        )
        db.commit()
        db.refresh(target)
    return AdminCustomerSummaryOut(
        id=target.id,
        email=target.email,
        full_name=target.full_name,
        phone=target.phone,
        is_active=target.is_active,
        roles=target.role_names,
        orders_count=0,
        library_count=0,
        created_at=target.created_at,
        last_login_at=target.last_login_at,
    )


@router.get("/audit-logs", response_model=list[AuditLogOut])
def admin_list_audit_logs(
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
) -> list[AuditLogOut]:
    rows = db.scalars(select(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit)).all()
    actor_ids = {r.actor_user_id for r in rows if r.actor_user_id is not None}
    emails = (
        {u.id: u.email for u in db.scalars(select(User).where(User.id.in_(actor_ids))).all()}
        if actor_ids
        else {}
    )
    return [
        AuditLogOut(
            id=r.id,
            actor_user_id=r.actor_user_id,
            actor_email=emails.get(r.actor_user_id) if r.actor_user_id else None,
            action=r.action,
            entity_type=r.entity_type,
            entity_id=r.entity_id,
            details_json=r.details_json or {},
            ip_address=r.ip_address,
            created_at=r.created_at,
        )
        for r in rows
    ]
