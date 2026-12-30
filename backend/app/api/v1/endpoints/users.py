"""User profile and customer dashboard overview endpoints."""

from decimal import Decimal

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.commerce import PaymentStatus, PaymentSubmission
from app.models.reader import Download, ReadingProgress, UserLibrary, Wishlist
from app.models.user import User
from app.schemas.reader import DashboardOverviewOut
from app.schemas.user import UserOut, UserUpdateIn
from app.services.serializers import serialize_library_item, serialize_user

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)) -> UserOut:
    return serialize_user(current_user)


@router.patch("/me", response_model=UserOut)
def update_me(
    payload: UserUpdateIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserOut:
    if payload.full_name is not None:
        current_user.full_name = payload.full_name.strip()
    if payload.phone is not None:
        current_user.phone = payload.phone.strip() or None
    if payload.avatar_url is not None:
        current_user.avatar_url = payload.avatar_url.strip() or None

    db.add(current_user)
    db.commit()
    db.refresh(current_user)
    return serialize_user(current_user)


@router.get("/me/dashboard", response_model=DashboardOverviewOut)
def get_customer_dashboard(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DashboardOverviewOut:
    entitlements = db.scalars(
        select(UserLibrary)
        .where(UserLibrary.user_id == current_user.id, UserLibrary.is_active.is_(True))
        .order_by(UserLibrary.granted_at.desc())
    ).all()

    progress_rows = db.scalars(
        select(ReadingProgress).where(ReadingProgress.user_id == current_user.id)
    ).all()
    progress_by_book = {p.book_id: p for p in progress_rows}

    library_items = [
        serialize_library_item(ent, progress_by_book.get(ent.book_id)) for ent in entitlements
    ]

    currently_reading = sum(1 for item in library_items if item.reading_status == "reading")
    completed = sum(1 for item in library_items if item.reading_status == "completed")
    avg_progress = (
        (sum((Decimal(item.percent_complete) for item in library_items), Decimal("0")) / len(library_items)).quantize(Decimal("0.01"))
        if library_items
        else Decimal("0.00")
    )

    opened_items = [item for item in library_items if item.last_read_at is not None]
    opened_items.sort(key=lambda x: x.last_read_at, reverse=True)

    continue_reading = next(
        (item for item in opened_items if item.reading_status != "completed"),
        opened_items[0] if opened_items else (library_items[0] if library_items else None),
    )

    wishlist_count = int(
        db.scalar(select(func.count(Wishlist.id)).where(Wishlist.user_id == current_user.id)) or 0
    )
    pending_payments_count = int(
        db.scalar(
            select(func.count(PaymentSubmission.id)).where(
                PaymentSubmission.user_id == current_user.id,
                PaymentSubmission.status == PaymentStatus.PENDING_VERIFICATION.value,
            )
        )
        or 0
    )
    downloads_count = int(
        db.scalar(select(func.count(Download.id)).where(Download.user_id == current_user.id)) or 0
    )

    return DashboardOverviewOut(
        total_purchased=len(library_items),
        currently_reading=currently_reading,
        completed=completed,
        average_progress_percent=avg_progress,
        continue_reading=continue_reading,
        recently_opened=opened_items[:4],
        recent_purchases=library_items[:4],
        wishlist_count=wishlist_count,
        pending_payments_count=pending_payments_count,
        downloads_count=downloads_count,
    )
