import re
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user, get_user_project
from app.models import ProjectBrief, User
from app.schemas import BriefUpdate, ProjectBriefOut
from app.services.brief_engine import generate_brief_payload
from app.services.export_engine import (
    brief_to_docx_bytes,
    brief_to_markdown,
    brief_to_pdf_bytes,
)
from app.services.helpers import log_activity
from app.services.readiness_engine import calculate_readiness

router = APIRouter(prefix="/api/projects/{project_id}/brief", tags=["Project Briefs"])


def _safe_filename(title: str) -> str:
    return re.sub(r"[^a-zA-Z0-9_-]+", "-", title).strip("-").lower()[:60] or "briefready-brief"


@router.get("", response_model=ProjectBriefOut)
def get_brief(
    project_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_user_project(project_id, user, db)
    if not project.brief:
        readiness = calculate_readiness(project.requirements, project.questions)
        data = generate_brief_payload(
            project, project.requirements, project.ambiguities, project.contradictions, project.questions, readiness
        )
        brief = ProjectBrief(
            project_id=project.id,
            title=data["title"],
            sections=data["sections"],
            checklist=data["checklist"],
            version_number=project.current_version,
        )
        db.add(brief)
        db.commit()
        db.refresh(brief)
        return brief
    return project.brief


@router.post("/regenerate", response_model=ProjectBriefOut)
def regenerate_brief(
    project_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_user_project(project_id, user, db)
    readiness = calculate_readiness(project.requirements, project.questions)
    data = generate_brief_payload(
        project, project.requirements, project.ambiguities, project.contradictions, project.questions, readiness
    )
    if project.brief:
        project.brief.title = data["title"]
        project.brief.sections = data["sections"]
        project.brief.checklist = data["checklist"]
        project.brief.version_number = project.current_version
        project.brief.last_generated_at = datetime.now(timezone.utc)
        brief = project.brief
    else:
        brief = ProjectBrief(
            project_id=project.id,
            title=data["title"],
            sections=data["sections"],
            checklist=data["checklist"],
            version_number=project.current_version,
        )
        db.add(brief)

    log_activity(db, user.id, "brief_regenerated", f"Regenerated Project Brief for '{project.title}' (v{project.current_version}).", project_id=project.id)
    db.commit()
    db.refresh(brief)
    return brief


@router.put("", response_model=ProjectBriefOut)
def update_brief(
    project_id: str,
    payload: BriefUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_user_project(project_id, user, db)
    brief = project.brief
    if not brief:
        raise HTTPException(status_code=404, detail="Brief not generated yet.")

    if payload.title is not None:
        brief.title = payload.title.strip()
    if payload.sections is not None:
        brief.sections = [s.model_dump() for s in payload.sections]
    if payload.checklist is not None:
        brief.checklist = [c.model_dump() for c in payload.checklist]

    db.commit()
    db.refresh(brief)
    return brief


@router.get("/export/{fmt}")
def export_brief(
    project_id: str,
    fmt: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_user_project(project_id, user, db)
    brief = project.brief
    if not brief:
        raise HTTPException(status_code=404, detail="Brief not generated yet.")
    readiness = calculate_readiness(project.requirements, project.questions)
    meta = {
        "readiness_score": readiness["score"],
        "display_status": readiness["display_status"],
        "version": project.current_version,
    }
    slug = _safe_filename(project.title)
    fmt = fmt.lower()

    if fmt in ("md", "markdown"):
        md = brief_to_markdown(brief.title, brief.sections or [], brief.checklist or [], meta)
        return Response(
            content=md,
            media_type="text/markdown; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{slug}-brief-v{project.current_version}.md"'},
        )
    if fmt == "pdf":
        pdf_bytes = brief_to_pdf_bytes(brief.title, brief.sections or [], brief.checklist or [], meta)
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="{slug}-brief-v{project.current_version}.pdf"'},
        )
    if fmt in ("docx", "doc"):
        docx_bytes = brief_to_docx_bytes(brief.title, brief.sections or [], brief.checklist or [], meta)
        return Response(
            content=docx_bytes,
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            headers={"Content-Disposition": f'attachment; filename="{slug}-brief-v{project.current_version}.docx"'},
        )
    if fmt == "json":
        import json

        data = {
            "title": brief.title,
            "meta": meta,
            "sections": brief.sections,
            "checklist": brief.checklist,
        }
        return Response(
            content=json.dumps(data, indent=2),
            media_type="application/json",
            headers={"Content-Disposition": f'attachment; filename="{slug}-brief-v{project.current_version}.json"'},
        )
    raise HTTPException(status_code=400, detail=f"Unsupported export format: {fmt}. Use md, pdf, docx, or json.")
