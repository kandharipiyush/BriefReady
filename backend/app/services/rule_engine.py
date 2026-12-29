"""Deterministic Ambiguity, Contradiction & Gap Rule Engine.

Complements the LLM with verifiable rule-based checks so vague wording,
contradictions, and common missing decisions are always caught.
"""

import re
from typing import Dict, List

AMBIGUITY_RULES = [
    {
        "pattern": r"\bmodern\b",
        "term": "modern",
        "severity": "Medium",
        "why": "Visual style is subjective and varies widely between clients (minimalist, editorial, bold, dark-mode, luxury).",
        "interpretations": [
            "Minimalist layout with neutral palette and clean typography",
            "High-visual brand storefront with editorial photography and micro-animations",
            "Template-based contemporary theme matching 2–3 reference sites",
        ],
    },
    {
        "pattern": r"\b(easy to use|user-friendly|intuitive|simple to use)\b",
        "term": "easy to use / user-friendly",
        "severity": "Medium",
        "why": "No measurable UX target, accessibility level, or target user persona is specified.",
        "interpretations": [
            "Guest checkout in 3 steps or fewer on mobile",
            "WCAG 2.1 AA accessibility compliance and keyboard navigation",
            "Non-technical admin interface with guided workflows and tooltips",
        ],
    },
    {
        "pattern": r"\b(asap|as soon as possible|urgently|quickly|soon)\b",
        "term": "ASAP / as soon as possible",
        "severity": "Critical",
        "why": "No concrete calendar launch date, phased milestone, or hard deadline is defined.",
        "interpretations": [
            "MVP launch within 2–3 weeks with core features only",
            "Standard 6–8 week delivery including testing and revisions",
            "Hard event-driven launch date that requires scope reduction",
        ],
    },
    {
        "pattern": r"\b(fast|high performance|performant|blazing|quick loading)\b",
        "term": "fast / high performance",
        "severity": "Medium",
        "why": "Performance is unquantified without latency, Lighthouse, or concurrency targets.",
        "interpretations": [
            "Core Web Vitals passing (LCP < 2.5s on mobile 4G)",
            "API response time under 300ms p95",
            "Support for a specified concurrent traffic load",
        ],
    },
    {
        "pattern": r"\b(secure|security|safe|protected)\b",
        "term": "secure",
        "severity": "High",
        "why": "Security requirements vary sharply depending on compliance, payment data, and authentication needs.",
        "interpretations": [
            "HTTPS + hashed passwords + JWT/session auth + OWASP basics",
            "PCI-DSS offloading via hosted payment checkout (e.g., Razorpay/Stripe)",
            "Role-based access control (RBAC), MFA, and audit logging",
        ],
    },
    {
        "pattern": r"\b(complete|full|everything|all-in-one|end-to-end)\b",
        "term": "complete / full",
        "severity": "High",
        "why": "Open-ended scope boundaries often cause disputes over which features are included vs. out of scope.",
        "interpretations": [
            "Strict MVP checklist with agreed acceptance criteria",
            "Full production release including analytics, notifications, and docs",
            "Phased delivery: Phase 1 core launch, Phase 2 enhancements",
        ],
    },
    {
        "pattern": r"\b(scalable|scale|enterprise-grade)\b",
        "term": "scalable",
        "severity": "Medium",
        "why": "No expected user volume, data growth, or infrastructure budget is stated.",
        "interpretations": [
            "Modular architecture ready for 1k–10k monthly active users",
            "Cloud-native auto-scaling with managed DB and caching",
            "Multi-tenant SaaS readiness from day one",
        ],
    },
    {
        "pattern": r"\b(clean|professional|premium|beautiful|sleek)\b",
        "term": "clean / professional design",
        "severity": "Low",
        "why": "Aesthetic terms require reference URLs, brand guidelines, or Figma approval before build.",
        "interpretations": [
            "Client supplies brand colors, fonts, logo, and 2 reference sites",
            "Designer proposes a moodboard and style guide for approval first",
        ],
    },
    {
        "pattern": r"\b(cheap|low cost|affordable|budget-friendly)\b",
        "term": "affordable / low cost",
        "severity": "High",
        "why": "Budget expectation is not expressed as a currency range or ceiling.",
        "interpretations": [
            "Leverage open-source / hosted SaaS services to minimize build time",
            "Reduce feature scope into an initial MVP within an explicit budget cap",
        ],
    },
    {
        "pattern": r"\b(seamless|smooth|automatically|smart)\b",
        "term": "seamless / smart / automated",
        "severity": "Medium",
        "why": "Implies automation or integration logic whose triggers, rules, and failure handling are undefined.",
        "interpretations": [
            "Defined event triggers with manual fallback",
            "Third-party integration via official API/webhooks",
        ],
    },
]


def detect_ambiguities(source_text: str) -> List[Dict]:
    """Scan original client text for vague terms and return anchored ambiguity flags."""
    found: List[Dict] = []
    seen_terms = set()

    for rule in AMBIGUITY_RULES:
        match = re.search(rule["pattern"], source_text, flags=re.IGNORECASE)
        if not match:
            continue
        term_key = rule["term"]
        if term_key in seen_terms:
            continue
        seen_terms.add(term_key)

        start, end = match.start(), match.end()
        # Extract surrounding sentence snippet for readable context
        left = max(0, source_text.rfind(".", 0, start) + 1)
        next_period = source_text.find(".", end)
        right = next_period + 1 if next_period != -1 else len(source_text)
        quote = source_text[left:right].strip()
        if len(quote) > 220:
            quote = source_text[max(0, start - 50) : min(len(source_text), end + 60)].strip()

        found.append(
            {
                "term": match.group(0),
                "evidence_quote": quote,
                "evidence_start": start,
                "evidence_end": end,
                "why_ambiguous": rule["why"],
                "possible_interpretations": rule["interpretations"],
                "severity": rule["severity"],
            }
        )
    return found


def detect_contradictions(source_text: str) -> List[Dict]:
    """Detect common textual contradictions in informal project requests."""
    text = source_text.lower()
    conflicts: List[Dict] = []

    def _snippet(keyword_regex: str) -> str:
        m = re.search(keyword_regex, source_text, flags=re.IGNORECASE)
        if not m:
            return ""
        left = max(0, source_text.rfind(".", 0, m.start()) + 1)
        next_p = source_text.find(".", m.end())
        right = next_p + 1 if next_p != -1 else len(source_text)
        return source_text[left:right].strip()

    # Guest checkout vs login required
    if re.search(r"\b(no login|no account|guest checkout|without (an )?account)\b", text) and re.search(
        r"\b(must log ?in|account required|require (users to )?sign ?up|only registered)\b", text
    ):
        conflicts.append(
            {
                "title": "Checkout access conflict (Guest vs Required Account)",
                "statement_a": "Mentions guest checkout / no account required.",
                "statement_b": "Also requires user login or account registration.",
                "source_a": _snippet(r"no login|no account|guest checkout|without (an )?account"),
                "source_b": _snippet(r"must log ?in|account required|require (users to )?sign ?up|only registered"),
                "explanation": "Both frictionless guest access and mandatory account creation are implied, which changes checkout flow and database design.",
                "potential_impact": "Delayed UX approval, broken checkout funnel, and authentication rework.",
                "suggested_clarification": "Should guest checkout be allowed for orders, with account creation optional after purchase?",
                "severity": "High",
            }
        )

    # Free / no budget vs enterprise / ASAP
    if re.search(r"\b(free|minimal budget|very low budget|cheap)\b", text) and re.search(
        r"\b(enterprise|custom ai|ios and android|native mobile|full suite)\b", text
    ):
        conflicts.append(
            {
                "title": "Budget vs scope complexity mismatch",
                "statement_a": "Indicates a minimal or low-cost budget constraint.",
                "statement_b": "Requests broad, complex, or multi-platform capabilities.",
                "source_a": _snippet(r"free|minimal budget|very low budget|cheap"),
                "source_b": _snippet(r"enterprise|custom ai|ios and android|native mobile|full suite"),
                "explanation": "Scope breadth may exceed what is achievable under a minimal budget without phased delivery.",
                "potential_impact": "High risk of expectation gap, unfinished deliverables, or budget overrun.",
                "suggested_clarification": "What is the approved budget ceiling, and which features can move to Phase 2?",
                "severity": "High",
            }
        )

    # Offline vs real-time cloud sync
    if re.search(r"\b(no internet|offline only|fully offline)\b", text) and re.search(
        r"\b(real[- ]time|live sync|online payment|cloud)\b", text
    ):
        conflicts.append(
            {
                "title": "Offline constraint vs real-time online dependency",
                "statement_a": "Requests offline operation.",
                "statement_b": "Requires real-time cloud/online capabilities.",
                "source_a": _snippet(r"no internet|offline only|fully offline"),
                "source_b": _snippet(r"real[- ]time|live sync|online payment|cloud"),
                "explanation": "Real-time payments or sync require connectivity, whereas offline mode needs local queueing and conflict resolution.",
                "potential_impact": "Major architectural complexity and edge-case bugs.",
                "suggested_clarification": "Which specific workflows must work offline and how should conflicts sync when back online?",
                "severity": "High",
            }
        )

    # Fast launch vs extensive features / multi-deadline
    weeks = re.findall(r"\b(\d+)\s*(day|days|week|weeks|month|months)\b", text)
    if len(weeks) >= 2:
        unique = list({f"{n} {u.rstrip('s')}" for n, u in weeks})
        if len(unique) >= 2:
            conflicts.append(
                {
                    "title": "Multiple delivery timeframes mentioned",
                    "statement_a": f"References timeframe: {unique[0]}.",
                    "statement_b": f"Also references timeframe: {unique[1]}.",
                    "source_a": _snippet(rf"{weeks[0][0]}\s*{weeks[0][1]}"),
                    "source_b": _snippet(rf"{weeks[1][0]}\s*{weeks[1][1]}"),
                    "explanation": "More than one timeframe appears in the request; confirm whether they represent MVP vs full launch or conflicting expectations.",
                    "potential_impact": "Misaligned sprint planning and missed launch expectations.",
                    "suggested_clarification": "Which date is the hard MVP launch deadline, and what belongs in later phases?",
                    "severity": "Medium",
                }
            )

    return conflicts
