import os
import tempfile
from datetime import timedelta

import pytest
from fastapi.testclient import TestClient

os.environ["DATABASE_URL"] = f"sqlite:///{os.path.join(tempfile.gettempdir(), 'briefready_qa_test.db')}"
os.environ["GEMINI_API_KEY"] = ""

from app.database import Base, engine
from app.main import app
from app.security import create_access_token


@pytest.fixture(scope="module")
def client():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with TestClient(app) as c:
        yield c


def test_expired_and_tampered_jwt_rejected(client: TestClient):
    r = client.get("/api/auth/me", headers={"Authorization": "Bearer not-a-real-token"})
    assert r.status_code == 401

    expired = create_access_token("fake-id", "expired@test.com", expires_delta=timedelta(seconds=-10))
    r = client.get("/api/auth/me", headers={"Authorization": f"Bearer {expired}"})
    assert r.status_code == 401


def test_req_code_collision_safety_after_delete(client: TestClient):
    r = client.post(
        "/api/auth/register",
        json={
            "full_name": "QA Tester",
            "email": "qa@briefready.test",
            "password": "StrongPassword123!",
        },
    )
    assert r.status_code == 201
    headers = {"Authorization": f"Bearer {r.json()['access_token']}"}

    # Non-demo user cannot reset demo workspace
    r_forbid = client.post("/api/auth/demo/reset", headers=headers)
    assert r_forbid.status_code == 403

    p = client.post(
        "/api/projects/analyze",
        headers=headers,
        json={
            "title": "QA Storefront Test",
            "client_name": "QA Client",
            "project_type": "E-Commerce Web Application",
            "source_channel": "Email",
            "original_request": (
                "Build a modern e-commerce website for my clothing brand. "
                "Browse products, add items to cart, pay online, admin panel to manage products and orders."
            ),
            "ai_consent_given": False,
        },
    ).json()
    pid = p["id"]
    first_req_id = p["requirements"][0]["id"]
    existing_codes = {x["req_code"] for x in p["requirements"]}

    # Delete first requirement, then create a new one — code must NOT collide with existing highest
    assert client.delete(f"/api/requirements/{first_req_id}", headers=headers).status_code == 204
    new_req = client.post(
        f"/api/projects/{pid}/requirements",
        headers=headers,
        json={
            "title": "GST Tax Invoice",
            "description": "Generate downloadable GST tax invoice per order.",
            "category": "Payments & Checkout",
            "priority": "Medium",
            "status": "CONFIRMED",
            "weight": 2.0,
            "is_critical_blocker": False,
            "evidence_quote": "",
        },
    )
    assert new_req.status_code == 201
    assert new_req.json()["req_code"] not in existing_codes


def test_scope_change_approval_idempotent_and_pdf_valid(client: TestClient):
    demo = client.post("/api/auth/demo").json()
    headers = {"Authorization": f"Bearer {demo['access_token']}"}

    # Reset demo to pristine state first
    assert client.post("/api/auth/demo/reset", headers=headers).status_code == 200
    projects = client.get("/api/projects", headers=headers).json()
    ecom = next(p for p in projects if "Clothing Brand" in p["title"])
    pid = ecom["id"]
    assert ecom["current_version"] == 1
    assert ecom["readiness_score"] == 50.0
    assert ecom["has_critical_blocker"] is True

    # Detect and approve a scope change TWICE — must only create ONE requirement
    scs = client.post(
        f"/api/projects/{pid}/scope-changes/analyze",
        headers=headers,
        json={"message": "Also please add a native mobile app for iOS and Android."},
    ).json()
    sc_id = scs[0]["id"]
    before_count = len(client.get(f"/api/projects/{pid}", headers=headers).json()["requirements"])

    assert client.patch(f"/api/scope-changes/{sc_id}", headers=headers, json={"approval_status": "APPROVED"}).status_code == 200
    assert client.patch(f"/api/scope-changes/{sc_id}", headers=headers, json={"approval_status": "APPROVED"}).status_code == 200

    after_count = len(client.get(f"/api/projects/{pid}", headers=headers).json()["requirements"])
    assert after_count == before_count + 1

    # Verify PDF header & size and DOCX magic bytes (PK zip)
    pdf_r = client.get(f"/api/projects/{pid}/brief/export/pdf", headers=headers)
    assert pdf_r.status_code == 200
    assert pdf_r.content[:4] == b"%PDF"

    docx_r = client.get(f"/api/projects/{pid}/brief/export/docx", headers=headers)
    assert docx_r.status_code == 200
    assert docx_r.content[:2] == b"PK"

    # Reset demo back to clean v1
    assert client.post("/api/auth/demo/reset", headers=headers).status_code == 200
    reloaded = client.get("/api/projects", headers=headers).json()
    ecom2 = next(p for p in reloaded if "Clothing Brand" in p["title"])
    assert ecom2["current_version"] == 1
    assert ecom2["readiness_score"] == 50.0
