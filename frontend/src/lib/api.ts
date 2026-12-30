import type {
  AuthResponse,
  BriefSection,
  ChecklistItem,
  ClarificationQuestion,
  DashboardAnalytics,
  ProjectBrief,
  ProjectDetail,
  ProjectSummary,
  ReconcileResult,
  Requirement,
  ScopeChange,
  User,
} from "@/types";

const TOKEN_KEY = "briefready_token";
const API_BASE = ((import.meta as any).env?.VITE_API_URL || "").replace(/\/+$/, "");

function buildUrl(path: string): string {
  return API_BASE && path.startsWith("/") ? `${API_BASE}${path}` : path;
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  const res = await fetch(buildUrl(path), { ...options, headers });
  if (res.status === 204) {
    return undefined as unknown as T;
  }
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) {
        msg = typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail);
      }
    } catch {
      // ignore parse error
    }
    if (res.status === 401 && token && !path.startsWith("/api/auth/login") && !path.startsWith("/api/auth/register")) {
      setToken(null);
    }
    throw new ApiError(msg, res.status);
  }
  return res.json();
}

async function downloadFile(path: string): Promise<{ blob: Blob; filename: string }> {
  const token = getToken();
  const headers: Record<string, string> = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(buildUrl(path), { headers });
  if (!res.ok) {
    throw new ApiError(`Export failed (${res.status})`, res.status);
  }
  const disp = res.headers.get("content-disposition") || "";
  const match = disp.match(/filename="?([^"]+)"?/);
  return { blob: await res.blob(), filename: match?.[1] || "briefready-export" };
}

export const api = {
  // Auth & system
  status: () =>
    request<{ ai_configured: boolean; ai_model: string; environment: string; max_request_chars: number }>(
      "/api/auth/status"
    ),
  register: (payload: { full_name: string; email: string; password: string; role?: string; company?: string }) =>
    request<AuthResponse>("/api/auth/register", { method: "POST", body: JSON.stringify(payload) }),
  login: (payload: { email: string; password: string }) =>
    request<AuthResponse>("/api/auth/login", { method: "POST", body: JSON.stringify(payload) }),
  demoLogin: () => request<AuthResponse>("/api/auth/demo", { method: "POST" }),
  resetDemo: () => request<{ status: string; message: string }>("/api/auth/demo/reset", { method: "POST" }),
  me: () => request<User>("/api/auth/me"),
  updateSettings: (payload: Partial<Pick<User, "full_name" | "role" | "company" | "ai_consent_default" | "retain_raw_requests">>) =>
    request<User>("/api/auth/me", { method: "PATCH", body: JSON.stringify(payload) }),
  exportAllData: () => request<Record<string, unknown>>("/api/auth/export-data"),

  // Projects
  listProjects: () => request<ProjectSummary[]>("/api/projects"),
  getProject: (id: string) => request<ProjectDetail>(`/api/projects/${id}`),
  analyzeProject: (payload: {
    title: string;
    client_name: string;
    project_type: string;
    source_channel: string;
    original_request: string;
    ai_consent_given: boolean;
  }) => request<ProjectDetail>("/api/projects/analyze", { method: "POST", body: JSON.stringify(payload) }),
  loadDemo: () => request<ProjectDetail>("/api/projects/load-demo", { method: "POST" }),
  updateProject: (id: string, payload: Partial<{ title: string; client_name: string; project_type: string; status: string }>) =>
    request<ProjectSummary>(`/api/projects/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteProject: (id: string) => request<void>(`/api/projects/${id}`, { method: "DELETE" }),

  // Requirements
  listAllRequirements: (statusFilter = "", projectId = "") => {
    const params = new URLSearchParams();
    if (statusFilter) params.set("status_filter", statusFilter);
    if (projectId) params.set("project_id", projectId);
    const qs = params.toString();
    return request<Requirement[]>(`/api/requirements${qs ? `?${qs}` : ""}`);
  },
  createRequirement: (projectId: string, payload: Record<string, unknown>) =>
    request<Requirement>(`/api/projects/${projectId}/requirements`, { method: "POST", body: JSON.stringify(payload) }),
  updateRequirement: (reqId: string, payload: Record<string, unknown>) =>
    request<Requirement>(`/api/requirements/${reqId}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteRequirement: (reqId: string) => request<void>(`/api/requirements/${reqId}`, { method: "DELETE" }),
  resolveAmbiguity: (flagId: string, payload: { resolved: boolean; resolved_definition: string }) =>
    request(`/api/ambiguities/${flagId}/resolve`, { method: "PATCH", body: JSON.stringify(payload) }),
  resolveContradiction: (flagId: string, payload: { resolved: boolean; resolution_note: string }) =>
    request(`/api/contradictions/${flagId}/resolve`, { method: "PATCH", body: JSON.stringify(payload) }),

  // Clarifications & Reconciliation
  listAllClarifications: () => request<ClarificationQuestion[]>("/api/clarifications"),
  updateQuestion: (
    qId: string,
    payload: { answer_text?: string; status?: string; answer_approved?: boolean }
  ) => request<ClarificationQuestion>(`/api/questions/${qId}`, { method: "PATCH", body: JSON.stringify(payload) }),
  generateMoreQuestions: (projectId: string) =>
    request<ClarificationQuestion[]>(`/api/projects/${projectId}/questions/generate`, { method: "POST" }),
  reconcileProject: (projectId: string) =>
    request<ReconcileResult>(`/api/projects/${projectId}/reconcile`, { method: "POST" }),
  exportQuestionnaire: (projectId: string, clientFriendly = true) =>
    downloadFile(`/api/projects/${projectId}/questions/export?client_friendly=${clientFriendly}`),

  // Scope changes
  listAllScopeChanges: () => request<ScopeChange[]>("/api/scope-changes"),
  analyzeScopeChange: (projectId: string, message: string) =>
    request<ScopeChange[]>(`/api/projects/${projectId}/scope-changes/analyze`, {
      method: "POST",
      body: JSON.stringify({ message }),
    }),
  updateScopeChange: (changeId: string, payload: { approval_status: string; reviewer_note?: string }) =>
    request<ScopeChange>(`/api/scope-changes/${changeId}`, { method: "PATCH", body: JSON.stringify(payload) }),

  // Briefs
  getBrief: (projectId: string) => request<ProjectBrief>(`/api/projects/${projectId}/brief`),
  regenerateBrief: (projectId: string) =>
    request<ProjectBrief>(`/api/projects/${projectId}/brief/regenerate`, { method: "POST" }),
  updateBrief: (
    projectId: string,
    payload: { title?: string; sections?: BriefSection[]; checklist?: ChecklistItem[] }
  ) => request<ProjectBrief>(`/api/projects/${projectId}/brief`, { method: "PUT", body: JSON.stringify(payload) }),
  exportBrief: (projectId: string, fmt: "md" | "pdf" | "docx" | "json") =>
    downloadFile(`/api/projects/${projectId}/brief/export/${fmt}`),

  // Analytics
  dashboard: () => request<DashboardAnalytics>("/api/analytics/dashboard"),
};
