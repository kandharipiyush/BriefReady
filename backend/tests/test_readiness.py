from types import SimpleNamespace

from app.services.readiness_engine import calculate_readiness


def _req(code, status, weight=2.0, blocker=False, title="Req"):
    return SimpleNamespace(
        id=code,
        req_code=code,
        title=title,
        status=status,
        weight=weight,
        is_critical_blocker=blocker,
        priority="Critical" if blocker else "Medium",
    )


def test_weighted_score_formula():
    reqs = [
        _req("R1", "CONFIRMED", weight=2.0),  # 2.0
        _req("R2", "UNCLEAR", weight=2.0),    # 1.0
        _req("R3", "MISSING", weight=2.0),    # 0.0
        _req("R4", "AI_SUGGESTION", weight=5.0),  # excluded
    ]
    res = calculate_readiness(reqs, [])
    assert res["score"] == 50.0
    assert res["band"] == "Clarification Needed"
    assert res["confirmed_count"] == 1
    assert res["unclear_count"] == 1
    assert res["missing_count"] == 1
    assert res["ai_suggestion_count"] == 1


def test_critical_blocker_override():
    reqs = [
        _req("R1", "CONFIRMED", weight=9.0),
        _req("R2", "MISSING", weight=1.0, blocker=True, title="Payment Provider"),
    ]
    res = calculate_readiness(reqs, [])
    assert res["score"] == 90.0
    assert res["has_critical_blocker"] is True
    assert "Blocked" in res["display_status"]
    assert "Ready" not in res["display_status"]


def test_hundred_percent_no_tracked_gaps():
    reqs = [
        _req("R1", "CONFIRMED", weight=3.0),
        _req("R2", "CONFIRMED", weight=2.0),
    ]
    res = calculate_readiness(reqs, [])
    assert res["score"] == 100.0
    assert res["band"] == "No Tracked Gaps"
    assert res["has_critical_blocker"] is False
