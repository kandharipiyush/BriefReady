from sqlalchemy.orm import Session

from app.models import ActivityLog, Project
from app.services.readiness_engine import calculate_readiness


def refresh_project_readiness(db: Session, project: Project) -> dict:
    db.flush()
    readiness = calculate_readiness(project.requirements, project.questions)
    project.readiness_score = readiness["score"]
    project.readiness_band = readiness["band"]
    project.has_critical_blocker = readiness["has_critical_blocker"]
    if readiness["has_critical_blocker"]:
        project.status = "Blocked"
    elif readiness["score"] == 100:
        project.status = "No Tracked Gaps"
    elif readiness["score"] >= 80:
        project.status = "Review Open Items"
    else:
        project.status = "Needs Clarification"
    db.flush()
    return readiness


def log_activity(db: Session, owner_id: str, action: str, message: str, project_id: str = None, metadata: dict = None):
    db.add(
        ActivityLog(
            project_id=project_id,
            owner_id=owner_id,
            action=action,
            message=message,
            metadata_json=metadata or {},
        )
    )
