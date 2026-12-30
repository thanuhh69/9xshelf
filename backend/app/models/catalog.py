"""Catalog models: categories, authors, books, book_authors, book_concepts, book_chapters."""

import uuid
from datetime import datetime
from decimal import Decimal
from typing import Any, Optional

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import UUIDTimestampMixin


class Category(UUIDTimestampMixin, Base):
    __tablename__ = "categories"

    name: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    slug: Mapped[str] = mapped_column(String(140), unique=True, nullable=False, index=True)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    display_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    books: Mapped[list["Book"]] = relationship("Book", back_populates="category")


class Author(UUIDTimestampMixin, Base):
    __tablename__ = "authors"

    name: Mapped[str] = mapped_column(String(160), nullable=False)
    slug: Mapped[str] = mapped_column(String(180), unique=True, nullable=False, index=True)
    bio: Mapped[str] = mapped_column(Text, nullable=False, default="")
    avatar_url: Mapped[Optional[str]] = mapped_column(String(1024), nullable=True)
    website: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)

    book_links: Mapped[list["BookAuthor"]] = relationship("BookAuthor", back_populates="author")


class Book(UUIDTimestampMixin, Base):
    __tablename__ = "books"
    __table_args__ = (
        Index("ix_books_published_archived", "is_published", "is_archived"),
        Index("ix_books_category_published", "category_id", "is_published"),
        Index("ix_books_price", "price_inr"),
        Index("ix_books_language", "language"),
    )

    slug: Mapped[str] = mapped_column(String(200), unique=True, nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    subtitle: Mapped[Optional[str]] = mapped_column(String(400), nullable=True)
    short_summary: Mapped[str] = mapped_column(Text, nullable=False, default="")
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")

    category_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("categories.id", ondelete="RESTRICT"), nullable=False
    )

    price_inr: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    discount_price_inr: Mapped[Optional[Decimal]] = mapped_column(Numeric(10, 2), nullable=True)
    language: Mapped[str] = mapped_column(String(64), nullable=False, default="English")
    page_count: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    isbn: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    edition_label: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    accent_color: Mapped[str] = mapped_column(String(24), nullable=False, default="#D6AE63")

    # Storage paths: covers & previews in public bucket; original PDF strictly in private bucket
    cover_path: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)
    cover_url: Mapped[Optional[str]] = mapped_column(String(1024), nullable=True)
    original_pdf_path: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)
    preview_pdf_path: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)
    preview_pdf_url: Mapped[Optional[str]] = mapped_column(String(1024), nullable=True)
    preview_pages_json: Mapped[Optional[list[dict[str, Any]]]] = mapped_column(JSON, nullable=True)

    # Publishing & rights gating (a book cannot be sold until content, rights & price are complete)
    rights_confirmed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_featured: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_published: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_archived: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    published_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    category: Mapped["Category"] = relationship("Category", back_populates="books", lazy="selectin")
    author_links: Mapped[list["BookAuthor"]] = relationship(
        "BookAuthor",
        back_populates="book",
        cascade="all, delete-orphan",
        order_by="BookAuthor.display_order",
        lazy="selectin",
    )
    concepts: Mapped[list["BookConcept"]] = relationship(
        "BookConcept",
        back_populates="book",
        cascade="all, delete-orphan",
        order_by="BookConcept.order_index",
        lazy="selectin",
    )
    chapters: Mapped[list["BookChapter"]] = relationship(
        "BookChapter",
        back_populates="book",
        cascade="all, delete-orphan",
        order_by="BookChapter.chapter_number",
        lazy="selectin",
    )

    @property
    def effective_price(self) -> Decimal:
        if self.discount_price_inr is not None and self.discount_price_inr < self.price_inr:
            return self.discount_price_inr
        return self.price_inr

    @property
    def is_purchasable(self) -> bool:
        return bool(
            self.is_published
            and not self.is_archived
            and self.rights_confirmed
            and self.original_pdf_path
            and self.price_inr > Decimal("0")
        )

    @property
    def author_names_display(self) -> str:
        names = [link.author.name for link in self.author_links if link.author is not None]
        return ", ".join(names) if names else "Quantum9X Editorial"


class BookAuthor(UUIDTimestampMixin, Base):
    __tablename__ = "book_authors"
    __table_args__ = (UniqueConstraint("book_id", "author_id", name="uq_book_authors_pair"),)

    book_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("books.id", ondelete="CASCADE"), nullable=False
    )
    author_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("authors.id", ondelete="CASCADE"), nullable=False
    )
    display_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    book: Mapped["Book"] = relationship("Book", back_populates="author_links")
    author: Mapped["Author"] = relationship("Author", back_populates="book_links", lazy="selectin")


class BookConcept(UUIDTimestampMixin, Base):
    __tablename__ = "book_concepts"
    __table_args__ = (Index("ix_book_concepts_book_order", "book_id", "order_index"),)

    book_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("books.id", ondelete="CASCADE"), nullable=False
    )
    order_index: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    chapter_label: Mapped[str] = mapped_column(String(80), nullable=False)

    book: Mapped["Book"] = relationship("Book", back_populates="concepts")


class BookChapter(UUIDTimestampMixin, Base):
    __tablename__ = "book_chapters"
    __table_args__ = (Index("ix_book_chapters_book_num", "book_id", "chapter_number"),)

    book_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("books.id", ondelete="CASCADE"), nullable=False
    )
    chapter_number: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False, default="")
    start_page: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)

    book: Mapped["Book"] = relationship("Book", back_populates="chapters")
