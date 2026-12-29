import os
import tempfile

import pytest
from fastapi.testclient import TestClient

os.environ["DATABASE_URL"] = f"sqlite:///{os.path.join(tempfile.gettempdir(), 'briefready_test.db')}"
os.environ["GEMINI_API_KEY"] = ""

from app.database import Base, engine
from app.main import app


@pytest.fixture(scope="module")
def client():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with TestClient(app) as c:
        yield c


def test_full_end_to_end_workflow(client: TestClient):
    # 1. Health
    r = client.get("/api/health")
    assert r.status_code == 200

    # 2. Register user
    r = client.post(
        "/api/auth/register",
        json={
            "full_name": "Test Judge",
            "email": "judge@briefready.test",
            "password": "StrongPassword123!",
            "role": "Hackathon Judge",
        },
    )
    assert r.status_code == 201
    token = r.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 3. Create & analyze a vague e-commerce project
    r = client.post(
        "/api/projects/analyze",
        headers=headers,
        json={
            "title": "Boutique Clothing E-Commerce",
            "client_name": "Riya Sharma",
            "project_type": "E-Commerce Web Application",
            "source_channel": "WhatsApp Message",
            "original_request": (
                "Build a modern e-commerce website for my clothing brand. "
                "Customers should be able to browse products, add items to cart, and pay online. "
                "I also want an admin panel to manage products and orders. "
                "Make it easy to use and launch as soon as possible."
            ),
            "ai_consent_given": False,
        },
    )
    assert r.status_code == 201
    proj = r.json()
    pid = proj["id"]
    assert proj["readiness"]["confirmed_count"] >= 5
    assert proj["readiness"]["missing_count"] >= 4
    assert proj["has_critical_blocker"] is True
    assert len(proj["ambiguities"]) >= 2
    assert len(proj["questions"]) >= 4

    initial_score = proj["readiness"]["score"]

    # 4. Answer payment provider question & reconcile
    payment_q = next(q for q in proj["questions"] if "payment" in q["question_text"].lower())
    r = client.patch(
        f"/api/questions/{payment_q['id']}",
        headers=headers,
        json={"answer_text": "Razorpay with UPI, credit/debit cards, and INR currency.", "answer_approved": True},
    )
    assert r.status_code == 200

    r = client.post(f"/api/projects/{pid}/reconcile", headers=headers)
    assert r.status_code == 200
    rec = r.json()
    assert rec["new_version"] == 2
    assert rec["after_readiness"]["score"] > initial_score
    assert len(rec["diff_entries"]) == 1

    # 5. Scope change detection
    r = client.post(
        f"/api/projects/{pid}/scope-changes/analyze",
        headers=headers,
        json={"message": "Also please add a mobile app for iOS and Android plus WhatsApp order notifications."},
    )
    assert r.status_code == 201
    changes = r.json()
    assert len(changes) >= 1
    r = client.patch(
        f"/api/scope-changes/{changes[0]['id']}",
        headers=headers,
        json={"approval_status": "APPROVED", "reviewer_note": "Confirmed Phase 2 addition."},
    )
    assert r.status_code == 200

    # 6. Project brief & exports (MD, PDF, DOCX, JSON)
    for fmt in ("md", "pdf", "docx", "json"):
        r = client.get(f"/api/projects/{pid}/brief/export/{fmt}", headers=headers)
        assert r.status_code == 200
        assert len(r.content) > 100

    # 7. Analytics dashboard reflects real DB
    r = client.get("/api/analytics/dashboard", headers=headers)
    assert r.status_code == 200
    assert r.json()["kpis"]["total_projects"] == 1

    # 8. Auth isolation — demo user cannot access private project
    demo_r = client.post("/api/auth/demo")
    assert demo_r.status_code == 200
    demo_headers = {"Authorization": f"Bearer {demo_r.json()['access_token']}"}
    r = client.get(f"/api/projects/{pid}", headers=demo_headers)
    assert r.status_code == 404

    # 9. Delete project
    r = client.delete(f"/api/projects/{pid}", headers=headers)
    assert r.status_code == 204
