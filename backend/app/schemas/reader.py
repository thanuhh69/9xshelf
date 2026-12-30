"""Library, PDF reader signed access, progress, bookmarks, wishlist, and dashboard schemas."""

import uuid
from datetime import datetime
from decimal import Decimal
from typing import Optional

from pydantic import BaseModel, Field


class ReadingProgressIn(BaseModel):
    current_page: int = Field(ge=1)
    total_pages: int = Field(ge=1)


class ReadingProgressOut(BaseModel):
    book_id: uuid.UUID
    book_title: Optional[str] = None
    book_slug: Optional[str] = None
    current_page: int
    total_pages: int
    percent_complete: Decimal
    status: str
    last_read_at: datetime


class BookmarkIn(BaseModel):
    page_number: int = Field(ge=1)
    label: str = Field(default="", max_length=160)
    note: Optional[str] = Field(default=None, max_length=1000)


class BookmarkOut(BaseModel):
    id: uuid.UUID
    book_id: uuid.UUID
    book_title: Optional[str] = None
    page_number: int
    label: str
    note: Optional[str] = None
    created_at: datetime


class LibraryItemOut(BaseModel):
    entitlement_id: uuid.UUID
    book_id: uuid.UUID
    slug: str
    title: str
    subtitle: Optional[str] = None
    author_name: str
    category_name: str
    cover_image_url: Optional[str] = None
    accent_color: str
    page_count: Optional[int] = None
    granted_at: datetime
    current_page: int = 1
    total_pages: int = 1
    percent_complete: Decimal = Decimal("0.00")
    reading_status: str = "not_started"
    last_read_at: Optional[datetime] = None


class SignedAccessOut(BaseModel):
    book_id: uuid.UUID
    url: str
    expires_in_seconds: int
    filename: Optional[str] = None


class WishlistItemOut(BaseModel):
    id: uuid.UUID
    book_id: uuid.UUID
    slug: str
    title: str
    author_name: str
    category_name: str
    price_inr: Decimal
    discount_price_inr: Optional[Decimal] = None
    cover_image_url: Optional[str] = None
    created_at: datetime


class DownloadRecordOut(BaseModel):
    id: uuid.UUID
    book_id: uuid.UUID
    book_title: str
    downloaded_at: datetime


class DashboardOverviewOut(BaseModel):
    total_purchased: int
    currently_reading: int
    completed: int
    average_progress_percent: Decimal
    continue_reading: Optional[LibraryItemOut] = None
    recently_opened: list[LibraryItemOut] = []
    recent_purchases: list[LibraryItemOut] = []
    wishlist_count: int
    pending_payments_count: int
    downloads_count: int
