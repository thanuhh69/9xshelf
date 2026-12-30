"""Health check endpoint."""

from datetime import datetime, timezone

from fastapi import APIRouter

from app.core.config import settings
from app.core.database import check_database_health
from app.schemas.health import DatabaseStatus, HealthResponse

router = APIRouter(tags=["Health"])


@router.get("/health", response_model=HealthResponse, summary="Service and database health check")
def health_check() -> HealthResponse:
    db_info = check_database_health()
    return HealthResponse(
        status="ok",
        brand="9X Shelf by Quantum9X",
        service=settings.APP_NAME,
        version=settings.APP_VERSION,
        environment=settings.ENVIRONMENT,
        timestamp_utc=datetime.now(timezone.utc),
        database=DatabaseStatus(**db_info),
    )
