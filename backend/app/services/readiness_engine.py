"""Project Readiness Engine.

Implements the exact scoring design from the BriefReady proposal:
- Confirmed = 1.0
- Unclear   = 0.5
- Missing   = 0.0
- Readiness = (Weighted sum / Total weight) * 100
  (AI Suggestions are tracked separately and do NOT inflate or penalize score until reviewed.)
- Proposed bands (design hypotheses, not industry standards):
  0–49:  Major Clarification
  50–79: Clarification Needed
  80–99: Review Open Items
  100:   No Tracked Gaps
- Critical Blocker Override: even a high numerical score NEVER displays "Ready"
  when a critical decision or blocker remains unresolved.
"""

from typing import Dict, List


STATUS_WEIGHTS = {
    "CONFIRMED": 1.0,
    "UNCLEAR": 0.5,
    "MISSING": 0.0,
}


def calculate_readiness(requirements: List, questions: List) -> Dict:
    scored_reqs = [r for r in requirements if r.status in STATUS_WEIGHTS]
    ai_suggestions = [r for r in requirements if r.status == "AI_SUGGESTION"]

    confirmed_count = sum(1 for r in scored_reqs if r.status == "CONFIRMED")
    unclear_count = sum(1 for r in scored_reqs if r.status == "UNCLEAR")
    missing_count = sum(1 for r in scored_reqs if r.status == "MISSING")
    pending_questions_count = sum(1 for q in questions if q.status in ("PENDING", "ANSWERED") and not q.applied_in_version)

    total_weight = sum(float(r.weight or 1.0) for r in scored_reqs)
    raw_weighted = sum(STATUS_WEIGHTS[r.status] * float(r.weight or 1.0) for r in scored_reqs)

    if total_weight > 0:
        score = round((raw_weighted / total_weight) * 100.0, 1)
    else:
        score = 0.0

    # Proposed interpretation bands
    if score < 50:
        band = "Major Clarification"
    elif score < 80:
        band = "Clarification Needed"
    elif score < 100:
        band = "Review Open Items"
    else:
        band = "No Tracked Gaps"

    # Critical blocker override: any MISSING or UNCLEAR item marked is_critical_blocker
    critical_blockers = [
        {
            "id": r.id,
            "req_code": r.req_code,
            "title": r.title,
            "status": r.status,
            "priority": r.priority,
        }
        for r in scored_reqs
        if r.is_critical_blocker and r.status != "CONFIRMED"
    ]
    has_critical_blocker = len(critical_blockers) > 0

    if has_critical_blocker:
        display_status = "Blocked — Critical Decision Open"
        explanation = (
            f"Readiness score is {score}%, but {len(critical_blockers)} critical blocker(s) remain unresolved "
            f"({', '.join(b['title'] for b in critical_blockers[:3])}). "
            "Critical blocker override prevents marking this project Ready. "
            "Note: readiness is a clarity guide, not client sign-off."
        )
    elif score == 100:
        display_status = "No Tracked Gaps (Pending Human Approval)"
        explanation = (
            f"All {confirmed_count} tracked requirements are Confirmed. "
            "Review remaining assumptions and obtain written client approval before starting development."
        )
    elif score >= 80:
        display_status = "Review Open Items"
        explanation = (
            f"{confirmed_count} Confirmed, {unclear_count} Unclear, {missing_count} Missing. "
            "No critical blockers remain, though open items should be verified before kickoff."
        )
    elif score >= 50:
        display_status = "Clarification Needed"
        explanation = (
            f"{confirmed_count} Confirmed, {unclear_count} Unclear, {missing_count} Missing. "
            "Resolve the unclear and missing items in the Clarification Center before committing to scope."
        )
    else:
        display_status = "Major Clarification Needed"
        explanation = (
            f"Only {confirmed_count} Confirmed out of {len(scored_reqs)} tracked requirements "
            f"({unclear_count} Unclear, {missing_count} Missing). "
            "Substantial clarification is needed before estimating or building."
        )

    return {
        "score": score,
        "raw_weighted_score": round(raw_weighted, 2),
        "total_weight": round(total_weight, 2),
        "band": band,
        "display_status": display_status,
        "has_critical_blocker": has_critical_blocker,
        "critical_blockers": critical_blockers,
        "confirmed_count": confirmed_count,
        "unclear_count": unclear_count,
        "missing_count": missing_count,
        "ai_suggestion_count": len(ai_suggestions),
        "pending_questions_count": pending_questions_count,
        "explanation": explanation,
        "formula_note": (
            "Confirmed = 1, Unclear = 0.5, Missing = 0. Weighted average × 100. "
            "AI Suggestions are excluded until reviewed. Proposed product indicator, not client sign-off."
        ),
        "threshold_note": (
            "Proposed bands: 0–49 Major Clarification, 50–79 Clarification Needed, "
            "80–99 Review Open Items, 100 No Tracked Gaps."
        ),
    }
