"""Order creation (with server-side price snapshot), listing, cancellation, and unpaid expiry enforcement."""

import secrets
import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.catalog import Book
from app.models.commerce import Coupon, CouponRedemption, Order, OrderItem, OrderStatus
from app.models.reader import UserLibrary
from app.models.user import User
from app.schemas.commerce import OrderCreateIn, OrderOut
from app.services.email import send_order_created_email
from app.services.serializers import serialize_order

router = APIRouter(prefix="/orders", tags=["Orders"])


def _generate_order_number() -> str:
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d")
    suffix = secrets.token_hex(3).upper()
    return f"9XS-{stamp}-{suffix}"


def expire_stale_unpaid_orders(db: Session, orders: list[Order]) -> None:
    """Only unpaid (AWAITING_PAYMENT) orders past expires_at can expire."""
    now = datetime.now(timezone.utc)
    dirty = False
    for order in orders:
        if order.status == OrderStatus.AWAITING_PAYMENT.value and order.expires_at:
            exp = order.expires_at
            if exp.tzinfo is None:
                exp = exp.replace(tzinfo=timezone.utc)
            if exp < now:
                order.status = OrderStatus.EXPIRED.value
                dirty = True
    if dirty:
        db.commit()


@router.post("", response_model=OrderOut, status_code=status.HTTP_201_CREATED)
def create_order(
    payload: OrderCreateIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OrderOut:
    """
    Create an order strictly from server-side catalog pricing.
    Never accepts or trusts a frontend-supplied price.
    """
    book = db.get(Book, payload.book_id)
    if book is None or not book.is_published or book.is_archived:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="This book is not available for purchase.",
        )

    if not book.is_purchasable:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This book cannot be purchased until its content, rights, and pricing are finalized.",
        )

    existing_entitlement = db.scalar(
        select(UserLibrary).where(
            UserLibrary.user_id == current_user.id,
            UserLibrary.book_id == book.id,
            UserLibrary.is_active.is_(True),
        )
    )
    if existing_entitlement is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You already own this book in your 9X Shelf Library.",
        )

    subtotal = Decimal(book.effective_price).quantize(Decimal("0.01"))
    discount = Decimal("0.00")
    applied_coupon: Coupon | None = None

    if payload.coupon_code and payload.coupon_code.strip():
        code = payload.coupon_code.strip().upper()
        coupon = db.scalar(select(Coupon).where(Coupon.code == code, Coupon.is_active.is_(True)))
        now = datetime.now(timezone.utc)
        if coupon is None:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or inactive coupon code.")
        if coupon.starts_at:
            starts = coupon.starts_at if coupon.starts_at.tzinfo else coupon.starts_at.replace(tzinfo=timezone.utc)
            if now < starts:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="This coupon is not active yet.")
        if coupon.expires_at:
            ends = coupon.expires_at if coupon.expires_at.tzinfo else coupon.expires_at.replace(tzinfo=timezone.utc)
            if now > ends:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="This coupon has expired.")
        if coupon.max_uses is not None and coupon.used_count >= coupon.max_uses:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="This coupon has reached its usage limit.")
        if subtotal < Decimal(coupon.min_order_amount):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Minimum order amount of INR {coupon.min_order_amount} required for this coupon.",
            )

        if coupon.discount_type == "percentage":
            discount = (subtotal * Decimal(coupon.discount_value) / Decimal("100")).quantize(Decimal("0.01"))
        else:
            discount = min(subtotal, Decimal(coupon.discount_value)).quantize(Decimal("0.01"))
        applied_coupon = coupon

    total = max(Decimal("1.00"), (subtotal - discount)).quantize(Decimal("0.01"))

    order = Order(
        order_number=_generate_order_number(),
        user_id=current_user.id,
        status=OrderStatus.AWAITING_PAYMENT.value,
        subtotal_amount=subtotal,
        discount_amount=discount,
        total_amount=total,
        currency="INR",
        coupon_id=applied_coupon.id if applied_coupon else None,
        expires_at=datetime.now(timezone.utc) + timedelta(hours=settings.UNPAID_ORDER_EXPIRY_HOURS),
    )
    db.add(order)
    db.flush()

    db.add(
        OrderItem(
            order_id=order.id,
            book_id=book.id,
            book_title_snapshot=book.title,
            unit_price_snapshot=Decimal(book.price_inr).quantize(Decimal("0.01")),
            final_price_snapshot=total,
        )
    )

    if applied_coupon is not None:
        applied_coupon.used_count += 1
        db.add(
            CouponRedemption(
                coupon_id=applied_coupon.id,
                user_id=current_user.id,
                order_id=order.id,
                discount_applied=discount,
            )
        )

    db.commit()
    db.refresh(order)

    send_order_created_email(
        current_user.email, current_user.full_name, order.order_number, book.title, order.total_amount
    )

    return serialize_order(order)


@router.get("", response_model=list[OrderOut])
def list_my_orders(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[OrderOut]:
    orders = list(
        db.scalars(
            select(Order)
            .where(Order.user_id == current_user.id)
            .order_by(Order.created_at.desc())
        ).all()
    )
    expire_stale_unpaid_orders(db, orders)
    return [serialize_order(o) for o in orders]


@router.get("/{order_id}", response_model=OrderOut)
def get_order_detail(
    order_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OrderOut:
    order = db.get(Order, order_id)
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    if order.user_id != current_user.id and not current_user.is_admin:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to view this order")
    expire_stale_unpaid_orders(db, [order])
    return serialize_order(order, include_signed_screenshots=True)


@router.post("/{order_id}/cancel", response_model=OrderOut)
def cancel_unpaid_order(
    order_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OrderOut:
    order = db.get(Order, order_id)
    if order is None or order.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    if order.status != OrderStatus.AWAITING_PAYMENT.value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only unpaid orders awaiting payment can be cancelled.",
        )
    order.status = OrderStatus.CANCELLED.value
    db.commit()
    db.refresh(order)
    return serialize_order(order)
