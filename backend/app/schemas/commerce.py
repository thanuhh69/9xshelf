"""Order, Direct UPI checkout, payment submission, and coupon schemas."""

import uuid
from datetime import datetime
from decimal import Decimal
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class UpiSettingsOut(BaseModel):
    upi_id: str
    receiver_name: str
    mobile_upi_number: str = ""
    qr_image_url: str = ""
    instructions: str = ""
    active_methods: list[str] = ["qr", "upi_id", "upi_intent"]


class UpiSettingsIn(UpiSettingsOut):
    pass


class OrderCreateIn(BaseModel):
    book_id: uuid.UUID
    coupon_code: Optional[str] = Field(default=None, max_length=50)


class OrderItemOut(BaseModel):
    id: uuid.UUID
    book_id: uuid.UUID
    book_slug: Optional[str] = None
    book_title_snapshot: str
    unit_price_snapshot: Decimal
    final_price_snapshot: Decimal
    cover_image_url: Optional[str] = None


class PaymentSubmissionOut(BaseModel):
    id: uuid.UUID
    order_id: uuid.UUID
    order_number: Optional[str] = None
    user_id: uuid.UUID
    customer_name: Optional[str] = None
    customer_email: Optional[str] = None
    book_title: Optional[str] = None
    utr_reference: str
    amount_submitted: Decimal
    payer_upi_id: Optional[str] = None
    has_screenshot: bool = False
    screenshot_signed_url: Optional[str] = None
    status: str
    attempt_number: int
    admin_note: Optional[str] = None
    rejection_reason: Optional[str] = None
    verified_at: Optional[datetime] = None
    created_at: datetime


class OrderOut(BaseModel):
    id: uuid.UUID
    order_number: str
    user_id: uuid.UUID
    customer_name: Optional[str] = None
    customer_email: Optional[str] = None
    status: str
    subtotal_amount: Decimal
    discount_amount: Decimal
    total_amount: Decimal
    currency: str
    locked_utr: Optional[str] = None
    expires_at: Optional[datetime] = None
    paid_at: Optional[datetime] = None
    admin_notes: Optional[str] = None
    created_at: datetime
    items: list[OrderItemOut] = []
    payments: list[PaymentSubmissionOut] = []


class AdminPaymentApproveIn(BaseModel):
    admin_note: Optional[str] = Field(default=None, max_length=1000)


class AdminPaymentRejectIn(BaseModel):
    rejection_reason: str = Field(min_length=4, max_length=1000)
    admin_note: Optional[str] = Field(default=None, max_length=1000)


class AdminOrderRefundIn(BaseModel):
    status: str = Field(pattern=r"^(REFUND_INITIATED|REFUNDED)$")
    note: str = Field(min_length=3, max_length=1000)
    revoke_library_access: bool = True


class CouponIn(BaseModel):
    code: str = Field(min_length=2, max_length=50)
    description: str = Field(default="", max_length=255)
    discount_type: str = Field(pattern=r"^(percentage|fixed)$")
    discount_value: Decimal = Field(gt=0, max_digits=10, decimal_places=2)
    min_order_amount: Decimal = Field(default=Decimal("0.00"), ge=0)
    max_uses: Optional[int] = Field(default=None, ge=1)
    starts_at: Optional[datetime] = None
    expires_at: Optional[datetime] = None
    is_active: bool = True


class CouponOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    code: str
    description: str
    discount_type: str
    discount_value: Decimal
    min_order_amount: Decimal
    max_uses: Optional[int] = None
    used_count: int
    starts_at: Optional[datetime] = None
    expires_at: Optional[datetime] = None
    is_active: bool
    created_at: datetime
