"""
Secure first-admin provisioning CLI for 9X Shelf by Quantum9X.
No public admin registration exists — admins must be provisioned explicitly via CLI or by an existing admin.

Usage:
  python -m app.cli.provision_admin --email admin@quantum9x.com --firebase-uid <UID> --name "Quantum9X Admin"
"""

import argparse

from sqlalchemy import select

from app.core.database import get_engine, init_engine
from app.core.security import ensure_default_roles
from app.models.system import SiteSetting
from app.models.user import User, UserRole
from app.services.audit import record_audit_log
from sqlalchemy.orm import Session


DEFAULT_UPI_SETTINGS = {
    "upi_id": "8019234832@ptaxis",
    "receiver_name": "Chalamala Thanush Mohan",
    "mobile_upi_number": "8019234832",
    "qr_image_url": "",
    "instructions": (
        "1. Scan the exact-amount QR code or tap 'Pay via UPI App' (Paytm, PhonePe, GPay, BHIM).\n"
        "2. Confirm the exact INR amount shown on screen to Chalamala Thanush Mohan (8019234832@ptaxis).\n"
        "3. Copy the 12-digit UTR / UPI Reference Number from your receipt and submit it below for verification."
    ),
    "active_methods": ["qr", "upi_id", "upi_intent"],
}

DEFAULT_SITE_SETTINGS = {
    "brand_name": "9X Shelf by Quantum9X",
    "tagline": "Discover. Read. Grow.",
    "support_email": "support@quantum9x.com",
    "support_hours": "9:00 AM – 9:00 PM IST",
}


def ensure_default_settings(db: Session) -> None:
    if db.scalar(select(SiteSetting).where(SiteSetting.key == "upi_settings")) is None:
        db.add(
            SiteSetting(
                key="upi_settings",
                value_json=DEFAULT_UPI_SETTINGS,
                description="Direct UPI merchant checkout configuration",
            )
        )
    if db.scalar(select(SiteSetting).where(SiteSetting.key == "site_settings")) is None:
        db.add(
            SiteSetting(
                key="site_settings",
                value_json=DEFAULT_SITE_SETTINGS,
                description="General 9X Shelf platform settings",
            )
        )
    db.flush()


def provision_admin(email: str, firebase_uid: str, full_name: str) -> User:
    engine = get_engine() or init_engine()
    if engine is None:
        raise RuntimeError("DATABASE_URL is not configured")

    with Session(engine) as db:
        customer_role, admin_role = ensure_default_roles(db)
        ensure_default_settings(db)

        email_norm = email.strip().lower()
        user = db.scalar(select(User).where(User.firebase_uid == firebase_uid))
        if user is None:
            user = db.scalar(select(User).where(User.email == email_norm))

        if user is None:
            user = User(
                firebase_uid=firebase_uid,
                email=email_norm,
                full_name=full_name.strip(),
                email_verified=True,
                is_active=True,
            )
            db.add(user)
            db.flush()
        else:
            user.firebase_uid = firebase_uid
            user.full_name = full_name.strip() or user.full_name
            user.is_active = True

        existing_roles = {link.role_id for link in user.role_links}
        if customer_role.id not in existing_roles:
            db.add(UserRole(user_id=user.id, role_id=customer_role.id))
        if admin_role.id not in existing_roles:
            db.add(UserRole(user_id=user.id, role_id=admin_role.id))

        record_audit_log(
            db,
            actor_user_id=user.id,
            action="admin.provisioned_cli",
            entity_type="user",
            entity_id=str(user.id),
            details={"email": email_norm, "firebase_uid": firebase_uid},
        )
        db.commit()
        db.refresh(user)
        return user


def main() -> None:
    parser = argparse.ArgumentParser(description="Provision a 9X Shelf administrator")
    parser.add_argument("--email", required=True, help="Admin email address")
    parser.add_argument("--firebase-uid", required=True, help="Firebase Auth UID")
    parser.add_argument("--name", default="Quantum9X Admin", help="Admin display name")
    args = parser.parse_args()

    user = provision_admin(args.email, args.firebase_uid, args.name)
    print(f"Provisioned admin user: {user.email} (id={user.id}, roles={user.role_names})")


if __name__ == "__main__":
    main()
