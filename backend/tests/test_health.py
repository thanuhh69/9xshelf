"""Phase 1 foundation tests for FastAPI health and security headers."""

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_v1_returns_ok() -> None:
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["brand"] == "9X Shelf by Quantum9X"
    assert data["service"] == "9X Shelf API"
    assert "timestamp_utc" in data
    assert "database" in data
    assert data["database"]["status"] in {"connected", "not_configured", "unreachable"}


def test_health_root_returns_ok() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_security_headers_present() -> None:
    response = client.get("/api/v1/health")
    assert response.headers.get("x-content-type-options") == "nosniff"
    assert response.headers.get("x-frame-options") == "DENY"
    assert response.headers.get("referrer-policy") == "strict-origin-when-cross-origin"
