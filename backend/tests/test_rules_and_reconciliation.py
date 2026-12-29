from types import SimpleNamespace

from app.services.reconciliation_engine import reconcile_project_answers
from app.services.rule_engine import detect_ambiguities, detect_contradictions


def test_ambiguity_detection():
    text = "Build a modern website that is easy to use and launch ASAP."
    flags = detect_ambiguities(text)
    terms = [f["term"].lower() for f in flags]
    assert "modern" in terms
    assert any("easy to use" in t for t in terms)
    assert "asap" in terms


def test_contradiction_detection():
    text = "Allow guest checkout without an account. Also users must log in before purchasing."
    conflicts = detect_contradictions(text)
    assert len(conflicts) >= 1
    assert "guest" in conflicts[0]["title"].lower()


def test_reconciliation_preserves_original_evidence():
    project = SimpleNamespace(id="p1", current_version=1)
    req = SimpleNamespace(
        id="r1",
        req_code="REQ-013",
        title="Payment Provider",
        description="Payment gateway missing.",
        status="MISSING",
        is_critical_blocker=True,
        confidence=0.8,
        uncertainty_reason="Not provided",
        human_approved=False,
        evidence_quote="",
        clarification_evidence="",
        acceptance_criteria=[],
        last_reconciled_reason="",
    )
    q = SimpleNamespace(
        id="q1",
        requirement_id="r1",
        req_code="REQ-013",
        category="Integrations",
        question_text="Which payment provider?",
        priority="Critical",
        answer_text="Razorpay supporting UPI and cards",
        answer_approved=True,
        status="APPROVED",
        applied_in_version=None,
    )
    res = reconcile_project_answers(project, [req], [q])
    assert res["updated_count"] == 1
    assert req.status == "CONFIRMED"
    assert req.is_critical_blocker is False
    assert "Razorpay" in req.clarification_evidence
    assert res["diff_entries"][0]["before_status"] == "MISSING"
    assert res["diff_entries"][0]["after_status"] == "CONFIRMED"
