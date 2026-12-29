"""Scope Change Intelligence Engine.

Compares a newly received client message or updated request against the project's
current requirements to flag additions, modifications, removals, deadline changes,
new integrations, and potential contradictions. Impact estimates are always clearly
labeled as suggestions, never precise unverified quotes.
"""

import json
import logging
import re
from typing import Dict, List

from app.config import get_settings
from app.models import Project, Requirement

logger = logging.getLogger(__name__)
settings = get_settings()

CHANGE_RULES = [
    {
        "pattern": r"\b(mobile app|ios|android|flutter|react native)\b",
        "change_type": "New Feature",
        "title": "Native / Mobile Application Scope",
        "timeline": "Suggestion: +3 to 6 weeks (depends on MVP scope)",
        "complexity": "Suggestion: High (new platform, store releases)",
        "cost": "Suggestion: Significant increase — confirm budget",
        "deps": "Shared API contracts, App Store / Play Store accounts",
        "risk": "High",
    },
    {
        "pattern": r"\b(multi[- ]?vendor|marketplace|seller dashboard|vendors)\b",
        "change_type": "New Feature",
        "title": "Multi-Vendor Marketplace Support",
        "timeline": "Suggestion: +4 to 8 weeks",
        "complexity": "Suggestion: Critical (payouts, commissions, roles)",
        "cost": "Suggestion: Major increase — consider Phase 2",
        "deps": "Split payments, vendor onboarding & KYC rules",
        "risk": "Critical",
    },
    {
        "pattern": r"\b(whatsapp|sms|email notification|twilio|sendgrid|slack|crm|hubspot|analytics|google analytics|erp|sap|zapier)\b",
        "change_type": "New Integration",
        "title": "Third-Party Service Integration",
        "timeline": "Suggestion: +3 to 7 days per integration",
        "complexity": "Suggestion: Medium (API keys, webhooks, retries)",
        "cost": "Suggestion: Moderate increase + third-party API fees",
        "deps": "Vendor credentials, webhook endpoints, consent/opt-in",
        "risk": "Medium",
    },
    {
        "pattern": r"\b(coupon|discount|promo|loyalty|reward|referral|wishlist|review|rating|gift card|subscription)\b",
        "change_type": "New Feature",
        "title": "Additional Commerce / Engagement Feature",
        "timeline": "Suggestion: +4 to 10 days",
        "complexity": "Suggestion: Medium (business rules & edge cases)",
        "cost": "Suggestion: Moderate increase (confirm priority)",
        "deps": "Cart/checkout pricing engine, admin controls",
        "risk": "Medium",
    },
    {
        "pattern": r"\b(multi[- ]?language|translation|localization|i18n|multi[- ]?currency)\b",
        "change_type": "Changed Business Logic",
        "title": "Localization / Multi-Currency Support",
        "timeline": "Suggestion: +1 to 3 weeks",
        "complexity": "Suggestion: High (UI copy, currency rounding, taxes)",
        "cost": "Suggestion: Significant increase",
        "deps": "Translation source, payment gateway currency rules",
        "risk": "High",
    },
    {
        "pattern": r"\b(earlier|sooner|deadline|by (monday|friday|next week|end of month)|in \d+ (day|week)|move up|urgent|launch (in|by))\b",
        "change_type": "Changed Deadline",
        "title": "Delivery Timeline / Deadline Change",
        "timeline": "Suggestion: Compressed schedule — review scope vs date",
        "complexity": "Suggestion: High delivery risk without scope cut",
        "cost": "Suggestion: May require rush effort or Phase 2 split",
        "deps": "Client review turnaround, QA buffer",
        "risk": "Critical",
    },
    {
        "pattern": r"\b(remove|drop|don't need|skip|cancel|no longer need|without)\b",
        "change_type": "Removed Feature",
        "title": "Potential Scope Reduction / Removal",
        "timeline": "Suggestion: Could reduce timeline once confirmed",
        "complexity": "Suggestion: Low (verify downstream dependencies)",
        "cost": "Suggestion: Potential reduction — update brief",
        "deps": "Check dependent features before deleting",
        "risk": "Low",
    },
    {
        "pattern": r"\b(refund|return|exchange|cod|cash on delivery|gst|invoice|tax|inventory|stock|shipping|razorpay|stripe|paypal)\b",
        "change_type": "Changed Requirement",
        "title": "Commerce Policy / Payment / Operations Update",
        "timeline": "Suggestion: +2 to 6 days",
        "complexity": "Suggestion: Medium",
        "cost": "Suggestion: Low to Moderate — verify exact rules",
        "deps": "Checkout, order status flow, accounting/compliance",
        "risk": "Medium",
    },
    {
        "pattern": r"\b(ai |chatbot|recommendation|personalization|virtual try[- ]?on)\b",
        "change_type": "New Feature",
        "title": "AI / Personalization Capability",
        "timeline": "Suggestion: +2 to 4 weeks",
        "complexity": "Suggestion: High (model API, cost limits, evals)",
        "cost": "Suggestion: Increase + recurring AI usage cost",
        "deps": "Data privacy disclosure, prompt/safety testing",
        "risk": "High",
    },
]


def _call_gemini_scope_diff(project: Project, requirements: List[Requirement], message: str) -> List[Dict]:
    from google import genai
    from google.genai import types

    client = genai.Client(api_key=settings.GEMINI_API_KEY)
    current_scope = "\n".join([f"- {r.req_code} [{r.status}]: {r.title}" for r in requirements])
    prompt = f"""Compare this NEW client message against the CURRENT project scope.
Return a JSON array of detected scope changes. Each object must have:
- previous_scope (string: what existed before, or "Not in current scope")
- new_scope (string: concise description of the proposed change)
- change_type (one of: "New Feature", "Removed Feature", "Changed Requirement", "Changed Deadline", "New Integration", "Changed Business Logic", "Potential Contradiction")
- evidence_quote (EXACT quote from the new client message)
- potential_impact (string)
- timeline_impact (start with "Suggestion: ")
- complexity_impact (start with "Suggestion: ")
- cost_impact (start with "Suggestion: ")
- dependency_impact (string)
- risk_impact ("Low"|"Medium"|"High"|"Critical")

Project: {project.title}
Current Scope:
{current_scope}

New Client Message:
\"\"\"{message}\"\"\"
"""
    resp = client.models.generate_content(
        model=settings.GEMINI_MODEL,
        contents=prompt,
        config=types.GenerateContentConfig(response_mime_type="application/json", temperature=0.2),
    )
    txt = (resp.text or "").strip()
    if txt.startswith("```"):
        txt = re.sub(r"^```(?:json)?\s*", "", txt)
        txt = re.sub(r"\s*```$", "", txt)
    data = json.loads(txt)
    return data if isinstance(data, list) else data.get("changes", [])


def analyze_scope_changes(
    project: Project,
    requirements: List[Requirement],
    message: str,
    use_gemini: bool = False,
) -> List[Dict]:
    """Return structured scope change candidates comparing `message` to existing project requirements."""
    if use_gemini and settings.ai_enabled and project.ai_consent_given:
        try:
            items = _call_gemini_scope_diff(project, requirements, message)
            if items:
                return items
        except Exception as exc:
            logger.warning("Gemini scope-change diff failed, falling back to rules: %s", exc)

    results: List[Dict] = []
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+|\n+", message) if s.strip()]
    seen_snippets = set()

    for sent in sentences:
        low = sent.lower()
        matched_any = False
        for rule in CHANGE_RULES:
            if re.search(rule["pattern"], low, flags=re.IGNORECASE):
                key = (rule["change_type"], sent[:60].lower())
                if key in seen_snippets:
                    continue
                seen_snippets.add(key)
                matched_any = True

                # Try to find a related existing requirement for previous_scope context
                prev = "Not currently in confirmed scope."
                for r in requirements:
                    r_words = [w for w in re.findall(r"\w+", r.title.lower()) if len(w) > 4]
                    if any(w in low for w in r_words):
                        prev = f"{r.req_code}: {r.title} ({r.status})"
                        break

                results.append(
                    {
                        "previous_scope": prev,
                        "new_scope": f"{rule['title']}: {sent}",
                        "change_type": rule["change_type"],
                        "evidence_quote": sent,
                        "potential_impact": (
                            f"Proposed {rule['change_type'].lower()} impacts existing scope baseline "
                            "and requires explicit approval before adjusting timeline or build tasks."
                        ),
                        "timeline_impact": rule["timeline"],
                        "complexity_impact": rule["complexity"],
                        "cost_impact": rule["cost"],
                        "dependency_impact": rule["deps"],
                        "risk_impact": rule["risk"],
                    }
                )
        if not matched_any and len(sent) > 20:
            results.append(
                {
                    "previous_scope": "Review against current project brief.",
                    "new_scope": sent,
                    "change_type": "Changed Requirement",
                    "evidence_quote": sent,
                    "potential_impact": "Additional client statement that may alter existing expectations or acceptance criteria.",
                    "timeline_impact": "Suggestion: Confirm effort after clarifying exact details",
                    "complexity_impact": "Suggestion: Low to Medium",
                    "cost_impact": "Suggestion: Confirm whether included in agreed scope",
                    "dependency_impact": "Check related requirements in Intelligence Workspace",
                    "risk_impact": "Medium",
                }
            )

    if not results:
        results.append(
            {
                "previous_scope": "Current project scope baseline",
                "new_scope": message.strip(),
                "change_type": "Changed Requirement",
                "evidence_quote": message.strip()[:240],
                "potential_impact": "Client message requires manual review against the current brief.",
                "timeline_impact": "Suggestion: To be confirmed",
                "complexity_impact": "Suggestion: To be confirmed",
                "cost_impact": "Suggestion: To be confirmed",
                "dependency_impact": "Review open requirements",
                "risk_impact": "Low",
            }
        )
    return results
