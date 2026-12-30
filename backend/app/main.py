"""FastAPI application entrypoint for 9X Shelf by Quantum9X."""

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address

from app.api.v1.endpoints.health import health_check
from app.api.v1.router import api_router
from app.core.config import settings
from app.middleware.security_headers import SecurityHeadersMiddleware

limiter = Limiter(key_func=get_remote_address, default_limits=["120/minute"])


def create_app() -> FastAPI:
    application = FastAPI(
        title=settings.APP_NAME,
        version=settings.APP_VERSION,
        description="Backend API for 9X Shelf by Quantum9X — Premium 3D Digital E-Book Marketplace.",
        docs_url="/docs" if settings.ENVIRONMENT != "production" else None,
        redoc_url="/redoc" if settings.ENVIRONMENT != "production" else None,
    )

    application.state.limiter = limiter
    application.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

    application.add_middleware(SecurityHeadersMiddleware)
    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Requested-With"],
    )

    @application.exception_handler(Exception)
    async def safe_unhandled_exception_handler(_request: Request, exc: Exception) -> JSONResponse:
        if settings.ENVIRONMENT == "production":
            return JSONResponse(
                status_code=500,
                content={"detail": "An unexpected server error occurred. Please try again shortly."},
            )
        return JSONResponse(
            status_code=500,
            content={"detail": f"Internal error: {type(exc).__name__}"},
        )

    application.include_router(api_router, prefix=settings.API_V1_PREFIX)
    application.add_api_route("/health", health_check, methods=["GET"], tags=["Health"])

    return application


app = create_app()
