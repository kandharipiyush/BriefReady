from datetime import datetime
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

ReqStatus = Literal["CONFIRMED", "UNCLEAR", "MISSING", "AI_SUGGESTION"]
PriorityLevel = Literal["Critical", "High", "Medium", "Low"]
RiskLevel = Literal["Low", "Medium", "High", "Critical"]
QuestionStatus = Literal["PENDING", "ANSWERED", "APPROVED", "SKIPPED"]
ScopeApprovalStatus = Literal["PENDING", "APPROVED", "REJECTED", "CLARIFICATION_REQUESTED", "SAVED"]


# ---- Auth ----
class UserRegister(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=255)
    password: str = Field(..., min_length=8, max_length=128)
    role: str = Field(default="Freelancer / Product Builder", max_length=80)
    company: str = Field(default="", max_length=120)

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        s = v.strip().lower()
        if "@" not in s or "." not in s.split("@", 1)[1]:
            raise ValueError("Enter a valid email address.")
        return s


class UserLogin(BaseModel):
    email: str
    password: str


class UserSettingsUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    role: Optional[str] = Field(default=None, max_length=80)
    company: Optional[str] = Field(default=None, max_length=120)
    ai_consent_default: Optional[bool] = None
    retain_raw_requests: Optional[bool] = None


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    email: str
    full_name: str
    role: str
    company: str
    is_demo: bool
    ai_consent_default: bool
    retain_raw_requests: bool
    created_at: datetime


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ---- Requirements ----
class RequirementBase(BaseModel):
    title: str = Field(..., min_length=2, max_length=255)
    description: str = Field(..., min_length=2)
    category: str = Field(default="Functional", max_length=80)
    priority: PriorityLevel = "Medium"
    weight: float = Field(default=2.0, ge=0.5, le=10.0)
    status: ReqStatus = "UNCLEAR"
    is_critical_blocker: bool = False
    evidence_quote: str = ""
    evidence_note: str = ""
    dependencies: List[str] = Field(default_factory=list)
    risks: List[str] = Field(default_factory=list)
    risk_level: RiskLevel = "Low"
    acceptance_criteria: List[str] = Field(default_factory=list)
    uncertainty_reason: str = ""


class RequirementCreate(RequirementBase):
    source_type: str = "manual"
    human_approved: bool = True


class RequirementUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=255)
    description: Optional[str] = None
    category: Optional[str] = None
    priority: Optional[PriorityLevel] = None
    weight: Optional[float] = Field(default=None, ge=0.5, le=10.0)
    status: Optional[ReqStatus] = None
    is_critical_blocker: Optional[bool] = None
    human_approved: Optional[bool] = None
    evidence_quote: Optional[str] = None
    evidence_note: Optional[str] = None
    dependencies: Optional[List[str]] = None
    risks: Optional[List[str]] = None
    risk_level: Optional[RiskLevel] = None
    acceptance_criteria: Optional[List[str]] = None
    uncertainty_reason: Optional[str] = None


class RequirementOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    project_id: str
    req_code: str
    title: str
    description: str
    category: str
    priority: str
    weight: float
    status: str
    source_type: str
    is_ai_suggested: bool
    is_critical_blocker: bool
    human_approved: bool
    evidence_quote: str
    evidence_verified: bool
    evidence_start: Optional[int]
    evidence_end: Optional[int]
    evidence_note: str
    clarification_evidence: str
    confidence: float
    uncertainty_reason: str
    dependencies: List[str]
    risks: List[str]
    risk_level: str
    acceptance_criteria: List[str]
    last_reconciled_reason: str
    created_at: datetime
    updated_at: datetime


# ---- Ambiguity & Contradictions ----
class AmbiguityOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    project_id: str
    term: str
    evidence_quote: str
    evidence_start: Optional[int]
    evidence_end: Optional[int]
    why_ambiguous: str
    possible_interpretations: List[str]
    severity: str
    resolved: bool
    resolved_definition: str
    created_at: datetime


class ContradictionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    project_id: str
    title: str
    statement_a: str
    statement_b: str
    source_a: str
    source_b: str
    explanation: str
    potential_impact: str
    suggested_clarification: str
    severity: str
    resolved: bool
    resolution_note: str
    created_at: datetime


# ---- Clarification Questions ----
class ClarificationAnswerUpdate(BaseModel):
    answer_text: Optional[str] = None
    status: Optional[QuestionStatus] = None
    answer_approved: Optional[bool] = None


class ClarificationQuestionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    project_id: str
    requirement_id: Optional[str]
    req_code: str
    category: str
    question_text: str
    client_friendly_text: str
    why_it_matters: str
    priority: str
    risk_if_unanswered: str
    options: List[str]
    answer_text: str
    answer_approved: bool
    status: str
    applied_in_version: Optional[int]
    created_at: datetime
    updated_at: datetime


# ---- Scope Changes ----
class ScopeChangeAnalyzeRequest(BaseModel):
    message: str = Field(..., min_length=10, max_length=15000)


class ScopeChangeUpdate(BaseModel):
    approval_status: ScopeApprovalStatus
    reviewer_note: Optional[str] = None


class ScopeChangeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    project_id: str
    batch_id: str
    submitted_message: str
    previous_scope: str
    new_scope: str
    change_type: str
    evidence_quote: str
    potential_impact: str
    timeline_impact: str
    complexity_impact: str
    cost_impact: str
    dependency_impact: str
    risk_impact: str
    approval_status: str
    reviewer_note: str
    created_at: datetime
    updated_at: datetime


# ---- Versions & Readiness ----
class ReadinessBreakdown(BaseModel):
    score: float
    raw_weighted_score: float
    total_weight: float
    band: str
    display_status: str
    has_critical_blocker: bool
    critical_blockers: List[Dict[str, Any]]
    confirmed_count: int
    unclear_count: int
    missing_count: int
    ai_suggestion_count: int
    pending_questions_count: int
    explanation: str
    formula_note: str = "Confirmed = 1, Unclear = 0.5, Missing = 0. Weighted average × 100. Proposed product indicator, not client sign-off."
    threshold_note: str = "Proposed bands: 0–49 Major Clarification, 50–79 Clarification Needed, 80–99 Review Open Items, 100 No Tracked Gaps."


class ProjectVersionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    project_id: str
    version_number: int
    label: str
    summary: str
    readiness_score: float
    readiness_band: str
    has_critical_blocker: bool
    confirmed_count: int
    unclear_count: int
    missing_count: int
    diff_entries: List[Dict[str, Any]]
    created_at: datetime


# ---- Project Brief ----
class BriefSection(BaseModel):
    key: str
    heading: str
    content: str
    status: str = "auto"  # auto, tbc, edited


class ChecklistItem(BaseModel):
    id: str
    text: str
    category: str
    done: bool = False
    req_code: str = ""
    status: str = "CONFIRMED"


class BriefUpdate(BaseModel):
    title: Optional[str] = None
    sections: Optional[List[BriefSection]] = None
    checklist: Optional[List[ChecklistItem]] = None


class ProjectBriefOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    project_id: str
    title: str
    sections: List[Dict[str, Any]]
    checklist: List[Dict[str, Any]]
    version_number: int
    last_generated_at: datetime
    updated_at: datetime


# ---- Projects & Analysis ----
class ProjectCreateAnalyze(BaseModel):
    title: str = Field(..., min_length=3, max_length=255)
    client_name: str = Field(default="", max_length=160)
    project_type: str = Field(default="Web Application", max_length=100)
    source_channel: str = Field(default="Email / Chat Message", max_length=80)
    original_request: str = Field(..., min_length=20, max_length=30000)
    ai_consent_given: bool = False


class ProjectUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=3, max_length=255)
    client_name: Optional[str] = None
    project_type: Optional[str] = None
    status: Optional[str] = None


class ProjectSummaryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    title: str
    client_name: str
    project_type: str
    source_channel: str
    summary: str
    ai_provider_used: str
    is_demo: bool
    current_version: int
    readiness_score: float
    readiness_band: str
    has_critical_blocker: bool
    status: str
    confirmed_count: int = 0
    unclear_count: int = 0
    missing_count: int = 0
    ai_suggestion_count: int = 0
    pending_questions_count: int = 0
    critical_gaps_count: int = 0
    scope_changes_count: int = 0
    created_at: datetime
    updated_at: datetime


class ProjectDetailOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    title: str
    client_name: str
    project_type: str
    original_request: str
    request_redacted: bool
    source_channel: str
    summary: str
    objective: str
    target_users: List[str]
    business_goals: List[str]
    deliverables_overview: List[str]
    constraints: List[str]
    exclusions: List[str]
    ai_provider_used: str
    ai_consent_given: bool
    is_demo: bool
    current_version: int
    readiness_score: float
    readiness_band: str
    has_critical_blocker: bool
    status: str
    created_at: datetime
    updated_at: datetime
    readiness: ReadinessBreakdown
    requirements: List[RequirementOut]
    ambiguities: List[AmbiguityOut]
    contradictions: List[ContradictionOut]
    questions: List[ClarificationQuestionOut]
    scope_changes: List[ScopeChangeOut]
    versions: List[ProjectVersionOut]
    brief: Optional[ProjectBriefOut] = None


class ActivityOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    project_id: Optional[str]
    action: str
    message: str
    metadata_json: Dict[str, Any]
    created_at: datetime
