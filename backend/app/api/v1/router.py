"""API v1 router aggregation."""

from fastapi import APIRouter

from app.api.v1.endpoints import (
    admin,
    books,
    health,
    library,
    orders,
    payments,
    reading,
    storage,
    users,
)

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(users.router)
api_router.include_router(books.router)
api_router.include_router(orders.router)
api_router.include_router(payments.router)
api_router.include_router(library.router)
api_router.include_router(reading.router)
api_router.include_router(storage.router)
api_router.include_router(admin.router)
