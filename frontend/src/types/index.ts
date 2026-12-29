export type ReqStatus = "CONFIRMED" | "UNCLEAR" | "MISSING" | "AI_SUGGESTION";
export type PriorityLevel = "Critical" | "High" | "Medium" | "Low";
export type RiskLevel = "Low" | "Medium" | "High" | "Critical";
export type QuestionStatus = "PENDING" | "ANSWERED" | "APPROVED" | "SKIPPED";
export type ScopeApprovalStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "CLARIFICATION_REQUESTED"
  | "SAVED";

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: string;
  company: string;
  is_demo: boolean;
  ai_consent_default: boolean;
  retain_raw_requests: boolean;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface Requirement {
  id: string;
  project_id: string;
  req_code: string;
  title: string;
  description: string;
  category: string;
  priority: PriorityLevel;
  weight: number;
  status: ReqStatus;
  source_type: string;
  is_ai_suggested: boolean;
  is_critical_blocker: boolean;
  human_approved: boolean;
  evidence_quote: string;
  evidence_verified: boolean;
  evidence_start: number | null;
  evidence_end: number | null;
  evidence_note: string;
  clarification_evidence: string;
  confidence: number;
  uncertainty_reason: string;
  dependencies: string[];
  risks: string[];
  risk_level: RiskLevel;
  acceptance_criteria: string[];
  last_reconciled_reason: string;
  created_at: string;
  updated_at: string;
}

export interface AmbiguityFlag {
  id: string;
  project_id: string;
  term: string;
  evidence_quote: string;
  evidence_start: number | null;
  evidence_end: number | null;
  why_ambiguous: string;
  possible_interpretations: string[];
  severity: string;
  resolved: boolean;
  resolved_definition: string;
  created_at: string;
}

export interface ContradictionFlag {
  id: string;
  project_id: string;
  title: string;
  statement_a: string;
  statement_b: string;
  source_a: string;
  source_b: string;
  explanation: string;
  potential_impact: string;
  suggested_clarification: string;
  severity: string;
  resolved: boolean;
  resolution_note: string;
  created_at: string;
}

export interface ClarificationQuestion {
  id: string;
  project_id: string;
  requirement_id: string | null;
  req_code: string;
  category: string;
  question_text: string;
  client_friendly_text: string;
  why_it_matters: string;
  priority: PriorityLevel;
  risk_if_unanswered: string;
  options: string[];
  answer_text: string;
  answer_approved: boolean;
  status: QuestionStatus;
  applied_in_version: number | null;
  created_at: string;
  updated_at: string;
}

export interface ScopeChange {
  id: string;
  project_id: string;
  batch_id: string;
  submitted_message: string;
  previous_scope: string;
  new_scope: string;
  change_type: string;
  evidence_quote: string;
  potential_impact: string;
  timeline_impact: string;
  complexity_impact: string;
  cost_impact: string;
  dependency_impact: string;
  risk_impact: string;
  approval_status: ScopeApprovalStatus;
  reviewer_note: string;
  created_at: string;
  updated_at: string;
}

export interface ReadinessBreakdown {
  score: number;
  raw_weighted_score: number;
  total_weight: number;
  band: string;
  display_status: string;
  has_critical_blocker: boolean;
  critical_blockers: Array<{
    id: string;
    req_code: string;
    title: string;
    status: string;
    priority: string;
  }>;
  confirmed_count: number;
  unclear_count: number;
  missing_count: number;
  ai_suggestion_count: number;
  pending_questions_count: number;
  explanation: string;
  formula_note: string;
  threshold_note: string;
}

export interface DiffEntry {
  req_code: string;
  title: string;
  before_status: string;
  after_status: string;
  before_summary?: string;
  after_summary?: string;
  resolved_by_question?: string;
  client_approved?: boolean;
  blocker_cleared?: boolean;
  change_note?: string;
}

export interface ProjectVersion {
  id: string;
  project_id: string;
  version_number: number;
  label: string;
  summary: string;
  readiness_score: number;
  readiness_band: string;
  has_critical_blocker: boolean;
  confirmed_count: number;
  unclear_count: number;
  missing_count: number;
  diff_entries: DiffEntry[];
  created_at: string;
}

export interface BriefSection {
  key: string;
  heading: string;
  content: string;
  status: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  category: string;
  done: boolean;
  req_code: string;
  status: string;
}

export interface ProjectBrief {
  id: string;
  project_id: string;
  title: string;
  sections: BriefSection[];
  checklist: ChecklistItem[];
  version_number: number;
  last_generated_at: string;
  updated_at: string;
}

export interface ProjectSummary {
  id: string;
  title: string;
  client_name: string;
  project_type: string;
  source_channel: string;
  summary: string;
  ai_provider_used: string;
  is_demo: boolean;
  current_version: number;
  readiness_score: number;
  readiness_band: string;
  has_critical_blocker: boolean;
  status: string;
  confirmed_count: number;
  unclear_count: number;
  missing_count: number;
  ai_suggestion_count: number;
  pending_questions_count: number;
  critical_gaps_count: number;
  scope_changes_count: number;
  created_at: string;
  updated_at: string;
}

export interface ProjectDetail {
  id: string;
  title: string;
  client_name: string;
  project_type: string;
  original_request: string;
  request_redacted: boolean;
  source_channel: string;
  summary: string;
  objective: string;
  target_users: string[];
  business_goals: string[];
  deliverables_overview: string[];
  constraints: string[];
  exclusions: string[];
  ai_provider_used: string;
  ai_consent_given: boolean;
  is_demo: boolean;
  current_version: number;
  readiness_score: number;
  readiness_band: string;
  has_critical_blocker: boolean;
  status: string;
  created_at: string;
  updated_at: string;
  readiness: ReadinessBreakdown;
  requirements: Requirement[];
  ambiguities: AmbiguityFlag[];
  contradictions: ContradictionFlag[];
  questions: ClarificationQuestion[];
  scope_changes: ScopeChange[];
  versions: ProjectVersion[];
  brief: ProjectBrief | null;
}

export interface ReconcileResult {
  new_version: number;
  processed_answers: number;
  updated_count: number;
  still_unclear_count: number;
  before_readiness: {
    score: number;
    band: string;
    has_critical_blocker: boolean;
    confirmed_count: number;
    unclear_count: number;
    missing_count: number;
  };
  after_readiness: ReadinessBreakdown;
  diff_entries: DiffEntry[];
}

export interface DashboardAnalytics {
  kpis: {
    total_projects: number;
    requirements_identified: number;
    critical_gaps: number;
    clarifications_pending: number;
    projects_ready_for_review: number;
  };
  status_distribution: Array<{ name: string; value: number; color: string }>;
  readiness_overview: Array<{
    project: string;
    full_title: string;
    score: number;
    blocked: boolean;
    version: number;
  }>;
  scope_change_trends: Array<{ type: string; count: number }>;
  scope_change_statuses?: Array<{ name: string; value: number }>;
  category_breakdown: Array<{ category: string; count: number }>;
  ambiguity_hotspots: Array<{ term: string; count: number }>;
  pending_decisions: Array<{
    id: string;
    project_id: string;
    project_title: string;
    question_text: string;
    priority: string;
    category: string;
  }>;
  critical_blockers: Array<{
    id: string;
    project_id: string;
    project_title: string;
    req_code: string;
    title: string;
    status: string;
    priority: string;
  }>;
  latest_scope_changes: Array<{
    id: string;
    project_id: string;
    project_title: string;
    change_type: string;
    new_scope: string;
    approval_status: string;
    risk_impact: string;
    created_at: string;
  }>;
  recent_activity: Array<{
    id: string;
    project_id: string | null;
    action: string;
    message: string;
    created_at: string;
  }>;
}
