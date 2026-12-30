"""Admin analytics, audit logs, and site settings schemas."""

import uuid
from datetime import datetime
from decimal import Decimal
from typing import Any, Optional

from pydantic import BaseModel, Field


class PopularBookMetric(BaseModel):
    book_id: uuid.UUID
    title: str
    slug: str
    paid_orders_count: int
    revenue_inr: Decimal


class AdminAnalyticsOut(BaseModel):
    total_books: int
    published_books: int
    total_customers: int
    total_orders: int
    pending_payments: int
    approved_payments: int
    rejected_payments: int
    approved_revenue_inr: Decimal
    recent_orders: list[dict[str, Any]]
    popular_books: list[PopularBookMetric]


class AuditLogOut(BaseModel):
    id: uuid.UUID
    actor_user_id: Optional[uuid.UUID] = None
    actor_email: Optional[str] = None
    action: str
    entity_type: str
    entity_id: Optional[str] = None
    details_json: dict[str, Any] = {}
    ip_address: Optional[str] = None
    created_at: datetime


class SiteSettingsIn(BaseModel):
    brand_name: str = Field(default="9X Shelf by Quantum9X", max_length=120)
    tagline: str = Field(default="Discover. Read. Grow.", max_length=160)
    support_email: str = Field(default="support@quantum9x.com", max_length=160)
    support_hours: str = Field(default="9:00 AM – 9:00 PM IST", max_length=120)


class AdminPromoteIn(BaseModel):
    email: str = Field(min_length=3, max_length=255)
