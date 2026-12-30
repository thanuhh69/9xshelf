"""Comprehensive backend integration tests covering strict Firebase auth, dev-token rejection, RBAC, Catalog, UPI Orders, Atomic Approval, Library, Reader, and Admin."""

from decimal import Decimal
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker

from app.cli.provision_admin import ensure_default_settings
from app.cli.seed_launch_book import seed_launch_book
from app.core.config import settings
from app.core.database import Base, get_db
from app.core.firebase import VerifiedIdentity
from app.core.security import ensure_default_roles
from app.main import app
from app.models.reader import UserLibrary
from app.models.user import User, UserRole

TEST_IDENTITIES = {
    "firebase-tok-cust-1": VerifiedIdentity(
        firebase_uid="uid-cust-1",
        email="aarav@college.edu",
        full_name="Aarav Sharma",
        email_verified=True,
    ),
    "firebase-tok-cust-2": VerifiedIdentity(
        firebase_uid="uid-cust-2",
        email="diya@college.edu",
        full_name="Diya Patel",
        email_verified=True,
    ),
    "firebase-tok-admin-1": VerifiedIdentity(
        firebase_uid="uid-admin-1",
        email="admin@quantum9x.com",
        full_name="Quantum9X Admin",
        email_verified=True,
    ),
}

CUSTOMER_1 = {"Authorization": "Bearer firebase-tok-cust-1"}
CUSTOMER_2 = {"Authorization": "Bearer firebase-tok-cust-2"}
ADMIN_HDR = {"Authorization": "Bearer firebase-tok-admin-1"}


@pytest.fixture()
def raw_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """TestClient WITHOUT mocking Firebase verification, to verify dev tokens are strictly rejected."""
    db_path = tmp_path / "test_raw_9xshelf.db"
    monkeypatch.setattr(settings, "ENVIRONMENT", "development")
    monkeypatch.setattr(settings, "FIREBASE_CREDENTIALS_PATH", "")
    monkeypatch.setattr(settings, "FIREBASE_PROJECT_ID", "")
    monkeypatch.setattr(settings, "FIREBASE_CLIENT_EMAIL", "")
    monkeypatch.setattr(settings, "FIREBASE_PRIVATE_KEY", "")

    engine = create_engine(f"sqlite:///{db_path}", connect_args={"check_same_thread": False})
    TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as tc:
        yield tc
    app.dependency_overrides.clear()
    engine.dispose()


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    db_path = tmp_path / "test_9xshelf.db"
    storage_dir = tmp_path / "storage"
    monkeypatch.setattr(settings, "ENVIRONMENT", "test")
    monkeypatch.setattr(settings, "LOCAL_STORAGE_DIR", str(storage_dir))
    monkeypatch.setattr(settings, "RESEND_API_KEY", "")
    monkeypatch.setattr(settings, "SUPABASE_URL", "")

    def fake_verify(token: str) -> VerifiedIdentity:
        if token in TEST_IDENTITIES:
            return TEST_IDENTITIES[token]
        raise ValueError("Invalid token")

    monkeypatch.setattr("app.core.security.verify_id_token", fake_verify)

    engine = create_engine(f"sqlite:///{db_path}", connect_args={"check_same_thread": False})
    TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)
    Base.metadata.create_all(bind=engine)

    with TestingSession() as db:
        customer_role, admin_role = ensure_default_roles(db)
        ensure_default_settings(db)
        seed_launch_book(db, attach_dev_pdf=True)

        admin_user = User(
            firebase_uid="uid-admin-1",
            email="admin@quantum9x.com",
            full_name="Quantum9X Admin",
            email_verified=True,
            is_active=True,
        )
        db.add(admin_user)
        db.flush()
        db.add(UserRole(user_id=admin_user.id, role_id=customer_role.id))
        db.add(UserRole(user_id=admin_user.id, role_id=admin_role.id))
        db.commit()

    def override_get_db():
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as tc:
        tc.testing_session = TestingSession  # type: ignore[attr-defined]
        yield tc
    app.dependency_overrides.clear()
    engine.dispose()


def test_dev_tokens_and_missing_firebase_are_strictly_rejected(raw_client: TestClient) -> None:
    """Dev bypass tokens must ALWAYS be rejected even in development mode."""
    dev_hdr = {"Authorization": "Bearer dev:dev-admin-uid:admin@quantum9x.com:Admin"}
    res_me = raw_client.get("/api/v1/users/me", headers=dev_hdr)
    assert res_me.status_code == 401

    res_admin = raw_client.get("/api/v1/admin/analytics", headers=dev_hdr)
    assert res_admin.status_code == 401

    # Regular token without Firebase Admin credentials configured fails closed (503)
    res_missing = raw_client.get(
        "/api/v1/users/me", headers={"Authorization": "Bearer real-looking-jwt-token"}
    )
    assert res_missing.status_code == 503


def test_unauthorized_and_rbac_enforcement(client: TestClient) -> None:
    assert client.get("/api/v1/users/me").status_code == 401
    assert client.get("/api/v1/orders").status_code == 401
    assert client.get("/api/v1/library").status_code == 401
    assert client.get("/api/v1/admin/analytics").status_code == 401

    me = client.get("/api/v1/users/me", headers=CUSTOMER_1)
    assert me.status_code == 200
    assert me.json()["is_admin"] is False
    assert me.json()["roles"] == ["customer"]

    assert client.get("/api/v1/admin/analytics", headers=CUSTOMER_1).status_code == 403
    assert client.get("/api/v1/admin/payments", headers=CUSTOMER_1).status_code == 403

    analytics = client.get("/api/v1/admin/analytics", headers=ADMIN_HDR)
    assert analytics.status_code == 200
    assert analytics.json()["published_books"] == 1
    assert Decimal(analytics.json()["approved_revenue_inr"]) == Decimal("0.00")


def test_catalog_concept_preview_and_no_bestsellers_before_sales(client: TestClient) -> None:
    res = client.get("/api/v1/books")
    assert res.status_code == 200
    data = res.json()
    assert data["total"] == 1
    book = data["items"][0]
    assert book["slug"] == "python-programming-zero-to-project-builder"
    assert Decimal(book["price_inr"]) == Decimal("149.00")
    assert "original_pdf_path" not in book

    best = client.get("/api/v1/books?bestsellers=true")
    assert best.status_code == 200
    assert best.json()["total"] == 0

    detail = client.get(f"/api/v1/books/{book['slug']}").json()
    assert len(detail["concepts"]) == 8
    assert len(detail["chapters"]) == 10
    assert len(detail["preview_pages"]) == 4
    assert detail["reviews"] == []


def test_full_upi_purchase_rejection_resubmission_idempotent_approval_and_reader(
    client: TestClient,
) -> None:
    book = client.get("/api/v1/books").json()["items"][0]
    book_id = book["id"]

    order_res = client.post("/api/v1/orders", json={"book_id": book_id}, headers=CUSTOMER_1)
    assert order_res.status_code == 201
    order = order_res.json()
    assert order["status"] == "AWAITING_PAYMENT"
    assert Decimal(order["total_amount"]) == Decimal("149.00")
    order_id = order["id"]

    assert client.post(f"/api/v1/library/{book_id}/reader-access", headers=CUSTOMER_1).status_code == 403
    assert client.post(f"/api/v1/library/{book_id}/download-access", headers=CUSTOMER_1).status_code == 403
    assert (
        client.post(
            f"/api/v1/books/{book_id}/reviews",
            json={"rating": 5, "comment": "Attempting unverified review"},
            headers=CUSTOMER_1,
        ).status_code
        == 403
    )

    bad_utr = client.post(
        "/api/v1/payments/submit",
        data={"order_id": order_id, "utr_reference": "123"},
        headers=CUSTOMER_1,
    )
    assert bad_utr.status_code == 422

    fake_png = b"\x89PNG\r\n\x1a\n" + b"0" * 64
    sub_res = client.post(
        "/api/v1/payments/submit",
        data={"order_id": order_id, "utr_reference": "436219847512"},
        files={"screenshot": ("receipt.png", fake_png, "image/png")},
        headers=CUSTOMER_1,
    )
    assert sub_res.status_code == 201
    sub1 = sub_res.json()
    assert sub1["status"] == "PENDING_VERIFICATION"
    assert sub1["has_screenshot"] is True

    assert client.post(f"/api/v1/library/{book_id}/reader-access", headers=CUSTOMER_1).status_code == 403

    order2 = client.post("/api/v1/orders", json={"book_id": book_id}, headers=CUSTOMER_2).json()
    dup_utr = client.post(
        "/api/v1/payments/submit",
        data={"order_id": order2["id"], "utr_reference": "436219847512"},
        headers=CUSTOMER_2,
    )
    assert dup_utr.status_code == 409
    assert client.get(f"/api/v1/orders/{order_id}", headers=CUSTOMER_2).status_code == 403

    rej = client.post(
        f"/api/v1/admin/payments/{sub1['id']}/reject",
        json={"rejection_reason": "UTR digits did not match bank statement"},
        headers=ADMIN_HDR,
    )
    assert rej.status_code == 200
    assert rej.json()["status"] == "REJECTED"

    sub2_res = client.post(
        "/api/v1/payments/submit",
        data={"order_id": order_id, "utr_reference": "436219847599"},
        headers=CUSTOMER_1,
    )
    assert sub2_res.status_code == 201
    sub2 = sub2_res.json()
    assert sub2["attempt_number"] == 2
    assert sub2["status"] == "PENDING_VERIFICATION"

    app1 = client.post(
        f"/api/v1/admin/payments/{sub2['id']}/approve",
        json={"admin_note": "Matched INR 149 credit in SBI statement"},
        headers=ADMIN_HDR,
    )
    assert app1.status_code == 200
    assert app1.json()["status"] == "APPROVED"

    app2 = client.post(
        f"/api/v1/admin/payments/{sub2['id']}/approve",
        json={"admin_note": "Retry call"},
        headers=ADMIN_HDR,
    )
    assert app2.status_code == 200
    with client.testing_session() as db:  # type: ignore[attr-defined]
        ents = db.scalars(select(UserLibrary)).all()
        assert len(ents) == 1

    lib = client.get("/api/v1/library", headers=CUSTOMER_1).json()
    assert len(lib) == 1
    assert lib[0]["book_id"] == book_id

    reader_access = client.post(f"/api/v1/library/{book_id}/reader-access", headers=CUSTOMER_1)
    assert reader_access.status_code == 200
    signed_url = reader_access.json()["url"]
    assert "sig=" in signed_url

    pdf_resp = client.get(signed_url)
    assert pdf_resp.status_code == 200
    assert pdf_resp.content.startswith(b"%PDF")

    tampered = signed_url.replace("sig=", "sig=0000")
    assert client.get(tampered).status_code == 403
    assert client.post(f"/api/v1/library/{book_id}/reader-access", headers=CUSTOMER_2).status_code == 403

    prog = client.put(
        f"/api/v1/reading-progress/{book_id}",
        json={"current_page": 3, "total_pages": 5},
        headers=CUSTOMER_1,
    )
    assert prog.status_code == 200
    assert prog.json()["status"] == "reading"
    assert Decimal(prog.json()["percent_complete"]) == Decimal("60.00")

    bm = client.post(
        f"/api/v1/bookmarks/{book_id}",
        json={"page_number": 3, "label": "Dictionaries chapter"},
        headers=CUSTOMER_1,
    )
    assert bm.status_code == 201

    rev = client.post(
        f"/api/v1/books/{book_id}/reviews",
        json={"rating": 5, "title": "Super practical", "comment": "Finally understood clean Python structure!"},
        headers=CUSTOMER_1,
    )
    assert rev.status_code == 201

    best = client.get("/api/v1/books?bestsellers=true").json()
    assert best["total"] == 1
    assert best["items"][0]["sales_count"] == 1

    analytics = client.get("/api/v1/admin/analytics", headers=ADMIN_HDR).json()
    assert Decimal(analytics["approved_revenue_inr"]) == Decimal("149.00")

    csv_res = client.get("/api/v1/admin/reports/orders.csv", headers=ADMIN_HDR)
    assert csv_res.status_code == 200
    assert "436219847599" in csv_res.text

    ref = client.post(
        f"/api/v1/admin/orders/{order_id}/refund",
        json={"status": "REFUNDED", "note": "Refunded via UPI on customer request", "revoke_library_access": True},
        headers=ADMIN_HDR,
    )
    assert ref.status_code == 200
    analytics_after = client.get("/api/v1/admin/analytics", headers=ADMIN_HDR).json()
    assert Decimal(analytics_after["approved_revenue_inr"]) == Decimal("0.00")
    assert client.post(f"/api/v1/library/{book_id}/reader-access", headers=CUSTOMER_1).status_code == 403


def test_admin_can_upload_upi_qr_scanner_and_update_upi_settings(client: TestClient) -> None:
    png_bytes = (
        b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
        b"\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc\xf8\xff\xff?"
        b"\x00\x05\xfe\x02\xfeA\x89\x18\xf6\x00\x00\x00\x00IEND\xaeB`\x82"
    )
    # Non-admin must be rejected
    assert (
        client.post(
            "/api/v1/admin/settings/upi/upload-qr",
            files={"file": ("scanner.png", png_bytes, "image/png")},
            headers=CUSTOMER_1,
        ).status_code
        == 403
    )

    # Admin uploads UPI QR scanner image
    up = client.post(
        "/api/v1/admin/settings/upi/upload-qr",
        files={"file": ("scanner.png", png_bytes, "image/png")},
        headers=ADMIN_HDR,
    )
    assert up.status_code == 200
    qr_url = up.json()["qr_image_url"]
    assert qr_url.startswith("/api/v1/storage/public/upi/qr/")

    # Public storage serves the uploaded scanner image
    img_res = client.get(qr_url)
    assert img_res.status_code == 200
    assert img_res.content.startswith(b"\x89PNG")

    # Admin updates UPI ID & mobile-linked UPI number while keeping the QR
    upd = client.put(
        "/api/v1/admin/settings/upi",
        json={
            "upi_id": "thanush@okaxis",
            "receiver_name": "Quantum9X (9X Shelf)",
            "mobile_upi_number": "9876543210",
            "qr_image_url": qr_url,
            "instructions": "Scan QR or pay via UPI ID and submit your 12-digit UTR.",
            "active_methods": ["qr", "upi_id", "upi_intent"],
        },
        headers=ADMIN_HDR,
    )
    assert upd.status_code == 200

    pub = client.get("/api/v1/settings/upi").json()
    assert pub["upi_id"] == "thanush@okaxis"
    assert pub["mobile_upi_number"] == "9876543210"
    assert pub["qr_image_url"] == qr_url


def test_complete_admin_portal_operations_end_to_end(client: TestClient) -> None:
    """Verify every Admin Portal tab: categories, authors, books, cover/PDFs, index, concepts, samples, coupons, customers, reviews, settings, audit logs."""
    # 1. Category + Author creation
    cat_res = client.post(
        "/api/v1/admin/categories",
        json={"name": "Full Stack Python", "slug": "full-stack-python"},
        headers=ADMIN_HDR,
    )
    assert cat_res.status_code == 201
    cat_id = cat_res.json()["id"]
    # Duplicate category slug returns 409
    assert (
        client.post(
            "/api/v1/admin/categories",
            json={"name": "Full Stack Python 2", "slug": "full-stack-python"},
            headers=ADMIN_HDR,
        ).status_code
        == 409
    )

    auth_res = client.post(
        "/api/v1/admin/authors",
        json={"name": "Thanush Author", "slug": "thanush-author"},
        headers=ADMIN_HDR,
    )
    assert auth_res.status_code == 201
    author_id = auth_res.json()["id"]

    # 2. Create draft book (not purchasable yet because no original PDF & not published)
    book_res = client.post(
        "/api/v1/admin/books",
        json={
            "title": "Python with Full Stack",
            "slug": "python-with-full-stack",
            "subtitle": "FastAPI, React & PostgreSQL",
            "category_id": cat_id,
            "author_ids": [author_id],
            "price_inr": 199,
            "discount_price_inr": 149,
            "language": "English",
            "page_count": 240,
            "short_summary": "Build real full-stack apps with Python.",
            "description": "Step-by-step full stack handbook.",
            "rights_confirmed": True,
            "is_published": False,
        },
        headers=ADMIN_HDR,
    )
    assert book_res.status_code == 201
    book = book_res.json()
    book_id = book["id"]
    assert book["is_purchasable"] is False

    # 3. Upload Cover Page, Preview PDF, and Private Original PDF
    png_bytes = (
        b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
        b"\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc\xf8\xff\xff?"
        b"\x00\x05\xfe\x02\xfeA\x89\x18\xf6\x00\x00\x00\x00IEND\xaeB`\x82"
    )
    pdf_bytes = b"%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\n%%EOF"

    cov = client.post(
        f"/api/v1/admin/books/{book_id}/upload-cover",
        files={"file": ("cover.png", png_bytes, "image/png")},
        headers=ADMIN_HDR,
    )
    assert cov.status_code == 200
    assert cov.json()["cover_image_url"]

    prev = client.post(
        f"/api/v1/admin/books/{book_id}/upload-preview-pdf",
        files={"file": ("preview.pdf", pdf_bytes, "application/pdf")},
        headers=ADMIN_HDR,
    )
    assert prev.status_code == 200
    assert prev.json()["preview_pdf_url"]

    orig = client.post(
        f"/api/v1/admin/books/{book_id}/upload-pdf",
        files={"file": ("full.pdf", pdf_bytes, "application/pdf")},
        headers=ADMIN_HDR,
    )
    assert orig.status_code == 200
    assert orig.json()["has_original_pdf"] is True

    # 4. Save Book Index (Chapters), Concepts, Sample Pages, and Publish
    ch_res = client.put(
        f"/api/v1/admin/books/{book_id}/chapters",
        json=[
            {"chapter_number": 1, "title": "Python Setup & Virtualenvs", "summary": "Environment basics", "start_page": 1},
            {"chapter_number": 2, "title": "FastAPI & SQLAlchemy", "summary": "REST APIs & DB", "start_page": 35},
        ],
        headers=ADMIN_HDR,
    )
    assert ch_res.status_code == 200
    assert len(ch_res.json()["chapters"]) == 2

    con_res = client.put(
        f"/api/v1/admin/books/{book_id}/concepts",
        json=[
            {"order_index": 1, "title": "Clean REST APIs", "summary": "Design typed Pydantic routes with FastAPI.", "chapter_label": "Ch 2"},
        ],
        headers=ADMIN_HDR,
    )
    assert con_res.status_code == 200
    assert len(con_res.json()["concepts"]) == 1

    pub_res = client.patch(
        f"/api/v1/admin/books/{book_id}",
        json={
            "is_published": True,
            "is_featured": True,
            "preview_pages": [
                {"page_number": 1, "chapter_title": "Ch 1", "heading": "Why Python?", "excerpt": "Clean syntax and fast shipping."}
            ],
        },
        headers=ADMIN_HDR,
    )
    assert pub_res.status_code == 200
    assert pub_res.json()["is_purchasable"] is True
    assert len(pub_res.json()["preview_pages"]) == 1

    # Duplicate slug check on PATCH returns 409
    conflict_res = client.patch(
        f"/api/v1/admin/books/{book_id}",
        json={"slug": "python-programming-zero-to-project-builder"},
        headers=ADMIN_HDR,
    )
    assert conflict_res.status_code == 409

    # 5. Coupons create, list, delete
    cp = client.post(
        "/api/v1/admin/coupons",
        json={"code": "LAUNCH20", "discount_type": "percentage", "discount_value": 20},
        headers=ADMIN_HDR,
    )
    assert cp.status_code == 201
    cp_id = cp.json()["id"]
    assert any(c["code"] == "LAUNCH20" for c in client.get("/api/v1/admin/coupons", headers=ADMIN_HDR).json())
    assert client.delete(f"/api/v1/admin/coupons/{cp_id}", headers=ADMIN_HDR).status_code == 204

    # 6. Customers management + admin self-suspension guard
    client.get("/api/v1/users/me", headers=CUSTOMER_1)
    customers = client.get("/api/v1/admin/customers", headers=ADMIN_HDR).json()
    admin_row = next(u for u in customers if "admin" in u["roles"])
    cust_row = next(u for u in customers if "admin" not in u["roles"])
    # Admin cannot suspend themselves
    assert (
        client.patch(
            f"/api/v1/admin/customers/{admin_row['id']}/status",
            json={"is_active": False},
            headers=ADMIN_HDR,
        ).status_code
        == 400
    )
    # Admin can suspend & reactivate a customer
    assert (
        client.patch(
            f"/api/v1/admin/customers/{cust_row['id']}/status",
            json={"is_active": False},
            headers=ADMIN_HDR,
        ).status_code
        == 200
    )
    assert (
        client.patch(
            f"/api/v1/admin/customers/{cust_row['id']}/status",
            json={"is_active": True},
            headers=ADMIN_HDR,
        ).status_code
        == 200
    )

    # 7. Site settings & Reviews endpoint & Audit logs
    site_upd = client.put(
        "/api/v1/admin/settings/site",
        json={
            "brand_name": "9X Shelf by Quantum9X",
            "tagline": "Discover. Read. Grow.",
            "support_email": "support@quantum9x.com",
            "support_hours": "9:00 AM – 9:00 PM IST",
        },
        headers=ADMIN_HDR,
    )
    assert site_upd.status_code == 200
    assert client.get("/api/v1/admin/reviews", headers=ADMIN_HDR).status_code == 200
    logs = client.get("/api/v1/admin/audit-logs", headers=ADMIN_HDR).json()
    actions = {l["action"] for l in logs}
    assert {"book.created", "book.cover_uploaded", "book.chapters_updated", "book.concepts_updated"}.issubset(actions)
