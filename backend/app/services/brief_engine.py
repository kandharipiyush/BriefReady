"""Project Brief Generator.

Builds a structured, assumption-safe editable project brief and deliverables checklist.
Never invents unsupported facts — unresolved details are explicitly marked "To Be Confirmed."
"""

from typing import Dict, List

from app.models import (
    AmbiguityFlag,
    ClarificationQuestion,
    ContradictionFlag,
    Project,
    Requirement,
)


def _format_req_lines(reqs: List[Requirement], include_evidence: bool = True) -> str:
    if not reqs:
        return "None recorded."
    lines = []
    for r in reqs:
        ev = ""
        if include_evidence:
            if r.evidence_quote and r.evidence_verified:
                ev = f' [Evidence: "{r.evidence_quote[:120]}"]'
            elif r.clarification_evidence:
                latest = r.clarification_evidence.splitlines()[-1]
                ev = f" [Clarification: {latest[:140]}]"
            elif r.status == "MISSING":
                ev = " [To Be Confirmed — no source wording]"
        blocker = " (CRITICAL BLOCKER)" if r.is_critical_blocker and r.status != "CONFIRMED" else ""
        lines.append(f"- {r.req_code} — {r.title} [{r.priority}]{blocker}: {r.description}{ev}")
    return "\n".join(lines)


def generate_brief_payload(
    project: Project,
    requirements: List[Requirement],
    ambiguities: List[AmbiguityFlag],
    contradictions: List[ContradictionFlag],
    questions: List[ClarificationQuestion],
    readiness: Dict,
) -> Dict:
    confirmed = [r for r in requirements if r.status == "CONFIRMED"]
    unclear = [r for r in requirements if r.status == "UNCLEAR"]
    missing = [r for r in requirements if r.status == "MISSING"]
    suggestions = [r for r in requirements if r.status == "AI_SUGGESTION"]

    functional = [r for r in requirements if r.status != "AI_SUGGESTION" and r.category in ("Functional", "Payments & Checkout", "Admin & Roles", "Integrations", "Business Logic")]
    non_functional = [r for r in requirements if r.status != "AI_SUGGESTION" and r.category in ("Design & UX", "Non-Functional", "Timeline & Delivery", "Governance", "Technical", "Operations")]

    open_questions = [q for q in questions if q.status in ("PENDING", "SKIPPED")]
    answered_questions = [q for q in questions if q.status in ("ANSWERED", "APPROVED")]

    all_deps = []
    for r in requirements:
        for d in (r.dependencies or []):
            all_deps.append(f"- {r.req_code} ({r.title}): {d}")

    all_ac = []
    for r in confirmed + unclear:
        for ac in (r.acceptance_criteria or []):
            all_ac.append(f"- {r.req_code}: {ac}")

    all_risks = []
    for r in requirements:
        for rk in (r.risks or []):
            all_risks.append(f"- [{r.risk_level}] {r.req_code} ({r.title}): {rk}")
    for c in contradictions:
        all_risks.append(f"- [CONTRADICTION] {c.title}: {c.explanation}")

    mitigations = [
        "- Require written clarification for every MISSING and UNCLEAR item before committing to delivery dates.",
        "- Keep AI-generated suggestions separated from approved scope until explicitly signed off by the client.",
        "- Log any mid-project requests inside Scope Changes and assess timeline/cost impact before accepting.",
        "- Validate core flows against written acceptance criteria during staging UAT before production launch.",
    ]

    assumptions = [
        "- All items marked 'To Be Confirmed' remain unapproved and are excluded from fixed estimates.",
        "- Client will provide brand assets, content copy, and third-party account credentials (if applicable).",
    ]
    if suggestions:
        assumptions.append(f"- {len(suggestions)} AI-suggested enhancement(s) are excluded unless approved separately.")

    sections = [
        {
            "key": "overview",
            "heading": "Project Overview",
            "content": f"{project.summary or 'Summary To Be Confirmed.'}\n\nClient: {project.client_name or 'To Be Confirmed'}\nProject Type: {project.project_type}\nSource Channel: {project.source_channel}\nVersion: v{project.current_version}",
            "status": "auto",
        },
        {
            "key": "objectives",
            "heading": "Objectives & Business Goals",
            "content": (
                f"Primary Objective: {project.objective or 'To Be Confirmed.'}\n\nBusiness Goals:\n"
                + ("\n".join(f"- {g}" for g in (project.business_goals or [])) or "- To Be Confirmed.")
            ),
            "status": "auto",
        },
        {
            "key": "stakeholders",
            "heading": "Stakeholders",
            "content": f"- Client Sponsor: {project.client_name or 'To Be Confirmed'}\n- Delivery / Engineering Lead: To Be Confirmed\n- Design / UX Reviewer: To Be Confirmed\n- Final Scope Approver: To Be Confirmed",
            "status": "tbc",
        },
        {
            "key": "user_roles",
            "heading": "User Roles",
            "content": "\n".join(f"- {u}" for u in (project.target_users or [])) or "- To Be Confirmed.",
            "status": "auto",
        },
        {
            "key": "confirmed_requirements",
            "heading": "Confirmed Requirements (Evidence-Backed)",
            "content": _format_req_lines(confirmed),
            "status": "auto",
        },
        {
            "key": "unclear_requirements",
            "heading": "Unclear Requirements (Need Clarification)",
            "content": _format_req_lines(unclear),
            "status": "tbc" if unclear else "auto",
        },
        {
            "key": "missing_requirements",
            "heading": "Missing Requirements (To Be Confirmed)",
            "content": _format_req_lines(missing, include_evidence=False),
            "status": "tbc" if missing else "auto",
        },
        {
            "key": "functional_requirements",
            "heading": "Functional Requirements",
            "content": _format_req_lines(functional, include_evidence=False),
            "status": "auto",
        },
        {
            "key": "non_functional_requirements",
            "heading": "Non-Functional Requirements & Governance",
            "content": _format_req_lines(non_functional, include_evidence=False),
            "status": "auto",
        },
        {
            "key": "technical_constraints",
            "heading": "Technical Constraints",
            "content": "\n".join(f"- {c}" for c in (project.constraints or [])) or "- Hosting, stack, performance, and security compliance constraints: To Be Confirmed.",
            "status": "tbc",
        },
        {
            "key": "deliverables",
            "heading": "Deliverables",
            "content": "\n".join(f"- {d}" for d in (project.deliverables_overview or [])) or "- To Be Confirmed.",
            "status": "auto",
        },
        {
            "key": "dependencies",
            "heading": "Dependencies",
            "content": "\n".join(all_deps) or "- No explicit technical dependencies recorded yet. Review integrations before kickoff.",
            "status": "auto" if all_deps else "tbc",
        },
        {
            "key": "acceptance_criteria",
            "heading": "Acceptance Criteria",
            "content": "\n".join(all_ac) or "- To Be Confirmed — define measurable pass/fail checks before development.",
            "status": "auto" if all_ac else "tbc",
        },
        {
            "key": "risks",
            "heading": "Risks & Ambiguities",
            "content": (
                "\n".join(all_risks)
                + (
                    "\n\nAmbiguous Source Terms:\n"
                    + "\n".join(f"- \"{a.term}\" ({a.severity}): {a.why_ambiguous}" for a in ambiguities)
                    if ambiguities
                    else ""
                )
            ).strip() or "- No risks recorded.",
            "status": "auto",
        },
        {
            "key": "mitigation",
            "heading": "Risk Mitigation Plan",
            "content": "\n".join(mitigations),
            "status": "auto",
        },
        {
            "key": "assumptions",
            "heading": "Assumptions",
            "content": "\n".join(assumptions),
            "status": "tbc",
        },
        {
            "key": "exclusions",
            "heading": "Exclusions (Out of Scope)",
            "content": "\n".join(f"- {e}" for e in (project.exclusions or [])) or "- Anything not explicitly confirmed in this brief is out of scope.",
            "status": "tbc",
        },
        {
            "key": "clarification_questions",
            "heading": "Clarification Questions",
            "content": (
                ("Open Questions:\n" + "\n".join(f"- [{q.priority}] {q.question_text}" for q in open_questions) if open_questions else "All tracked questions answered.")
                + (
                    "\n\nAnswered Questions:\n" + "\n".join(f"- {q.question_text} → {q.answer_text}" for q in answered_questions)
                    if answered_questions
                    else ""
                )
            ),
            "status": "tbc" if open_questions else "auto",
        },
        {
            "key": "open_decisions",
            "heading": "Open Decisions & Blockers",
            "content": (
                "\n".join(
                    f"- [CRITICAL BLOCKER] {b['req_code']} — {b['title']} ({b['status']})"
                    for b in readiness.get("critical_blockers", [])
                )
                or "- No critical blockers currently open. Obtain written client sign-off before development."
            ),
            "status": "tbc" if readiness.get("has_critical_blocker") else "auto",
        },
        {
            "key": "scope_boundaries",
            "heading": "Scope Boundaries & Change Control",
            "content": (
                "Confirmed scope covers only items listed under 'Confirmed Requirements'. "
                "Any newly requested feature, deadline change, or integration after baseline approval "
                "must be evaluated through BriefReady Scope Change Intelligence before implementation."
            ),
            "status": "auto",
        },
        {
            "key": "readiness",
            "heading": "Readiness Summary",
            "content": (
                f"Score: {readiness['score']}% — {readiness['display_status']}\n"
                f"Confirmed: {readiness['confirmed_count']} | Unclear: {readiness['unclear_count']} | Missing: {readiness['missing_count']} | AI Suggestions (excluded): {readiness['ai_suggestion_count']}\n\n"
                f"{readiness['explanation']}\n\n"
                f"Method: {readiness['formula_note']}"
            ),
            "status": "auto",
        },
        {
            "key": "next_steps",
            "heading": "Next Steps",
            "content": (
                "1. Share open clarification questions with the client.\n"
                "2. Record client responses in the Clarification Center and approve confirmed answers.\n"
                "3. Run Live Reconciliation to update requirements, version history, and readiness score.\n"
                "4. Resolve all Critical Blockers and finalize Acceptance Criteria.\n"
                "5. Export and obtain written client sign-off on this Project Brief before starting development."
            ),
            "status": "auto",
        },
    ]

    checklist = []
    for idx, r in enumerate(confirmed + unclear + missing, start=1):
        checklist.append(
            {
                "id": f"chk-{idx}",
                "text": f"{r.title}" + (" — [To Be Confirmed]" if r.status != "CONFIRMED" else ""),
                "category": r.category,
                "done": False,
                "req_code": r.req_code,
                "status": r.status,
            }
        )

    return {
        "title": f"{project.title} — Project Brief (v{project.current_version})",
        "sections": sections,
        "checklist": checklist,
        "version_number": project.current_version,
    }
