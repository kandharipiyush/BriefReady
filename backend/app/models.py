import uuid
from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from app.database import Base


def new_id() -> str:
    return str(uuid.uuid4())


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=new_id)
    email = Column(String(255), unique=True, nullable=False, index=True)
    full_name = Column(String(160), nullable=False)
    role = Column(String(80), default="Freelancer / Product Builder")
    company = Column(String(160), default="")
    password_hash = Column(String(255), nullable=False)
    is_demo = Column(Boolean, default=False)
    ai_consent_default = Column(Boolean, default=True)
    retain_raw_requests = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    projects = relationship("Project", back_populates="owner", cascade="all, delete-orphan")


class Project(Base):
    __tablename__ = "projects"

    id = Column(String(36), primary_key=True, default=new_id)
    owner_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    client_name = Column(String(160), default="")
    project_type = Column(String(100), default="Web Application")
    original_request = Column(Text, nullable=False)
    request_redacted = Column(Boolean, default=False)
    source_channel = Column(String(80), default="Email / Chat Message")
    summary = Column(Text, default="")
    objective = Column(Text, default="")
    target_users = Column(JSON, default=list)
    business_goals = Column(JSON, default=list)
    deliverables_overview = Column(JSON, default=list)
    constraints = Column(JSON, default=list)
    exclusions = Column(JSON, default=list)
    ai_provider_used = Column(String(80), default="deterministic-fallback")
    ai_consent_given = Column(Boolean, default=False)
    is_demo = Column(Boolean, default=False)
    current_version = Column(Integer, default=1)
    readiness_score = Column(Float, default=0.0)
    readiness_band = Column(String(80), default="Major Clarification")
    has_critical_blocker = Column(Boolean, default=False)
    status = Column(String(60), default="Needs Clarification")
    created_at = Column(DateTime(timezone=True), default=utcnow)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    owner = relationship("User", back_populates="projects")
    requirements = relationship("Requirement", back_populates="project", cascade="all, delete-orphan")
    questions = relationship("ClarificationQuestion", back_populates="project", cascade="all, delete-orphan")
    ambiguities = relationship("AmbiguityFlag", back_populates="project", cascade="all, delete-orphan")
    contradictions = relationship("ContradictionFlag", back_populates="project", cascade="all, delete-orphan")
    scope_changes = relationship("ScopeChange", back_populates="project", cascade="all, delete-orphan")
    versions = relationship("ProjectVersion", back_populates="project", cascade="all, delete-orphan")
    brief = relationship("ProjectBrief", back_populates="project", uselist=False, cascade="all, delete-orphan")
    activities = relationship("ActivityLog", back_populates="project", cascade="all, delete-orphan")


class Requirement(Base):
    __tablename__ = "requirements"

    id = Column(String(36), primary_key=True, default=new_id)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    req_code = Column(String(30), nullable=False)  # e.g., REQ-001
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    category = Column(String(80), default="Functional")
    priority = Column(String(30), default="Medium")  # Critical, High, Medium, Low
    weight = Column(Float, default=2.0)  # Used in readiness calculation
    status = Column(String(30), default="UNCLEAR")  # CONFIRMED, UNCLEAR, MISSING, AI_SUGGESTION
    source_type = Column(String(40), default="explicit")  # explicit, inferred, missing_gap, clarification, ai_suggestion, manual
    is_ai_suggested = Column(Boolean, default=False)
    is_critical_blocker = Column(Boolean, default=False)
    human_approved = Column(Boolean, default=False)
    evidence_quote = Column(Text, default="")
    evidence_verified = Column(Boolean, default=False)
    evidence_start = Column(Integer, nullable=True)
    evidence_end = Column(Integer, nullable=True)
    evidence_note = Column(Text, default="")
    clarification_evidence = Column(Text, default="")
    confidence = Column(Float, default=0.7)
    uncertainty_reason = Column(Text, default="")
    dependencies = Column(JSON, default=list)
    risks = Column(JSON, default=list)
    risk_level = Column(String(30), default="Low")  # Low, Medium, High, Critical
    acceptance_criteria = Column(JSON, default=list)
    last_reconciled_reason = Column(Text, default="")
    created_at = Column(DateTime(timezone=True), default=utcnow)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    project = relationship("Project", back_populates="requirements")


class AmbiguityFlag(Base):
    __tablename__ = "ambiguity_flags"

    id = Column(String(36), primary_key=True, default=new_id)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    term = Column(String(120), nullable=False)
    evidence_quote = Column(Text, default="")
    evidence_start = Column(Integer, nullable=True)
    evidence_end = Column(Integer, nullable=True)
    why_ambiguous = Column(Text, nullable=False)
    possible_interpretations = Column(JSON, default=list)
    severity = Column(String(30), default="Medium")
    resolved = Column(Boolean, default=False)
    resolved_definition = Column(Text, default="")
    created_at = Column(DateTime(timezone=True), default=utcnow)

    project = relationship("Project", back_populates="ambiguities")


class ContradictionFlag(Base):
    __tablename__ = "contradiction_flags"

    id = Column(String(36), primary_key=True, default=new_id)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    statement_a = Column(Text, nullable=False)
    statement_b = Column(Text, nullable=False)
    source_a = Column(Text, default="")
    source_b = Column(Text, default="")
    explanation = Column(Text, nullable=False)
    potential_impact = Column(Text, default="")
    suggested_clarification = Column(Text, default="")
    severity = Column(String(30), default="High")
    resolved = Column(Boolean, default=False)
    resolution_note = Column(Text, default="")
    created_at = Column(DateTime(timezone=True), default=utcnow)

    project = relationship("Project", back_populates="contradictions")


class ClarificationQuestion(Base):
    __tablename__ = "clarification_questions"

    id = Column(String(36), primary_key=True, default=new_id)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    requirement_id = Column(String(36), ForeignKey("requirements.id", ondelete="SET NULL"), nullable=True)
    req_code = Column(String(30), default="")
    category = Column(String(80), default="Critical Decisions")
    question_text = Column(Text, nullable=False)
    client_friendly_text = Column(Text, nullable=False)
    why_it_matters = Column(Text, nullable=False)
    priority = Column(String(30), default="High")  # Critical, High, Medium, Low
    risk_if_unanswered = Column(Text, default="")
    options = Column(JSON, default=list)
    answer_text = Column(Text, default="")
    answer_approved = Column(Boolean, default=False)
    status = Column(String(30), default="PENDING")  # PENDING, ANSWERED, APPROVED, SKIPPED
    applied_in_version = Column(Integer, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    project = relationship("Project", back_populates="questions")


class ScopeChange(Base):
    __tablename__ = "scope_changes"

    id = Column(String(36), primary_key=True, default=new_id)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    batch_id = Column(String(36), default=new_id, index=True)
    submitted_message = Column(Text, nullable=False)
    previous_scope = Column(Text, default="")
    new_scope = Column(Text, nullable=False)
    change_type = Column(String(50), default="New Feature")  # New Feature, Removed Feature, Changed Requirement, Changed Deadline, New Integration, Changed Business Logic, Potential Contradiction
    evidence_quote = Column(Text, default="")
    potential_impact = Column(Text, default="")
    timeline_impact = Column(String(120), default="Suggestion: To be assessed")
    complexity_impact = Column(String(120), default="Suggestion: Medium")
    cost_impact = Column(String(120), default="Suggestion: Potential increase (confirm effort)")
    dependency_impact = Column(String(160), default="Review related modules")
    risk_impact = Column(String(120), default="Medium")
    approval_status = Column(String(40), default="PENDING")  # PENDING, APPROVED, REJECTED, CLARIFICATION_REQUESTED, SAVED
    reviewer_note = Column(Text, default="")
    created_at = Column(DateTime(timezone=True), default=utcnow)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    project = relationship("Project", back_populates="scope_changes")


class ProjectVersion(Base):
    __tablename__ = "project_versions"

    id = Column(String(36), primary_key=True, default=new_id)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    version_number = Column(Integer, nullable=False)
    label = Column(String(160), nullable=False)
    summary = Column(Text, default="")
    readiness_score = Column(Float, default=0.0)
    readiness_band = Column(String(80), default="")
    has_critical_blocker = Column(Boolean, default=False)
    confirmed_count = Column(Integer, default=0)
    unclear_count = Column(Integer, default=0)
    missing_count = Column(Integer, default=0)
    diff_entries = Column(JSON, default=list)  # Before/after changes
    snapshot = Column(JSON, default=dict)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    project = relationship("Project", back_populates="versions")


class ProjectBrief(Base):
    __tablename__ = "project_briefs"

    id = Column(String(36), primary_key=True, default=new_id)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    title = Column(String(255), nullable=False)
    sections = Column(JSON, default=list)  # [{key, heading, content, status, locked}]
    checklist = Column(JSON, default=list)  # [{id, text, category, done, req_code, status}]
    version_number = Column(Integer, default=1)
    last_generated_at = Column(DateTime(timezone=True), default=utcnow)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    project = relationship("Project", back_populates="brief")


class ActivityLog(Base):
    __tablename__ = "activity_logs"

    id = Column(String(36), primary_key=True, default=new_id)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=True, index=True)
    owner_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    action = Column(String(100), nullable=False)
    message = Column(Text, nullable=False)
    metadata_json = Column(JSON, default=dict)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    project = relationship("Project", back_populates="activities")
