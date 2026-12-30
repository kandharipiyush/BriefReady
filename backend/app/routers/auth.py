from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.deps import get_current_user
from app.models import Project, User
from app.security import create_access_token, hash_password, verify_password
from app.schemas import AuthResponse, UserLogin, UserOut, UserRegister, UserSettingsUpdate
from app.services.demo_seed import reset_demo_data, seed_demo_data

router = APIRouter(prefix="/api/auth", tags=["Authentication"])
settings = get_settings()


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegister, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(status_code=400, detail="An account with this email already exists.")
    user = User(
        email=payload.email.lower(),
        full_name=payload.full_name.strip(),
        role=payload.role.strip() or "Freelancer / Product Builder",
        company=payload.company.strip(),
        password_hash=hash_password(payload.password),
        is_demo=False,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    token = create_access_token(user.id, user.email)
    return AuthResponse(access_token=token, user=UserOut.model_validate(user))


@router.post("/login", response_model=AuthResponse)
def login(payload: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    token = create_access_token(user.id, user.email)
    return AuthResponse(access_token=token, user=UserOut.model_validate(user))


@router.post("/demo", response_model=AuthResponse)
def demo_login(db: Session = Depends(get_db)):
    """One-click hackathon demo login with preloaded sample project."""
    user = seed_demo_data(db)
    token = create_access_token(user.id, user.email)
    return AuthResponse(access_token=token, user=UserOut.model_validate(user))


@router.post("/demo/reset")
def reset_demo_workspace(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Reset the demo workspace back to its pristine baseline state."""
    if not user.is_demo:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Demo reset is only available inside the Demo Workspace.",
        )
    reset_demo_data(db)
    return {"status": "reset", "message": "Demo workspace restored to baseline v1."}


@router.get("/me", response_model=UserOut)
def get_me(user: User = Depends(get_current_user)):
    return UserOut.model_validate(user)


@router.patch("/me", response_model=UserOut)
def update_settings(
    payload: UserSettingsUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.full_name is not None:
        user.full_name = payload.full_name.strip()
    if payload.role is not None:
        user.role = payload.role.strip()
    if payload.company is not None:
        user.company = payload.company.strip()
    if payload.ai_consent_default is not None:
        user.ai_consent_default = payload.ai_consent_default
    if payload.retain_raw_requests is not None:
        user.retain_raw_requests = payload.retain_raw_requests
    db.commit()
    db.refresh(user)
    return UserOut.model_validate(user)


@router.get("/status")
def system_status():
    return {
        "ai_configured": settings.ai_enabled,
        "ai_model": settings.GEMINI_MODEL if settings.ai_enabled else "local-rule-engine",
        "environment": settings.ENVIRONMENT,
        "max_request_chars": settings.MAX_REQUEST_CHARS,
    }


@router.get("/export-data")
def export_all_user_data(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    projects = db.query(Project).filter(Project.owner_id == user.id).all()
    return {
        "user": UserOut.model_validate(user).model_dump(mode="json"),
        "projects_count": len(projects),
        "projects": [
            {
                "id": p.id,
                "title": p.title,
                "client_name": p.client_name,
                "original_request": p.original_request,
                "readiness_score": p.readiness_score,
                "current_version": p.current_version,
                "requirements": [
                    {
                        "req_code": r.req_code,
                        "title": r.title,
                        "status": r.status,
                        "priority": r.priority,
                        "evidence_quote": r.evidence_quote,
                        "evidence_verified": r.evidence_verified,
                    }
                    for r in p.requirements
                ],
                "questions": [
                    {
                        "question_text": q.question_text,
                        "answer_text": q.answer_text,
                        "status": q.status,
                    }
                    for q in p.questions
                ],
            }
            for p in projects
        ],
    }
