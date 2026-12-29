from app.services.evidence_engine import find_evidence_span, verify_evidence

SRC = (
    "Build a modern e-commerce website for my clothing brand. "
    "Customers should be able to browse products, add items to cart, and pay online. "
    "I also want an admin panel to manage products and orders."
)


def test_exact_evidence_match():
    res = verify_evidence(SRC, "add items to cart", "CONFIRMED")
    assert res["evidence_verified"] is True
    assert res["status"] == "CONFIRMED"
    assert res["evidence_start"] is not None
    assert SRC[res["evidence_start"]:res["evidence_end"]] == "add items to cart"


def test_case_insensitive_evidence_match():
    span = find_evidence_span(SRC, "ADMIN PANEL")
    assert span is not None
    assert SRC[span[0]:span[1]] == "admin panel"


def test_fabricated_quote_rejected_and_downgraded():
    res = verify_evidence(SRC, "Support cryptocurrency payments and drone delivery", "CONFIRMED")
    assert res["evidence_verified"] is False
    assert res["status"] == "UNCLEAR"
    assert "warning" in res["evidence_note"].lower()


def test_missing_status_has_no_quote():
    res = verify_evidence(SRC, "", "MISSING")
    assert res["status"] == "MISSING"
    assert res["evidence_verified"] is False
