from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user, get_user_project
from app.models import AmbiguityFlag, ClarificationQuestion, ContradictionFlag, Requirement, User
from app.schemas import RequirementCreate, RequirementOut, RequirementUpdate
from app.services.evidence_engine import verify_evidence
from app.services.helpers import log_activity, next_req_code, refresh_project_readiness

router = APIRouter(prefix="/api", tags=["Requirements"])


@router.get("/requirements", response_model=List[RequirementOut])
def list_all_requirements(
    status_filter: str = "",
    project_id: str = "",
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    from app.models import Project

    q = (
        db.query(Requirement)
        .join(Project, Requirement.project_id == Project.id)
        .filter(Project.owner_id == user.id)
    )
    if project_id:
        q = q.filter(Requirement.project_id == project_id)
    if status_filter:
        q = q.filter(Requirement.status == status_filter.upper())
    return q.order_by(Requirement.project_id, Requirement.req_code).all()


@router.post("/projects/{project_id}/requirements", response_model=RequirementOut, status_code=status.HTTP_201_CREATED)
def create_requirement(
    project_id: str,
    payload: RequirementCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_user_project(project_id, user, db)
    code = next_req_code(project.requirements)

    ev = verify_evidence(project.original_request, payload.evidence_quote, payload.status)
    # Manual requirements keep user's chosen status but still record verification accurately
    req = Requirement(
        project_id=project.id,
        req_code=code,
        title=payload.title.strip(),
        description=payload.description.strip(),
        category=payload.category,
        priority=payload.priority,
        weight=payload.weight,
        status=payload.status,
        source_type=payload.source_type,
        is_ai_suggested=(payload.status == "AI_SUGGESTION"),
        is_critical_blocker=payload.is_critical_blocker,
        human_approved=payload.human_approved,
        evidence_quote=ev["evidence_quote"] or payload.evidence_quote,
        evidence_verified=ev["evidence_verified"],
        evidence_start=ev["evidence_start"],
        evidence_end=ev["evidence_end"],
        evidence_note=payload.evidence_note or ev["evidence_note"],
        confidence=1.0 if payload.source_type == "manual" else 0.75,
        uncertainty_reason=payload.uncertainty_reason,
        dependencies=payload.dependencies,
        risks=payload.risks,
        risk_level=payload.risk_level,
        acceptance_criteria=payload.acceptance_criteria,
    )
    db.add(req)
    db.flush()
    refresh_project_readiness(db, project)
    log_activity(db, user.id, "requirement_added", f"Added {code} '{req.title}' ({req.status}) to {project.title}.", project_id=project.id)
    db.commit()
    db.refresh(req)
    return req


@router.patch("/requirements/{req_id}", response_model=RequirementOut)
def update_requirement(
    req_id: str,
    payload: RequirementUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    req = db.query(Requirement).filter(Requirement.id == req_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Requirement not found.")
    project = get_user_project(req.project_id, user, db)

    data = payload.model_dump(exclude_unset=True)
    for field, value in data.items():
        setattr(req, field, value)

    if "status" in data:
        if data["status"] == "CONFIRMED":
            req.is_ai_suggested = False
            req.is_critical_blocker = False
        elif data["status"] == "AI_SUGGESTION":
            req.is_ai_suggested = True

    if "evidence_quote" in data:
        ev = verify_evidence(project.original_request, data["evidence_quote"] or "", req.status)
        req.evidence_verified = ev["evidence_verified"]
        req.evidence_start = ev["evidence_start"]
        req.evidence_end = ev["evidence_end"]
        if not ("evidence_note" in data and data["evidence_note"]):
            req.evidence_note = ev["evidence_note"]

    refresh_project_readiness(db, project)
    log_activity(db, user.id, "requirement_updated", f"Updated {req.req_code} '{req.title}' → {req.status}.", project_id=project.id)
    db.commit()
    db.refresh(req)
    return req


@router.delete("/requirements/{req_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_requirement(
    req_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    req = db.query(Requirement).filter(Requirement.id == req_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Requirement not found.")
    project = get_user_project(req.project_id, user, db)
    code = req.req_code
    db.query(ClarificationQuestion).filter(
        ClarificationQuestion.project_id == project.id,
        ClarificationQuestion.requirement_id == req.id,
    ).update({"req_code": "", "requirement_id": None})
    db.delete(req)
    db.flush()
    refresh_project_readiness(db, project)
    log_activity(db, user.id, "requirement_deleted", f"Removed {code} from {project.title}.", project_id=project.id)
    db.commit()
    return None


@router.patch("/ambiguities/{flag_id}/resolve")
def resolve_ambiguity(
    flag_id: str,
    body: dict,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    flag = db.query(AmbiguityFlag).filter(AmbiguityFlag.id == flag_id).first()
    if not flag:
        raise HTTPException(status_code=404, detail="Ambiguity flag not found.")
    get_user_project(flag.project_id, user, db)
    flag.resolved = bool(body.get("resolved", True))
    flag.resolved_definition = str(body.get("resolved_definition", "")).strip()
    db.commit()
    return {"id": flag.id, "resolved": flag.resolved, "resolved_definition": flag.resolved_definition}


@router.patch("/contradictions/{flag_id}/resolve")
def resolve_contradiction(
    flag_id: str,
    body: dict,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    flag = db.query(ContradictionFlag).filter(ContradictionFlag.id == flag_id).first()
    if not flag:
        raise HTTPException(status_code=404, detail="Contradiction flag not found.")
    get_user_project(flag.project_id, user, db)
    flag.resolved = bool(body.get("resolved", True))
    flag.resolution_note = str(body.get("resolution_note", "")).strip()
    db.commit()
    return {"id": flag.id, "resolved": flag.resolved, "resolution_note": flag.resolution_note}
