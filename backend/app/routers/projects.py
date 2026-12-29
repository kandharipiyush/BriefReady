from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.deps import get_current_user, get_user_project
from app.models import (
    AmbiguityFlag,
    ClarificationQuestion,
    ContradictionFlag,
    Project,
    ProjectBrief,
    ProjectVersion,
    Requirement,
    User,
)
from app.schemas import (
    ProjectBriefOut,
    ProjectCreateAnalyze,
    ProjectDetailOut,
    ProjectSummaryOut,
    ProjectUpdate,
    ReadinessBreakdown,
)
from app.services.ai_engine import run_full_analysis
from app.services.brief_engine import generate_brief_payload
from app.services.demo_seed import DEMO_ECOMMERCE_REQUEST, seed_demo_data
from app.services.helpers import log_activity, refresh_project_readiness
from app.services.readiness_engine import calculate_readiness

router = APIRouter(prefix="/api/projects", tags=["Projects"])
settings = get_settings()


def _to_summary(p: Project) -> ProjectSummaryOut:
    reqs = p.requirements or []
    qs = p.questions or []
    scs = p.scope_changes or []
    return ProjectSummaryOut(
        id=p.id,
        title=p.title,
        client_name=p.client_name,
        project_type=p.project_type,
        source_channel=p.source_channel,
        summary=p.summary,
        ai_provider_used=p.ai_provider_used,
        is_demo=p.is_demo,
        current_version=p.current_version,
        readiness_score=p.readiness_score,
        readiness_band=p.readiness_band,
        has_critical_blocker=p.has_critical_blocker,
        status=p.status,
        confirmed_count=sum(1 for r in reqs if r.status == "CONFIRMED"),
        unclear_count=sum(1 for r in reqs if r.status == "UNCLEAR"),
        missing_count=sum(1 for r in reqs if r.status == "MISSING"),
        ai_suggestion_count=sum(1 for r in reqs if r.status == "AI_SUGGESTION"),
        pending_questions_count=sum(1 for q in qs if q.status == "PENDING"),
        critical_gaps_count=sum(1 for r in reqs if r.is_critical_blocker and r.status != "CONFIRMED"),
        scope_changes_count=len(scs),
        created_at=p.created_at,
        updated_at=p.updated_at,
    )


def _to_detail(p: Project) -> ProjectDetailOut:
    readiness = calculate_readiness(p.requirements, p.questions)
    reqs_sorted = sorted(p.requirements, key=lambda r: r.req_code)
    vers_sorted = sorted(p.versions, key=lambda v: v.version_number, reverse=True)
    scs_sorted = sorted(p.scope_changes, key=lambda s: s.created_at, reverse=True)
    return ProjectDetailOut(
        id=p.id,
        title=p.title,
        client_name=p.client_name,
        project_type=p.project_type,
        original_request=p.original_request,
        request_redacted=p.request_redacted,
        source_channel=p.source_channel,
        summary=p.summary,
        objective=p.objective,
        target_users=p.target_users or [],
        business_goals=p.business_goals or [],
        deliverables_overview=p.deliverables_overview or [],
        constraints=p.constraints or [],
        exclusions=p.exclusions or [],
        ai_provider_used=p.ai_provider_used,
        ai_consent_given=p.ai_consent_given,
        is_demo=p.is_demo,
        current_version=p.current_version,
        readiness_score=readiness["score"],
        readiness_band=readiness["band"],
        has_critical_blocker=readiness["has_critical_blocker"],
        status=p.status,
        created_at=p.created_at,
        updated_at=p.updated_at,
        readiness=ReadinessBreakdown(**readiness),
        requirements=reqs_sorted,
        ambiguities=p.ambiguities,
        contradictions=p.contradictions,
        questions=p.questions,
        scope_changes=scs_sorted,
        versions=vers_sorted,
        brief=ProjectBriefOut.model_validate(p.brief) if p.brief else None,
    )


@router.get("", response_model=List[ProjectSummaryOut])
def list_projects(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    projects = (
        db.query(Project)
        .filter(Project.owner_id == user.id)
        .order_by(Project.updated_at.desc())
        .all()
    )
    return [_to_summary(p) for p in projects]


@router.post("/analyze", response_model=ProjectDetailOut, status_code=status.HTTP_201_CREATED)
def create_and_analyze_project(
    payload: ProjectCreateAnalyze,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if len(payload.original_request) > settings.MAX_REQUEST_CHARS:
        raise HTTPException(
            status_code=400,
            detail=f"Request text exceeds maximum allowed length of {settings.MAX_REQUEST_CHARS} characters.",
        )

    analysis = run_full_analysis(
        title=payload.title.strip(),
        request_text=payload.original_request.strip(),
        project_type=payload.project_type.strip(),
        ai_consent_given=payload.ai_consent_given,
    )

    stored_text = (
        payload.original_request.strip()
        if user.retain_raw_requests
        else "[Raw request text omitted per user privacy retention setting; verified quotes retained.]"
    )

    project = Project(
        owner_id=user.id,
        title=payload.title.strip(),
        client_name=payload.client_name.strip(),
        project_type=payload.project_type.strip(),
        original_request=stored_text,
        request_redacted=not user.retain_raw_requests,
        source_channel=payload.source_channel.strip(),
        summary=analysis["summary"],
        objective=analysis["objective"],
        target_users=analysis["target_users"],
        business_goals=analysis["business_goals"],
        deliverables_overview=analysis["deliverables_overview"],
        constraints=analysis["constraints"],
        exclusions=analysis["exclusions"],
        ai_provider_used=analysis["provider_used"],
        ai_consent_given=payload.ai_consent_given,
        is_demo=False,
        current_version=1,
    )
    db.add(project)
    db.flush()

    req_by_title = {}
    req_objects = []
    for r in analysis["requirements"]:
        obj = Requirement(project_id=project.id, **r)
        db.add(obj)
        req_objects.append(obj)
        req_by_title[r["title"].lower()] = obj
    db.flush()

    amb_objects = []
    for a in analysis["ambiguities"]:
        obj = AmbiguityFlag(project_id=project.id, **a)
        db.add(obj)
        amb_objects.append(obj)

    con_objects = []
    for c in analysis["contradictions"]:
        obj = ContradictionFlag(project_id=project.id, **c)
        db.add(obj)
        con_objects.append(obj)

    q_objects = []
    for q in analysis["questions"]:
        matched_req = req_by_title.get((q.get("req_title") or "").lower())
        obj = ClarificationQuestion(
            project_id=project.id,
            requirement_id=matched_req.id if matched_req else None,
            req_code=matched_req.req_code if matched_req else "",
            category=q.get("category", "Critical Decisions"),
            question_text=q["question_text"],
            client_friendly_text=q.get("client_friendly_text") or q["question_text"],
            why_it_matters=q.get("why_it_matters", "Clarifies project scope before development."),
            priority=q.get("priority", "High"),
            risk_if_unanswered=q.get("risk_if_unanswered", "Potential scope ambiguity."),
            options=q.get("options", []),
            status="PENDING",
        )
        db.add(obj)
        q_objects.append(obj)
    db.flush()

    readiness = refresh_project_readiness(db, project)

    db.add(
        ProjectVersion(
            project_id=project.id,
            version_number=1,
            label="v1 — Initial AI Analysis",
            summary=(
                f"Analyzed with {analysis['provider_used']}. "
                f"{readiness['confirmed_count']} Confirmed, {readiness['unclear_count']} Unclear, {readiness['missing_count']} Missing."
            ),
            readiness_score=readiness["score"],
            readiness_band=readiness["band"],
            has_critical_blocker=readiness["has_critical_blocker"],
            confirmed_count=readiness["confirmed_count"],
            unclear_count=readiness["unclear_count"],
            missing_count=readiness["missing_count"],
            diff_entries=[],
        )
    )

    brief_data = generate_brief_payload(project, req_objects, amb_objects, con_objects, q_objects, readiness)
    db.add(
        ProjectBrief(
            project_id=project.id,
            title=brief_data["title"],
            sections=brief_data["sections"],
            checklist=brief_data["checklist"],
            version_number=1,
        )
    )

    log_activity(
        db,
        user.id,
        "analysis_completed",
        f"Analyzed '{project.title}' — Readiness {readiness['score']}% ({readiness['confirmed_count']} Confirmed, {readiness['missing_count']} Missing).",
        project_id=project.id,
        metadata={"provider": analysis["provider_used"]},
    )

    db.commit()
    db.refresh(project)
    return _to_detail(project)


@router.post("/load-demo", response_model=ProjectDetailOut)
def load_demo_project_for_user(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Clone/load the flagship e-commerce clothing brand demo project into the current user's workspace."""
    existing = (
        db.query(Project)
        .filter(Project.owner_id == user.id, Project.title == "Modern E-Commerce Website for a Clothing Brand")
        .first()
    )
    if existing:
        return _to_detail(existing)

    # For fresh non-demo accounts, analyze the exact demo request into their own workspace
    if user.is_demo:
        seed_demo_data(db)
        demo_p = db.query(Project).filter(Project.owner_id == user.id, Project.is_demo == True).first()
        if demo_p:
            return _to_detail(demo_p)

    payload = ProjectCreateAnalyze(
        title="Modern E-Commerce Website for a Clothing Brand",
        client_name="Aarav Mehta • Vela Apparel (Demo)",
        project_type="E-Commerce Web Application",
        source_channel="WhatsApp Message",
        original_request=DEMO_ECOMMERCE_REQUEST,
        ai_consent_given=False,
    )
    return create_and_analyze_project(payload, user, db)


@router.get("/{project_id}", response_model=ProjectDetailOut)
def get_project(
    project_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_user_project(project_id, user, db)
    return _to_detail(project)


@router.patch("/{project_id}", response_model=ProjectSummaryOut)
def update_project(
    project_id: str,
    payload: ProjectUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_user_project(project_id, user, db)
    if payload.title is not None:
        project.title = payload.title.strip()
    if payload.client_name is not None:
        project.client_name = payload.client_name.strip()
    if payload.project_type is not None:
        project.project_type = payload.project_type.strip()
    if payload.status is not None:
        project.status = payload.status.strip()
    db.commit()
    db.refresh(project)
    return _to_summary(project)


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(
    project_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_user_project(project_id, user, db)
    title = project.title
    db.delete(project)
    log_activity(db, user.id, "project_deleted", f"Deleted project '{title}' and all associated data.")
    db.commit()
    return None
