"""Direct UPI payment submission & customer status tracking (manual admin verification required)."""

import re
import uuid
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.commerce import (
    Order,
    OrderStatus,
    PaymentStatus,
    PaymentSubmission,
    PaymentVerificationLog,
)
from app.models.user import User
from app.schemas.commerce import PaymentSubmissionOut
from app.services.audit import record_audit_log
from app.services.email import send_payment_submitted_email
from app.services.serializers import serialize_payment
from app.services.storage import (
    ALLOWED_IMAGE_TYPES,
    MAX_IMAGE_BYTES,
    upload_bytes,
    validate_and_read_upload,
)

router = APIRouter(prefix="/payments", tags=["Payments"])

UTR_REGEX = re.compile(r"^[A-Z0-9]{8,35}$")


@router.post("/submit", response_model=PaymentSubmissionOut, status_code=status.HTTP_201_CREATED)
async def submit_upi_payment(
    request: Request,
    order_id: uuid.UUID = Form(...),
    utr_reference: str = Form(...),
    payer_upi_id: Optional[str] = Form(default=None),
    screenshot: Optional[UploadFile] = File(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PaymentSubmissionOut:
    """
    Submit Direct UPI UTR reference (+ optional screenshot stored in private bucket).
    - Validates UTR format.
    - Blocks reusing a UTR across DIFFERENT orders (409).
    - Allows the SAME order to resubmit a corrected or same UTR after rejection.
    - NEVER auto-approves; transitions order & payment to PENDING_VERIFICATION.
    """
    order = db.get(Order, order_id)
    if order is None or order.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")

    if order.status not in {OrderStatus.AWAITING_PAYMENT.value, OrderStatus.REJECTED.value}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot submit payment while order status is '{order.status}'.",
        )

    cleaned_utr = re.sub(r"\s+", "", utr_reference).upper()
    if not UTR_REGEX.match(cleaned_utr):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Invalid UTR reference. Enter 8 to 35 alphanumeric characters from your UPI transaction receipt.",
        )

    # Check cross-order UTR collision across BOTH orders.locked_utr and historical payment_submissions
    conflicting_order = db.scalar(
        select(Order).where(Order.locked_utr == cleaned_utr, Order.id != order.id)
    )
    conflicting_submission = db.scalar(
        select(PaymentSubmission).where(
            PaymentSubmission.utr_reference == cleaned_utr,
            PaymentSubmission.order_id != order.id,
        )
    )
    if conflicting_order is not None or conflicting_submission is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This UTR reference has already been submitted for a different order.",
        )

    screenshot_path: Optional[str] = None
    if screenshot is not None and screenshot.filename:
        data, content_type = await validate_and_read_upload(
            screenshot, allowed_types=ALLOWED_IMAGE_TYPES, max_bytes=MAX_IMAGE_BYTES
        )
        screenshot_path, _ = upload_bytes(
            data=data,
            content_type=content_type,
            folder=f"payments/{order.order_number}",
            original_filename=screenshot.filename,
            is_private=True,
        )

    previous_attempts = int(
        db.scalar(
            select(func.count(PaymentSubmission.id)).where(PaymentSubmission.order_id == order.id)
        )
        or 0
    )
    previous_order_status = order.status

    submission = PaymentSubmission(
        order_id=order.id,
        user_id=current_user.id,
        utr_reference=cleaned_utr,
        amount_submitted=order.total_amount,
        screenshot_path=screenshot_path,
        payer_upi_id=payer_upi_id.strip() if payer_upi_id and payer_upi_id.strip() else None,
        status=PaymentStatus.PENDING_VERIFICATION.value,
        attempt_number=previous_attempts + 1,
    )
    db.add(submission)
    db.flush()

    order.locked_utr = cleaned_utr
    order.status = OrderStatus.PENDING_VERIFICATION.value

    db.add(
        PaymentVerificationLog(
            payment_submission_id=submission.id,
            order_id=order.id,
            actor_user_id=current_user.id,
            action="payment.submitted" if previous_attempts == 0 else "payment.resubmitted",
            previous_status=previous_order_status,
            new_status=PaymentStatus.PENDING_VERIFICATION.value,
            utr_reference=cleaned_utr,
            amount=order.total_amount,
            note="Customer submitted UPI UTR for manual verification",
        )
    )
    record_audit_log(
        db,
        actor_user_id=current_user.id,
        action="payment.submitted",
        entity_type="payment_submission",
        entity_id=str(submission.id),
        details={
            "order_id": str(order.id),
            "order_number": order.order_number,
            "utr_reference": cleaned_utr,
            "attempt_number": submission.attempt_number,
        },
        ip_address=request.client.host if request.client else None,
    )

    db.commit()
    db.refresh(submission)

    send_payment_submitted_email(
        current_user.email,
        current_user.full_name,
        order.order_number,
        cleaned_utr,
        order.total_amount,
    )

    return serialize_payment(submission, include_signed_screenshot=True)


@router.get("", response_model=list[PaymentSubmissionOut])
def list_my_payments(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[PaymentSubmissionOut]:
    rows = db.scalars(
        select(PaymentSubmission)
        .where(PaymentSubmission.user_id == current_user.id)
        .order_by(PaymentSubmission.created_at.desc())
    ).all()
    return [serialize_payment(r, include_signed_screenshot=True) for r in rows]


@router.get("/{payment_id}", response_model=PaymentSubmissionOut)
def get_payment_detail(
    payment_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PaymentSubmissionOut:
    row = db.get(PaymentSubmission, payment_id)
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment submission not found")
    if row.user_id != current_user.id and not current_user.is_admin:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to view this payment")
    return serialize_payment(row, include_signed_screenshot=True)
