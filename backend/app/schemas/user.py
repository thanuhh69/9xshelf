"""User profile and role schemas."""

import uuid
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    firebase_uid: str
    email: str
    full_name: str
    avatar_url: Optional[str] = None
    phone: Optional[str] = None
    is_active: bool
    email_verified: bool
    roles: list[str]
    is_admin: bool
    created_at: datetime
    last_login_at: Optional[datetime] = None


class UserUpdateIn(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    phone: Optional[str] = Field(default=None, max_length=24)
    avatar_url: Optional[str] = Field(default=None, max_length=512)


class CustomerStatusUpdateIn(BaseModel):
    is_active: bool


class AdminCustomerSummaryOut(BaseModel):
    id: uuid.UUID
    email: str
    full_name: str
    phone: Optional[str] = None
    is_active: bool
    roles: list[str]
    orders_count: int
    library_count: int
    created_at: datetime
    last_login_at: Optional[datetime] = None
