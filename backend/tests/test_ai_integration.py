"""Mocked & live AI integration tests for BriefReady's Gemini engine."""

from types import SimpleNamespace
from unittest.mock import patch

import pytest

from app.config import get_settings
from app.services import ai_engine
from app.services.ai_engine import (
    AIExtractionPayload,
    ExtractedQuestionSchema,
    ExtractedReqSchema,
    _classify_ai_error,
    _redact_secret,
    run_full_analysis,
)
from app.services.scope_change_engine import analyze_scope_changes

SAMPLE_REQ = (
    "Build a modern e-commerce website for my clothing brand. "
    "Customers should be able to browse products, add items to cart, and pay online. "
    "I also want an admin panel to manage products and orders. "
    "Make it easy to use and launch as soon as possible."
)


def test_secret_redaction_and_error_classification():
    settings = get_settings()
    if settings.GEMINI_API_KEY:
        leaked = f"Error calling endpoint with key={settings.GEMINI_API_KEY}"
        assert settings.GEMINI_API_KEY not in _redact_secret(leaked)
        assert "[REDACTED]" in _redact_secret(leaked)

    assert _classify_ai_error(Exception("401 UNAUTHENTICATED invalid API key")) == "auth-error"
    assert _classify_ai_error(Exception("429 RESOURCE_EXHAUSTED quota exceeded")) == "quota-or-rate-limit"
    assert _classify_ai_error(Exception("Read timed out waiting for server")) == "timeout"
    assert _classify_ai_error(Exception("404 NOT_FOUND model no longer available")) == "model-unavailable"


def test_consent_withheld_never_calls_gemini():
    with patch.object(ai_engine, "_call_gemini") as mock_gem:
        result = run_full_analysis("Test", SAMPLE_REQ, "E-Commerce", ai_consent_given=False)
        mock_gem.assert_not_called()
        assert result["provider_used"] == "local-rule-engine"


def test_mocked_gemini_valid_and_rejects_fabricated_quote():
    fake_payload = AIExtractionPayload(
        summary="Extracted summary from Gemini.",
        objective="Sell clothing online.",
        requirements=[
            ExtractedReqSchema(
                title="Shopping Cart",
                description="Add items to cart.",
                status="CONFIRMED",
                evidence_quote="add items to cart",
                priority="High",
                weight=2.5,
            ),
            ExtractedReqSchema(
                title="Blockchain Loyalty",
                description="Claimed feature not in text.",
                status="CONFIRMED",
                evidence_quote="issue NFT loyalty tokens on checkout",  # FABRICATED!
                priority="Low",
                weight=1.0,
            ),
            ExtractedReqSchema(
                title="Newsletter Signup",
                description="Optional marketing feature.",
                status="AI SUGGESTION",  # space normalization check
                is_ai_suggested=True,
                evidence_quote="",
            ),
        ],
        questions=[
            ExtractedQuestionSchema(
                req_title="Payment Provider",
                category="Critical Decisions",
                question_text="Which payment provider should we integrate?",
                client_friendly_text="Which payment provider should customers use?",
                why_it_matters="Blocks checkout.",
                priority="Critical",
            )
        ],
    )
    fake_settings = SimpleNamespace(
        GEMINI_API_KEY="mock-key",
        GEMINI_MODEL="gemini-3.5-flash-lite",
        GEMINI_TIMEOUT_SECONDS=15,
        ai_enabled=True,
    )
    with patch.object(ai_engine, "settings", fake_settings), patch.object(
        ai_engine, "_call_gemini", return_value=fake_payload
    ):
        res = run_full_analysis("Clothing Store", SAMPLE_REQ, "E-Commerce", ai_consent_given=True)

    assert res["provider_used"] == "gemini:gemini-3.5-flash-lite"
    by_title = {r["title"]: r for r in res["requirements"]}
    assert by_title["Shopping Cart"]["status"] == "CONFIRMED"
    assert by_title["Shopping Cart"]["evidence_verified"] is True
    # Fabricated quote MUST be downgraded and flagged unverified
    assert by_title["Blockchain Loyalty"]["evidence_verified"] is False
    assert by_title["Blockchain Loyalty"]["status"] == "UNCLEAR"
    # Space-separated status normalized cleanly
    assert by_title["Newsletter Signup"]["status"] == "AI_SUGGESTION"
    assert by_title["Newsletter Signup"]["is_ai_suggested"] is True


def test_gemini_failure_falls_back_cleanly_with_reason():
    fake_settings = SimpleNamespace(
        GEMINI_API_KEY="mock-key",
        GEMINI_MODEL="gemini-3.5-flash-lite",
        GEMINI_TIMEOUT_SECONDS=15,
        ai_enabled=True,
    )
    with patch.object(ai_engine, "settings", fake_settings), patch.object(
        ai_engine, "_call_gemini", side_effect=Exception("429 quota exceeded")
    ):
        res = run_full_analysis("Clothing Store", SAMPLE_REQ, "E-Commerce", ai_consent_given=True)

    assert res["provider_used"] == "local-rule-engine (gemini-fallback:quota-or-rate-limit)"
    assert len(res["requirements"]) >= 5


def test_missing_api_key_falls_back_without_crashing():
    fake_settings = SimpleNamespace(
        GEMINI_API_KEY="",
        GEMINI_MODEL="gemini-3.5-flash-lite",
        GEMINI_TIMEOUT_SECONDS=15,
        ai_enabled=False,
    )
    with patch.object(ai_engine, "settings", fake_settings):
        res = run_full_analysis("Clothing Store", SAMPLE_REQ, "E-Commerce", ai_consent_given=True)
    assert res["provider_used"] == "local-rule-engine"


def test_scope_change_engine_fallback_with_no_crash():
    proj = SimpleNamespace(title="Demo Store", ai_consent_given=False)
    reqs = [SimpleNamespace(req_code="REQ-001", status="CONFIRMED", title="E-Commerce Website")]
    items = analyze_scope_changes(proj, reqs, "Also add a mobile app and WhatsApp order alerts.", use_gemini=False)
    assert len(items) >= 1
    assert any("New Feature" in i["change_type"] or "New Integration" in i["change_type"] for i in items)


@pytest.mark.skipif(not get_settings().ai_enabled, reason="GEMINI_API_KEY not configured")
def test_live_gemini_end_to_end_extraction():
    """Real live Gemini API test (skipped automatically when GEMINI_API_KEY is unset)."""
    res = run_full_analysis(
        title="Live Gemini E-Commerce Verification",
        request_text=SAMPLE_REQ,
        project_type="E-Commerce Web Application",
        ai_consent_given=True,
    )
    assert res["provider_used"].startswith("gemini:"), f"Expected live Gemini, got {res['provider_used']}"
    assert len(res["requirements"]) >= 6
    assert len(res["questions"]) >= 3
    assert len(res["ambiguities"]) >= 2

    # Every CONFIRMED requirement MUST have a verified verbatim quote inside SAMPLE_REQ
    for r in res["requirements"]:
        if r["status"] == "CONFIRMED":
            assert r["evidence_verified"] is True, f"Unverified confirmed req: {r}"
            assert r["evidence_quote"].lower() in SAMPLE_REQ.lower()
