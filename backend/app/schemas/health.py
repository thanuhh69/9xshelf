"""Health check response schemas."""

from datetime import datetime
from pydantic import BaseModel


class DatabaseStatus(BaseModel):
    status: str
    detail: str


class HealthResponse(BaseModel):
    status: str
    brand: str
    service: str
    version: str
    environment: str
    timestamp_utc: datetime
    database: DatabaseStatus
