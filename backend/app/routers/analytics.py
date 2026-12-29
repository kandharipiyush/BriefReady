from collections import Counter
from typing import Dict

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models import (
    ActivityLog,
    AmbiguityFlag,
    ClarificationQuestion,
    Project,
    Requirement,
    ScopeChange,
    User,
)

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


@router.get("/dashboard")
def get_dashboard_analytics(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict:
    projects = db.query(Project).filter(Project.owner_id == user.id).order_by(Project.updated_at.desc()).all()
    project_ids = [p.id for p in projects]

    if not project_ids:
        return {
            "kpis": {
                "total_projects": 0,
                "requirements_identified": 0,
                "critical_gaps": 0,
                "clarifications_pending": 0,
                "projects_ready_for_review": 0,
            },
            "status_distribution": [],
            "readiness_overview": [],
            "scope_change_trends": [],
            "category_breakdown": [],
            "ambiguity_hotspots": [],
            "pending_decisions": [],
            "critical_blockers": [],
            "latest_scope_changes": [],
            "recent_activity": [],
        }

    reqs = db.query(Requirement).filter(Requirement.project_id.in_(project_ids)).all()
    qs = db.query(ClarificationQuestion).filter(ClarificationQuestion.project_id.in_(project_ids)).all()
    scs = db.query(ScopeChange).filter(ScopeChange.project_id.in_(project_ids)).order_by(ScopeChange.created_at.desc()).all()
    ambs = db.query(AmbiguityFlag).filter(AmbiguityFlag.project_id.in_(project_ids)).all()
    acts = (
        db.query(ActivityLog)
        .filter(ActivityLog.owner_id == user.id)
        .order_by(ActivityLog.created_at.desc())
        .limit(10)
        .all()
    )

    p_map = {p.id: p.title for p in projects}

    status_counts = Counter(r.status for r in reqs)
    cat_counts = Counter(r.category for r in reqs if r.status != "AI_SUGGESTION")
    amb_counts = Counter(a.term.lower() for a in ambs)
    sc_type_counts = Counter(s.change_type for s in scs)
    sc_status_counts = Counter(s.approval_status for s in scs)

    critical_blockers = [
        {
            "id": r.id,
            "project_id": r.project_id,
            "project_title": p_map.get(r.project_id, ""),
            "req_code": r.req_code,
            "title": r.title,
            "status": r.status,
            "priority": r.priority,
        }
        for r in reqs
        if r.is_critical_blocker and r.status != "CONFIRMED"
    ]

    pending_qs = [
        {
            "id": q.id,
            "project_id": q.project_id,
            "project_title": p_map.get(q.project_id, ""),
            "question_text": q.question_text,
            "priority": q.priority,
            "category": q.category,
        }
        for q in qs
        if q.status == "PENDING"
    ]

    ready_projects = sum(
        1 for p in projects if p.readiness_score >= 80 and not p.has_critical_blocker
    )

    return {
        "kpis": {
            "total_projects": len(projects),
            "requirements_identified": len(reqs),
            "critical_gaps": len(critical_blockers),
            "clarifications_pending": len(pending_qs),
            "projects_ready_for_review": ready_projects,
        },
        "status_distribution": [
            {"name": "Confirmed", "value": status_counts.get("CONFIRMED", 0), "color": "#10B981"},
            {"name": "Unclear", "value": status_counts.get("UNCLEAR", 0), "color": "#F59E0B"},
            {"name": "Missing", "value": status_counts.get("MISSING", 0), "color": "#EF4444"},
            {"name": "AI Suggestions", "value": status_counts.get("AI_SUGGESTION", 0), "color": "#8B5CF6"},
        ],
        "readiness_overview": [
            {
                "project": p.title[:26] + ("…" if len(p.title) > 26 else ""),
                "full_title": p.title,
                "score": p.readiness_score,
                "blocked": p.has_critical_blocker,
                "version": p.current_version,
            }
            for p in projects
        ],
        "scope_change_trends": [
            {"type": k, "count": v} for k, v in sc_type_counts.most_common()
        ] or [{"type": "No changes yet", "count": 0}],
        "scope_change_statuses": [
            {"name": k, "value": v} for k, v in sc_status_counts.items()
        ],
        "category_breakdown": [
            {"category": k, "count": v} for k, v in cat_counts.most_common(8)
        ],
        "ambiguity_hotspots": [
            {"term": k, "count": v} for k, v in amb_counts.most_common(8)
        ],
        "pending_decisions": pending_qs[:6],
        "critical_blockers": critical_blockers[:6],
        "latest_scope_changes": [
            {
                "id": s.id,
                "project_id": s.project_id,
                "project_title": p_map.get(s.project_id, ""),
                "change_type": s.change_type,
                "new_scope": s.new_scope[:120],
                "approval_status": s.approval_status,
                "risk_impact": s.risk_impact,
                "created_at": s.created_at.isoformat(),
            }
            for s in scs[:5]
        ],
        "recent_activity": [
            {
                "id": a.id,
                "project_id": a.project_id,
                "action": a.action,
                "message": a.message,
                "created_at": a.created_at.isoformat(),
            }
            for a in acts
        ],
    }
