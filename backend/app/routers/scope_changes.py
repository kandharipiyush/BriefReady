import uuid
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user, get_user_project
from app.models import Project, Requirement, ScopeChange, User
from app.schemas import ScopeChangeAnalyzeRequest, ScopeChangeOut, ScopeChangeUpdate
from app.services.helpers import log_activity, next_req_code, refresh_project_readiness
from app.services.scope_change_engine import analyze_scope_changes

router = APIRouter(prefix="/api", tags=["Scope Changes"])


@router.get("/scope-changes", response_model=List[ScopeChangeOut])
def list_all_scope_changes(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(ScopeChange)
        .join(Project, ScopeChange.project_id == Project.id)
        .filter(Project.owner_id == user.id)
        .order_by(ScopeChange.created_at.desc())
        .all()
    )


@router.post("/projects/{project_id}/scope-changes/analyze", response_model=List[ScopeChangeOut], status_code=status.HTTP_201_CREATED)
def detect_scope_changes(
    project_id: str,
    payload: ScopeChangeAnalyzeRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_user_project(project_id, user, db)
    detected = analyze_scope_changes(
        project,
        project.requirements,
        payload.message.strip(),
        use_gemini=project.ai_consent_given,
    )
    batch_id = str(uuid.uuid4())
    created = []
    for item in detected:
        sc = ScopeChange(
            project_id=project.id,
            batch_id=batch_id,
            submitted_message=payload.message.strip(),
            previous_scope=item.get("previous_scope", ""),
            new_scope=item.get("new_scope", ""),
            change_type=item.get("change_type", "Changed Requirement"),
            evidence_quote=item.get("evidence_quote", ""),
            potential_impact=item.get("potential_impact", ""),
            timeline_impact=item.get("timeline_impact", "Suggestion: To be assessed"),
            complexity_impact=item.get("complexity_impact", "Suggestion: Medium"),
            cost_impact=item.get("cost_impact", "Suggestion: Confirm effort"),
            dependency_impact=item.get("dependency_impact", "Review related requirements"),
            risk_impact=item.get("risk_impact", "Medium"),
            approval_status="PENDING",
        )
        db.add(sc)
        created.append(sc)

    log_activity(
        db,
        user.id,
        "scope_change_detected",
        f"Detected {len(created)} potential scope change(s) in '{project.title}'.",
        project_id=project.id,
    )
    db.commit()
    for c in created:
        db.refresh(c)
    return created


@router.patch("/scope-changes/{change_id}", response_model=ScopeChangeOut)
def update_scope_change_status(
    change_id: str,
    payload: ScopeChangeUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sc = db.query(ScopeChange).filter(ScopeChange.id == change_id).first()
    if not sc:
        raise HTTPException(status_code=404, detail="Scope change not found.")
    project = get_user_project(sc.project_id, user, db)

    sc.approval_status = payload.approval_status
    if payload.reviewer_note is not None:
        sc.reviewer_note = payload.reviewer_note.strip()

    # If explicitly approved and it's a New Feature / New Integration, add it as a tracked requirement (idempotent by change id)
    if payload.approval_status == "APPROVED" and sc.change_type in ("New Feature", "New Integration"):
        marker = f"Approved scope change ({sc.id[:8]})"
        already_exists = any(marker in (r.last_reconciled_reason or "") for r in project.requirements)
        if not already_exists:
            code = next_req_code(project.requirements)
            short_title = sc.new_scope.split(":", 1)[0].strip() if ":" in sc.new_scope else f"Approved {sc.change_type}"
            short_title = short_title[:100]
            db.add(
                Requirement(
                    project_id=project.id,
                    req_code=code,
                    title=short_title,
                    description=sc.new_scope,
                    category="Integrations" if sc.change_type == "New Integration" else "Functional",
                    priority="Medium",
                    weight=2.0,
                    status="CONFIRMED",
                    source_type="clarification",
                    is_ai_suggested=False,
                    is_critical_blocker=False,
                    human_approved=True,
                    evidence_quote=sc.evidence_quote,
                    evidence_verified=bool(sc.evidence_quote and sc.evidence_quote.strip() in (sc.submitted_message or "")),
                    evidence_note="Verified from approved follow-up scope-change message (not in original baseline request).",
                    clarification_evidence=sc.submitted_message,
                    confidence=0.95,
                    last_reconciled_reason=marker,
                )
            )
            db.flush()
            refresh_project_readiness(db, project)

    log_activity(
        db,
        user.id,
        "scope_change_reviewed",
        f"Marked scope change '{sc.change_type}' as {sc.approval_status} in '{project.title}'.",
        project_id=project.id,
    )
    db.commit()
    db.refresh(sc)
    return sc
