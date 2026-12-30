"""Authentication and server-side RBAC dependencies for FastAPI."""

from datetime import datetime, timezone
from typing import Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.firebase import VerifiedIdentity, verify_id_token
from app.models.user import Role, User, UserRole
from app.services.email import send_welcome_email

bearer_scheme = HTTPBearer(auto_error=False)


def ensure_role(db: Session, name: str, description: str = "") -> Role:
    role = db.scalar(select(Role).where(Role.name == name))
    if role is None:
        role = Role(name=name, description=description)
        db.add(role)
        db.flush()
    return role


def ensure_default_roles(db: Session) -> tuple[Role, Role]:
    customer = ensure_role(db, "customer", "Standard 9X Shelf customer")
    admin = ensure_role(db, "admin", "9X Shelf platform administrator")
    return customer, admin


def get_or_create_user_from_identity(db: Session, identity: VerifiedIdentity) -> User:
    """Retrieve or provision a customer user by unique Firebase UID. Never grants admin publicly."""
    user = db.scalar(select(User).where(User.firebase_uid == identity.firebase_uid))
    now = datetime.now(timezone.utc)
    created_new = False

    if user is None:
        # Check if an invited/pre-provisioned user exists by email (unlikely for public signup)
        existing_email = db.scalar(select(User).where(User.email == identity.email))
        if existing_email is not None:
            existing_email.firebase_uid = identity.firebase_uid
            existing_email.email_verified = identity.email_verified or existing_email.email_verified
            existing_email.last_login_at = now
            user = existing_email
        else:
            customer_role, _ = ensure_default_roles(db)
            user = User(
                firebase_uid=identity.firebase_uid,
                email=identity.email,
                full_name=identity.full_name or identity.email.split("@")[0],
                avatar_url=identity.avatar_url,
                email_verified=identity.email_verified,
                is_active=True,
                last_login_at=now,
            )
            db.add(user)
            db.flush()
            db.add(UserRole(user_id=user.id, role_id=customer_role.id))
            created_new = True
        db.commit()
        db.refresh(user)
    else:
        changed = False
        if identity.email and user.email != identity.email:
            user.email = identity.email
            changed = True
        if identity.email_verified and not user.email_verified:
            user.email_verified = True
            changed = True
        if identity.avatar_url and not user.avatar_url:
            user.avatar_url = identity.avatar_url
            changed = True
        user.last_login_at = now
        changed = True
        if changed:
            db.commit()
            db.refresh(user)

    if created_new:
        send_welcome_email(user.email, user.full_name)

    return user


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please sign in.",
        )

    try:
        identity = verify_id_token(credentials.credentials)
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
        ) from exc

    user = get_or_create_user_from_identity(db, identity)
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been deactivated. Contact Quantum9X support.",
        )
    return user


def get_optional_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> Optional[User]:
    if credentials is None or not credentials.credentials:
        return None
    try:
        identity = verify_id_token(credentials.credentials)
        user = get_or_create_user_from_identity(db, identity)
        return user if user.is_active else None
    except Exception:
        return None


def require_admin(current_user: User = Depends(get_current_user)) -> User:
    """Strict server-side admin role enforcement on every admin API endpoint."""
    if not current_user.is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator access required.",
        )
    return current_user
