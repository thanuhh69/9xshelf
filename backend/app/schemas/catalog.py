"""Catalog, book, concept, chapter, category, author, and review schemas."""

import uuid
from datetime import datetime
from decimal import Decimal
from typing import Any, Optional

from pydantic import BaseModel, ConfigDict, Field


class CategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    slug: str
    description: str
    display_order: int = 0
    is_active: bool = True
    book_count: int = 0


class CategoryIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    slug: str = Field(min_length=2, max_length=140, pattern=r"^[a-z0-9-]+$")
    description: str = Field(default="", max_length=1000)
    display_order: int = 0
    is_active: bool = True


class AuthorOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    slug: str
    bio: str
    avatar_url: Optional[str] = None
    website: Optional[str] = None


class AuthorIn(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    slug: str = Field(min_length=2, max_length=180, pattern=r"^[a-z0-9-]+$")
    bio: str = Field(default="", max_length=2000)
    avatar_url: Optional[str] = Field(default=None, max_length=512)
    website: Optional[str] = Field(default=None, max_length=512)


class ConceptIn(BaseModel):
    order_index: int = Field(ge=1, le=50)
    title: str = Field(min_length=2, max_length=200)
    summary: str = Field(min_length=4, max_length=600)
    chapter_label: str = Field(min_length=1, max_length=80)


class ConceptOut(BaseModel):
    id: uuid.UUID
    order: int
    title: str
    summary: str
    chapter_label: str


class ChapterIn(BaseModel):
    chapter_number: int = Field(ge=1, le=200)
    title: str = Field(min_length=2, max_length=255)
    summary: str = Field(default="", max_length=1000)
    start_page: Optional[int] = Field(default=None, ge=1)


class ChapterOut(BaseModel):
    id: uuid.UUID
    number: int
    title: str
    summary: str
    start_page: Optional[int] = None


class ReviewIn(BaseModel):
    rating: int = Field(ge=1, le=5)
    title: Optional[str] = Field(default=None, max_length=160)
    comment: str = Field(min_length=8, max_length=2000)


class ReviewOut(BaseModel):
    id: uuid.UUID
    book_id: uuid.UUID
    reviewer_name: str
    rating: int
    title: Optional[str] = None
    comment: str
    verified_purchase: bool = True
    is_visible: bool = True
    created_at: datetime


class BookOut(BaseModel):
    id: uuid.UUID
    slug: str
    title: str
    subtitle: Optional[str] = None
    author_name: str
    authors: list[AuthorOut] = []
    category: CategoryOut
    short_summary: str
    description: str
    price_inr: Decimal
    discount_price_inr: Optional[Decimal] = None
    effective_price_inr: Decimal
    language: str
    page_count: Optional[int] = None
    isbn: Optional[str] = None
    edition_label: Optional[str] = None
    accent_color: str
    cover_image_url: Optional[str] = None
    preview_pdf_url: Optional[str] = None
    has_original_pdf: bool = False
    rights_confirmed: bool = False
    is_featured: bool
    is_published: bool
    is_archived: bool
    is_purchasable: bool
    sales_count: int = 0
    published_at: Optional[datetime] = None
    concepts: list[ConceptOut] = []
    chapters: list[ChapterOut] = []
    preview_pages: list[dict[str, Any]] = []
    reviews: list[ReviewOut] = []


class PaginatedBooksOut(BaseModel):
    items: list[BookOut]
    total: int
    page: int
    page_size: int
    total_pages: int


class AdminBookCreateIn(BaseModel):
    title: str = Field(min_length=2, max_length=255)
    slug: str = Field(min_length=2, max_length=200, pattern=r"^[a-z0-9-]+$")
    subtitle: Optional[str] = Field(default=None, max_length=400)
    short_summary: str = Field(default="", max_length=1200)
    description: str = Field(default="", max_length=8000)
    category_id: uuid.UUID
    author_ids: list[uuid.UUID] = []
    price_inr: Decimal = Field(gt=0, max_digits=10, decimal_places=2)
    discount_price_inr: Optional[Decimal] = Field(default=None, ge=0, max_digits=10, decimal_places=2)
    language: str = Field(default="English", max_length=64)
    page_count: Optional[int] = Field(default=None, ge=1)
    isbn: Optional[str] = Field(default=None, max_length=32)
    edition_label: Optional[str] = Field(default=None, max_length=120)
    accent_color: str = Field(default="#D6AE63", max_length=24)
    rights_confirmed: bool = False
    is_featured: bool = False
    is_published: bool = False
    is_archived: bool = False
    preview_pages: Optional[list[dict[str, Any]]] = None


class AdminBookUpdateIn(BaseModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=255)
    slug: Optional[str] = Field(default=None, min_length=2, max_length=200, pattern=r"^[a-z0-9-]+$")
    subtitle: Optional[str] = Field(default=None, max_length=400)
    short_summary: Optional[str] = Field(default=None, max_length=1200)
    description: Optional[str] = Field(default=None, max_length=8000)
    category_id: Optional[uuid.UUID] = None
    author_ids: Optional[list[uuid.UUID]] = None
    price_inr: Optional[Decimal] = Field(default=None, gt=0, max_digits=10, decimal_places=2)
    discount_price_inr: Optional[Decimal] = Field(default=None, ge=0, max_digits=10, decimal_places=2)
    language: Optional[str] = Field(default=None, max_length=64)
    page_count: Optional[int] = Field(default=None, ge=1)
    isbn: Optional[str] = Field(default=None, max_length=32)
    edition_label: Optional[str] = Field(default=None, max_length=120)
    accent_color: Optional[str] = Field(default=None, max_length=24)
    rights_confirmed: Optional[bool] = None
    is_featured: Optional[bool] = None
    is_published: Optional[bool] = None
    is_archived: Optional[bool] = None
    preview_pages: Optional[list[dict[str, Any]]] = None
