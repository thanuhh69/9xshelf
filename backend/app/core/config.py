"""Application configuration loaded from environment variables."""

from functools import lru_cache
from typing import List

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    ENVIRONMENT: str = "development"
    APP_NAME: str = "9X Shelf API"
    APP_VERSION: str = "1.0.0"
    API_V1_PREFIX: str = "/api/v1"

    FRONTEND_URL: str = "http://localhost:5173"
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Database (PostgreSQL / Supabase recommended; local sqlite allowed strictly in dev/test when unset)
    DATABASE_URL: str = "sqlite:///./9xshelf_dev.db"

    # Signed token secret for local storage signed URLs (when Supabase isn't configured locally)
    LOCAL_SIGNING_SECRET: str = "dev-local-ephemeral-signing-key-change-in-production"
    LOCAL_STORAGE_DIR: str = "./local_storage"
    SIGNED_URL_TTL_SECONDS: int = 300

    # Firebase Admin SDK
    FIREBASE_CREDENTIALS_PATH: str = ""
    FIREBASE_PROJECT_ID: str = ""
    FIREBASE_CLIENT_EMAIL: str = ""
    FIREBASE_PRIVATE_KEY: str = ""

    # Supabase Storage
    SUPABASE_URL: str = ""
    SUPABASE_SERVICE_ROLE_KEY: str = ""
    SUPABASE_PRIVATE_BUCKET: str = "9xshelf-private"
    SUPABASE_PUBLIC_BUCKET: str = "9xshelf-public"

    # Resend Email
    RESEND_API_KEY: str = ""
    EMAIL_FROM: str = "9X Shelf <no-reply@9xshelf.quantum9x.com>"

    # Order expiry window (hours) for unpaid orders
    UNPAID_ORDER_EXPIRY_HOURS: int = 48

    @property
    def cors_origins_list(self) -> List[str]:
        origins = [o.strip().rstrip("/") for o in self.CORS_ORIGINS.split(",") if o.strip()]
        fe = self.FRONTEND_URL.strip().rstrip("/")
        if fe and fe not in origins:
            origins.append(fe)
        return origins

    @property
    def is_production(self) -> bool:
        return self.ENVIRONMENT == "production"

    @field_validator("DATABASE_URL")
    @classmethod
    def sanitize_database_url(cls, v: str) -> str:
        # Remove accidental spaces/newlines introduced when copying from multi-line inputs
        cleaned = "".join(v.split())
        if cleaned.startswith("postgres://"):
            cleaned = "postgresql+psycopg://" + cleaned[len("postgres://"):]
        elif cleaned.startswith("postgresql://"):
            cleaned = "postgresql+psycopg://" + cleaned[len("postgresql://"):]
        return cleaned

    @field_validator("SUPABASE_URL")
    @classmethod
    def sanitize_supabase_url(cls, v: str) -> str:
        cleaned = v.strip().rstrip("/")
        for suffix in ("/rest/v1", "/storage/v1"):
            if cleaned.endswith(suffix):
                cleaned = cleaned[: -len(suffix)].rstrip("/")
        return cleaned

    @field_validator("ENVIRONMENT")
    @classmethod
    def validate_environment(cls, v: str) -> str:
        allowed = {"development", "staging", "production", "test"}
        val = v.lower().strip()
        if val not in allowed:
            raise ValueError(f"ENVIRONMENT must be one of {allowed}")
        return val


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
