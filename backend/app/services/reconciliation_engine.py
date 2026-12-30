"""Live Requirement Reconciliation Engine.

Merges submitted clarification answers into the project's requirements WITHOUT
overwriting original source evidence or silently inventing client approval.
Returns a detailed before/after diff for version history.
"""

from datetime import datetime, timezone
from typing import Dict, List

from app.models import (
    ClarificationQuestion,
    Project,
    Requirement,
)
from app.services.helpers import next_req_code


def _is_answer_sufficient(answer: str) -> bool:
    cleaned = (answer or "").strip()
    if len(cleaned) < 3:
        return False
    vague_only = {"tbd", "later", "not sure", "maybe", "asap", "idk", "unknown", "depends", "pending"}
    if cleaned.lower().strip(".!") in vague_only:
        return False
    return True


def reconcile_project_answers(project: Project, requirements: List[Requirement], questions: List[ClarificationQuestion]) -> Dict:
    """Apply answered clarification questions to matching requirements.

    Preserves original `evidence_quote`, adds `clarification_evidence`, updates statuses
    where justified, and returns `diff_entries` for before/after comparison.
    """
    req_by_id = {r.id: r for r in requirements}
    req_by_code = {r.req_code: r for r in requirements}
    diff_entries: List[Dict] = []
    updated_count = 0
    still_unclear_count = 0
    now_str = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    next_version = (project.current_version or 1) + 1

    # Only process questions with non-empty answers that haven't been applied in the current state
    answered_questions = [
        q for q in questions
        if q.answer_text and q.answer_text.strip() and q.status in ("ANSWERED", "APPROVED")
        and q.applied_in_version is None
    ]

    for q in answered_questions:
        answer = q.answer_text.strip()
        target: Requirement | None = None
        if q.requirement_id and q.requirement_id in req_by_id:
            target = req_by_id[q.requirement_id]
        elif q.req_code and q.req_code in req_by_code:
            target = req_by_code[q.req_code]

        sufficient = _is_answer_sufficient(answer)
        new_status = "CONFIRMED" if sufficient else "UNCLEAR"

        if target:
            before_status = target.status
            before_desc = target.description
            before_blocker = target.is_critical_blocker

            # Preserve original evidence; record clarification answer separately
            clarification_entry = f"[{now_str} • v{next_version}] Answer to '{q.question_text[:90]}': {answer}"
            if target.clarification_evidence:
                target.clarification_evidence = f"{target.clarification_evidence}\n{clarification_entry}"
            else:
                target.clarification_evidence = clarification_entry

            if sufficient:
                target.status = "CONFIRMED"
                target.is_critical_blocker = False
                target.confidence = max(float(target.confidence or 0.7), 0.9)
                target.uncertainty_reason = ""
                if q.answer_approved:
                    target.human_approved = True
                target.last_reconciled_reason = (
                    f"Updated from {before_status} → CONFIRMED via clarification answer: \"{answer[:140]}\""
                )
                if answer.lower() not in target.description.lower():
                    target.description = f"{target.description} Clarified decision: {answer}"
                if not target.acceptance_criteria:
                    target.acceptance_criteria = [f"Implementation matches agreed clarification: {answer[:140]}"]
                updated_count += 1
            else:
                if target.status == "MISSING":
                    target.status = "UNCLEAR"
                target.uncertainty_reason = (
                    f"Client answer received (\"{answer}\") but remains too vague to confirm scope. Follow up needed."
                )
                target.last_reconciled_reason = (
                    f"Answer \"{answer}\" remained insufficient; kept as {target.status} for follow-up."
                )
                still_unclear_count += 1

            diff_entries.append(
                {
                    "req_code": target.req_code,
                    "title": target.title,
                    "before_status": before_status,
                    "after_status": target.status,
                    "before_summary": before_desc[:140],
                    "after_summary": answer,
                    "resolved_by_question": q.question_text,
                    "client_approved": bool(q.answer_approved),
                    "blocker_cleared": bool(before_blocker and not target.is_critical_blocker),
                    "change_note": target.last_reconciled_reason,
                }
            )
            q.applied_in_version = next_version
        else:
            # No linked requirement: record as a new clarified requirement so nothing is lost
            new_code = next_req_code(requirements)
            new_req = Requirement(
                project_id=project.id,
                req_code=new_code,
                title=f"Clarified: {q.category}",
                description=f"Derived from client clarification answer: {answer}",
                category=q.category if q.category != "Critical Decisions" else "Governance",
                priority=q.priority,
                weight=2.0,
                status=new_status,
                source_type="clarification",
                is_ai_suggested=False,
                is_critical_blocker=False,
                human_approved=bool(q.answer_approved),
                evidence_quote="",
                evidence_verified=False,
                evidence_note="Derived from client clarification response (no quote in original request).",
                clarification_evidence=f"[{now_str} • v{next_version}] Answer: {answer}",
                confidence=0.88 if sufficient else 0.55,
                uncertainty_reason="" if sufficient else "Answer needs further detail.",
                acceptance_criteria=[f"Verify implementation follows: {answer[:140]}"],
                last_reconciled_reason=f"Created from clarification answer to: {q.question_text[:90]}",
            )
            requirements.append(new_req)
            diff_entries.append(
                {
                    "req_code": new_code,
                    "title": new_req.title,
                    "before_status": "NONE",
                    "after_status": new_status,
                    "before_summary": "Not previously tracked as a requirement.",
                    "after_summary": answer,
                    "resolved_by_question": q.question_text,
                    "client_approved": bool(q.answer_approved),
                    "blocker_cleared": False,
                    "change_note": "Added as new requirement from client answer.",
                    "_new_requirement": new_req,
                }
            )
            q.applied_in_version = next_version
            updated_count += 1

    # Also resolve ambiguity flags whose terms were clarified by answers mentioning timeline/design/payment
    return {
        "new_version": next_version,
        "processed_answers": len(answered_questions),
        "updated_count": updated_count,
        "still_unclear_count": still_unclear_count,
        "diff_entries": diff_entries,
    }
