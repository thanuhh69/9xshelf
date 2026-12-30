"""Database engine, session factory, and connectivity health checks."""

from collections.abc import Generator
from typing import Optional

from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import settings


class Base(DeclarativeBase):
    """Base declarative class for all SQLAlchemy ORM models."""


_engine: Optional[Engine] = None
_session_factory: Optional[sessionmaker[Session]] = None


def init_engine(database_url: Optional[str] = None) -> Optional[Engine]:
    """Initialize SQLAlchemy engine lazily when DATABASE_URL is configured."""
    global _engine, _session_factory
    url = database_url if database_url is not None else settings.DATABASE_URL
    if not url:
        _engine = None
        _session_factory = None
        return None

    connect_args = {}
    if url.startswith("sqlite"):
        connect_args = {"check_same_thread": False}

    _engine = create_engine(
        url,
        pool_pre_ping=True,
        connect_args=connect_args,
    )
    _session_factory = sessionmaker(
        bind=_engine,
        autoflush=False,
        autocommit=False,
        expire_on_commit=False,
    )
    return _engine


def get_engine() -> Optional[Engine]:
    if _engine is None and settings.DATABASE_URL:
        return init_engine(settings.DATABASE_URL)
    return _engine


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency yielding a database session."""
    if _session_factory is None:
        init_engine()
    if _session_factory is None:
        raise RuntimeError("DATABASE_URL is not configured.")
    db = _session_factory()
    try:
        yield db
    finally:
        db.close()


def check_database_health() -> dict[str, str]:
    """Verify PostgreSQL/database reachability without crashing if unconfigured."""
    engine = get_engine()
    if engine is None:
        return {"status": "not_configured", "detail": "DATABASE_URL is not set yet"}
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return {"status": "connected", "detail": "Database query succeeded"}
    except Exception as exc:
        return {"status": "unreachable", "detail": type(exc).__name__}
