from typing import List

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user, get_user_project
from app.models import ClarificationQuestion, Project, ProjectBrief, ProjectVersion, User
from app.schemas import ClarificationAnswerUpdate, ClarificationQuestionOut
from app.services.brief_engine import generate_brief_payload
from app.services.export_engine import questionnaire_to_markdown
from app.services.helpers import log_activity, refresh_project_readiness
from app.services.reconciliation_engine import reconcile_project_answers

router = APIRouter(prefix="/api", tags=["Clarifications & Reconciliation"])


@router.get("/clarifications", response_model=List[ClarificationQuestionOut])
def list_all_clarifications(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(ClarificationQuestion)
        .join(Project, ClarificationQuestion.project_id == Project.id)
        .filter(Project.owner_id == user.id)
        .order_by(ClarificationQuestion.created_at.desc())
        .all()
    )


@router.patch("/questions/{question_id}", response_model=ClarificationQuestionOut)
def answer_question(
    question_id: str,
    payload: ClarificationAnswerUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(ClarificationQuestion).filter(ClarificationQuestion.id == question_id).first()
    if not q:
        raise HTTPException(status_code=404, detail="Clarification question not found.")
    get_user_project(q.project_id, user, db)

    if payload.answer_text is not None:
        q.answer_text = payload.answer_text.strip()
        if q.answer_text and payload.status is None:
            q.status = "ANSWERED"
            # Allow re-reconciliation if user edits an already-applied answer
            q.applied_in_version = None
    if payload.answer_approved is not None:
        q.answer_approved = payload.answer_approved
        if payload.answer_approved and q.answer_text:
            q.status = "APPROVED"
            q.applied_in_version = None
    if payload.status is not None:
        q.status = payload.status

    db.commit()
    db.refresh(q)
    return q


@router.post("/projects/{project_id}/questions/generate", response_model=List[ClarificationQuestionOut])
def generate_more_questions(
    project_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_user_project(project_id, user, db)
    existing_codes = {q.req_code for q in project.questions if q.req_code}
    created = []
    for r in project.requirements:
        if r.status in ("MISSING", "UNCLEAR") and r.req_code not in existing_codes:
            q = ClarificationQuestion(
                project_id=project.id,
                requirement_id=r.id,
                req_code=r.req_code,
                category="Critical Decisions" if r.is_critical_blocker else "Features",
                question_text=f"Please specify exact requirements and acceptance criteria for: {r.title}.",
                client_friendly_text=f"Could you clarify what you expect for '{r.title}'?",
                why_it_matters=r.uncertainty_reason or f"Closes an open {r.status.lower()} gap.",
                priority=r.priority,
                risk_if_unanswered=(r.risks[0] if r.risks else "Scope uncertainty remains unresolved."),
                options=[],
                status="PENDING",
            )
            db.add(q)
            created.append(q)

    if not created:
        # Offer a verification question for scope sign-off
        q = ClarificationQuestion(
            project_id=project.id,
            category="Acceptance Criteria",
            question_text="Are there any hidden exclusions, compliance standards, or third-party approvals needed before kickoff?",
            client_friendly_text="Is there anything else we should exclude or get approved before starting work?",
            why_it_matters="Final check to prevent unstated assumptions from turning into rework.",
            priority="Medium",
            risk_if_unanswered="Late surprises during QA or deployment.",
            options=["None — scope matches brief", "Need compliance/legal review first", "Will share exclusions list"],
            status="PENDING",
        )
        db.add(q)
        created.append(q)

    log_activity(db, user.id, "questions_generated", f"Generated {len(created)} additional clarification question(s) for '{project.title}'.", project_id=project.id)
    db.commit()
    for c in created:
        db.refresh(c)
    return created


@router.post("/projects/{project_id}/reconcile")
def reconcile_answers(
    project_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_user_project(project_id, user, db)
    before_readiness = {
        "score": project.readiness_score,
        "band": project.readiness_band,
        "has_critical_blocker": project.has_critical_blocker,
        "confirmed_count": sum(1 for r in project.requirements if r.status == "CONFIRMED"),
        "unclear_count": sum(1 for r in project.requirements if r.status == "UNCLEAR"),
        "missing_count": sum(1 for r in project.requirements if r.status == "MISSING"),
    }

    reqs = list(project.requirements)
    qs = list(project.questions)
    result = reconcile_project_answers(project, reqs, qs)

    if result["processed_answers"] == 0:
        raise HTTPException(
            status_code=400,
            detail="No new answered clarification questions to reconcile. Save at least one answer first.",
        )

    # Persist any newly created requirements & sanitize diff entries for JSON storage
    clean_diffs = []
    for entry in result["diff_entries"]:
        new_req = entry.pop("_new_requirement", None)
        if new_req is not None:
            db.add(new_req)
        clean_diffs.append(entry)

    project.current_version = result["new_version"]
    db.flush()
    db.refresh(project)
    after_readiness = refresh_project_readiness(db, project)

    # Save version snapshot
    version = ProjectVersion(
        project_id=project.id,
        version_number=project.current_version,
        label=f"v{project.current_version} — Reconciled {result['processed_answers']} Answer(s)",
        summary=(
            f"Reconciled {result['processed_answers']} client answer(s): "
            f"{result['updated_count']} updated/confirmed, {result['still_unclear_count']} still need follow-up. "
            f"Readiness moved {before_readiness['score']}% → {after_readiness['score']}%."
        ),
        readiness_score=after_readiness["score"],
        readiness_band=after_readiness["band"],
        has_critical_blocker=after_readiness["has_critical_blocker"],
        confirmed_count=after_readiness["confirmed_count"],
        unclear_count=after_readiness["unclear_count"],
        missing_count=after_readiness["missing_count"],
        diff_entries=clean_diffs,
    )
    db.add(version)

    # Regenerate brief draft so it reflects reconciled requirements
    brief_data = generate_brief_payload(
        project, project.requirements, project.ambiguities, project.contradictions, project.questions, after_readiness
    )
    if project.brief:
        project.brief.title = brief_data["title"]
        project.brief.sections = brief_data["sections"]
        project.brief.checklist = brief_data["checklist"]
        project.brief.version_number = project.current_version
    else:
        db.add(
            ProjectBrief(
                project_id=project.id,
                title=brief_data["title"],
                sections=brief_data["sections"],
                checklist=brief_data["checklist"],
                version_number=project.current_version,
            )
        )

    log_activity(
        db,
        user.id,
        "reconciliation_completed",
        f"Reconciled {result['processed_answers']} answer(s) in '{project.title}': Readiness {before_readiness['score']}% → {after_readiness['score']}%. Created v{project.current_version}.",
        project_id=project.id,
        metadata={"before": before_readiness["score"], "after": after_readiness["score"]},
    )

    db.commit()
    return {
        "new_version": project.current_version,
        "processed_answers": result["processed_answers"],
        "updated_count": result["updated_count"],
        "still_unclear_count": result["still_unclear_count"],
        "before_readiness": before_readiness,
        "after_readiness": after_readiness,
        "diff_entries": clean_diffs,
    }


@router.get("/projects/{project_id}/questions/export")
def export_questionnaire(
    project_id: str,
    client_friendly: bool = True,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_user_project(project_id, user, db)
    qs = [
        {
            "category": q.category,
            "question_text": q.question_text,
            "client_friendly_text": q.client_friendly_text,
            "why_it_matters": q.why_it_matters,
            "priority": q.priority,
            "options": q.options or [],
            "answer_text": q.answer_text,
        }
        for q in project.questions
    ]
    md = questionnaire_to_markdown(project.title, qs, client_friendly=client_friendly)
    return Response(
        content=md,
        media_type="text/markdown; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="briefready-questions-v{project.current_version}.md"'},
    )
