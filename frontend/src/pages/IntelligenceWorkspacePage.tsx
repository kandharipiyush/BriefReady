import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Edit3,
  FileText,
  GitCompareArrows,
  HelpCircle,
  History,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { EvidenceHighlighter } from "@/components/EvidenceHighlighter";
import { ReadinessPanel } from "@/components/ReadinessRing";
import { PriorityBadge, ReqStatusBadge, RiskBadge } from "@/components/StatusBadge";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Select,
  Skeleton,
  Textarea,
} from "@/components/ui/primitives";
import { api } from "@/lib/api";
import type { ReqStatus, Requirement } from "@/types";

export function IntelligenceWorkspacePage() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [activeReqId, setActiveReqId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [groupBy, setGroupBy] = useState<"status" | "category" | "none">("status");
  const [rightTab, setRightTab] = useState<"details" | "insights" | "questions" | "versions">("details");
  const [showAmbiguities, setShowAmbiguities] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editing, setEditing] = useState(false);

  const [editDraft, setEditDraft] = useState({
    title: "",
    description: "",
    status: "CONFIRMED" as ReqStatus,
    priority: "Medium",
    evidence_quote: "",
    is_critical_blocker: false,
    weight: 2.0,
  });

  const [newReq, setNewReq] = useState({
    title: "",
    description: "",
    category: "Functional",
    priority: "Medium",
    status: "CONFIRMED" as ReqStatus,
    weight: 2.0,
    evidence_quote: "",
    is_critical_blocker: false,
  });

  const { data: project, isLoading } = useQuery({
    queryKey: ["project", projectId],
    queryFn: () => api.getProject(projectId!),
    enabled: !!projectId,
  });

  useEffect(() => {
    setActiveReqId(null);
    setEditing(false);
    setSearch("");
    setStatusFilter("ALL");
  }, [projectId]);

  useEffect(() => {
    if (project?.requirements?.length && !activeReqId) {
      setActiveReqId(project.requirements[0].id);
    }
  }, [project, activeReqId]);

  const activeReq: Requirement | null = useMemo(
    () => project?.requirements.find((r) => r.id === activeReqId) || null,
    [project, activeReqId]
  );

  useEffect(() => {
    if (activeReq) {
      setEditDraft({
        title: activeReq.title,
        description: activeReq.description,
        status: activeReq.status,
        priority: activeReq.priority,
        evidence_quote: activeReq.evidence_quote,
        is_critical_blocker: activeReq.is_critical_blocker,
        weight: activeReq.weight,
      });
      setEditing(false);
    }
  }, [activeReq]);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["project", projectId] });
    qc.invalidateQueries({ queryKey: ["projects"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const updateReqMut = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      api.updateRequirement(id, payload),
    onSuccess: () => {
      invalidate();
      setEditing(false);
      toast.success("Requirement updated and readiness recalculated.");
    },
    onError: (e: any) => toast.error(e.message || "Update failed"),
  });

  const createReqMut = useMutation({
    mutationFn: (payload: Record<string, unknown>) => api.createRequirement(projectId!, payload),
    onSuccess: (created) => {
      invalidate();
      setShowAddModal(false);
      setActiveReqId(created.id);
      setNewReq({
        title: "",
        description: "",
        category: "Functional",
        priority: "Medium",
        status: "CONFIRMED",
        weight: 2.0,
        evidence_quote: "",
        is_critical_blocker: false,
      });
      toast.success(`Added ${created.req_code}.`);
    },
    onError: (e: any) => toast.error(e.message || "Could not create requirement"),
  });

  const deleteReqMut = useMutation({
    mutationFn: api.deleteRequirement,
    onSuccess: () => {
      invalidate();
      setActiveReqId(null);
      toast.success("Requirement removed.");
    },
  });

  const resolveAmbMut = useMutation({
    mutationFn: ({ id, def }: { id: string; def: string }) =>
      api.resolveAmbiguity(id, { resolved: true, resolved_definition: def }),
    onSuccess: () => {
      invalidate();
      toast.success("Ambiguity marked resolved.");
    },
  });

  const filteredReqs = useMemo(() => {
    if (!project) return [];
    return project.requirements.filter((r) => {
      const matchS = statusFilter === "ALL" || r.status === statusFilter;
      const q = search.toLowerCase();
      const matchQ =
        !q ||
        r.title.toLowerCase().includes(q) ||
        r.req_code.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.evidence_quote.toLowerCase().includes(q);
      return matchS && matchQ;
    });
  }, [project, search, statusFilter]);

  const grouped = useMemo(() => {
    const map: Record<string, Requirement[]> = {};
    if (groupBy === "none") {
      return [["All Requirements", filteredReqs]] as Array<[string, Requirement[]]>;
    }
    const statusOrder = ["CONFIRMED", "UNCLEAR", "MISSING", "AI_SUGGESTION"];
    for (const r of filteredReqs) {
      const key = groupBy === "status" ? r.status : r.category;
      if (!map[key]) map[key] = [];
      map[key].push(r);
    }
    const entries = Object.entries(map);
    if (groupBy === "status") {
      entries.sort((a, b) => statusOrder.indexOf(a[0]) - statusOrder.indexOf(b[0]));
    }
    return entries;
  }, [filteredReqs, groupBy]);

  if (isLoading || !project) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-32 w-full" />
        <div className="grid gap-4 lg:grid-cols-12">
          <Skeleton className="h-[520px] lg:col-span-4" />
          <Skeleton className="h-[520px] lg:col-span-4" />
          <Skeleton className="h-[520px] lg:col-span-4" />
        </div>
      </div>
    );
  }

  const relatedQuestions = activeReq
    ? project.questions.filter((q) => q.requirement_id === activeReq.id || q.req_code === activeReq.req_code)
    : [];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-primary">
              Requirement Intelligence
            </span>
            {project.is_demo && <Badge variant="blue">DEMO PROJECT</Badge>}
            <Badge variant="outline">v{project.current_version}</Badge>
            <Badge variant="purple">{project.ai_provider_used}</Badge>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground">{project.title}</h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {project.client_name || "Unnamed Client"} • {project.project_type} • Source: {project.source_channel}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => navigate(`/app/clarifications?project=${project.id}`)}>
            <HelpCircle className="h-4 w-4" /> Clarifications ({project.readiness.pending_questions_count})
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate(`/app/scope-changes?project=${project.id}`)}>
            <GitCompareArrows className="h-4 w-4" /> Scope Changes ({project.scope_changes.length})
          </Button>
          <Button size="sm" onClick={() => navigate(`/app/briefs?project=${project.id}`)}>
            <FileText className="h-4 w-4" /> Open Project Brief
          </Button>
        </div>
      </div>

      {/* Demo Walkthrough Strip for Hackathon Judges */}
      {project.is_demo && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/5 px-4 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-foreground">
            <Badge variant="blue">2-Min Demo</Badge>
            <span className="font-medium">
              1. Click any requirement to verify its source quote →
            </span>
            <Link to={`/app/clarifications?project=${project.id}`} className="font-semibold text-primary hover:underline">
              2. Answer &amp; Reconcile →
            </Link>
            <Link to={`/app/scope-changes?project=${project.id}`} className="font-semibold text-primary hover:underline">
              3. Scope Changes →
            </Link>
            <Link to={`/app/briefs?project=${project.id}`} className="font-semibold text-primary hover:underline">
              4. Export Brief
            </Link>
          </div>
          <span className="text-[11px] text-muted-foreground">Live editable records • Not a mock</span>
        </div>
      )}

      {/* Readiness Summary */}
      <ReadinessPanel readiness={project.readiness} />

      {/* SIGNATURE 3-COLUMN EVIDENCE INTELLIGENCE WORKSPACE */}
      <div className="grid gap-4 lg:grid-cols-12 items-start">
        {/* LEFT PANEL: Original Client Request */}
        <Card className="lg:col-span-4 lg:sticky lg:top-20">
          <CardHeader className="pb-3 border-b border-border">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-sm">Original Client Request</CardTitle>
              <label className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={showAmbiguities}
                  onChange={(e) => setShowAmbiguities(e.target.checked)}
                  className="rounded border-border"
                />
                Vague terms
              </label>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Verbatim source text. Click any requirement to spotlight its exact supporting quote.
            </p>
          </CardHeader>
          <CardContent className="p-4 space-y-4">
            <div className="rounded-xl border border-border bg-muted/30 p-4 max-h-[340px] overflow-y-auto">
              <EvidenceHighlighter
                sourceText={project.original_request}
                requirements={project.requirements}
                ambiguities={project.ambiguities}
                activeReqId={activeReqId}
                showAmbiguities={showAmbiguities}
                onSelectReq={(id) => {
                  setActiveReqId(id);
                  setRightTab("details");
                }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500/40 border border-emerald-600" /> Confirmed Quote
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-amber-500/40 border border-amber-600" /> Unclear / Vague
              </span>
              {activeReqId && (
                <button
                  onClick={() => setActiveReqId(null)}
                  className="ml-auto text-primary font-medium hover:underline"
                >
                  Show all highlights
                </button>
              )}
            </div>

            {project.ambiguities.length > 0 && (
              <div className="space-y-2 border-t border-border pt-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                  Detected Ambiguous Wording ({project.ambiguities.length})
                </div>
                <div className="space-y-2 max-h-44 overflow-y-auto">
                  {project.ambiguities.map((a) => (
                    <div key={a.id} className="rounded-lg border border-amber-500/25 bg-amber-500/5 p-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-foreground">"{a.term}"</span>
                        {a.resolved ? (
                          <Badge variant="green">Resolved</Badge>
                        ) : (
                          <Badge variant="amber">{a.severity}</Badge>
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground">{a.why_ambiguous}</p>
                      {!a.resolved && (
                        <button
                          onClick={() =>
                            resolveAmbMut.mutate({
                              id: a.id,
                              def: a.possible_interpretations?.[0] || "Clarified by user",
                            })
                          }
                          className="mt-1.5 text-[11px] font-medium text-primary hover:underline"
                        >
                          Mark clarified
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* CENTER PANEL: Extracted Requirements List */}
        <Card className="lg:col-span-4">
          <CardHeader className="pb-3 border-b border-border space-y-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-sm">
                Requirements ({filteredReqs.length}/{project.requirements.length})
              </CardTitle>
              <Button size="sm" variant="outline" onClick={() => setShowAddModal(true)}>
                <Plus className="h-3.5 w-3.5" /> Add
              </Button>
            </div>

            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, ID, or quote…"
                className="h-8 pl-8 text-xs"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { key: "ALL", label: "All" },
                { key: "CONFIRMED", label: "Confirmed" },
                { key: "UNCLEAR", label: "Unclear" },
                { key: "MISSING", label: "Missing" },
                { key: "AI_SUGGESTION", label: "AI" },
              ].map((t) => (
                <button
                  key={t.key}
                  onClick={() => setStatusFilter(t.key)}
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                    statusFilter === t.key
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {t.label}
                </button>
              ))}
              <select
                value={groupBy}
                onChange={(e) => setGroupBy(e.target.value as any)}
                className="ml-auto rounded-md border border-border bg-background px-2 py-0.5 text-[11px] text-muted-foreground"
              >
                <option value="status">Group: Status</option>
                <option value="category">Group: Category</option>
                <option value="none">Flat list</option>
              </select>
            </div>
          </CardHeader>

          <CardContent className="p-3 space-y-4 max-h-[680px] overflow-y-auto">
            {grouped.length === 0 && (
              <p className="py-8 text-center text-xs text-muted-foreground">No matching requirements.</p>
            )}
            {grouped.map(([group, items]) => (
              <div key={group} className="space-y-1.5">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {group.replace("_", " ")} ({items.length})
                  </span>
                </div>
                {items.map((r) => {
                  const selected = r.id === activeReqId;
                  return (
                    <button
                      key={r.id}
                      onClick={() => {
                        setActiveReqId(r.id);
                        setRightTab("details");
                      }}
                      className={`w-full rounded-xl border p-3 text-left transition-all ${
                        selected
                          ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                          : "border-border bg-background hover:bg-muted/50"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono text-[10px] font-semibold text-muted-foreground">
                              {r.req_code}
                            </span>
                            {r.is_critical_blocker && r.status !== "CONFIRMED" && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-red-500/10 px-1.5 py-0.5 text-[9px] font-bold text-red-700 dark:text-red-400">
                                <AlertOctagon className="h-2.5 w-2.5" /> BLOCKER
                              </span>
                            )}
                            {r.human_approved && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/10 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700 dark:text-emerald-400">
                                APPROVED
                              </span>
                            )}
                          </div>
                          <div className="mt-1 text-xs font-semibold text-foreground">{r.title}</div>
                        </div>
                        <ReqStatusBadge status={r.status} compact />
                      </div>
                      <p className="mt-1.5 text-[11px] text-muted-foreground line-clamp-2">
                        {r.evidence_verified && r.evidence_quote
                          ? `"${r.evidence_quote}"`
                          : r.clarification_evidence
                          ? "Clarified via client answer"
                          : r.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            ))}
          </CardContent>
        </Card>

        {/* RIGHT PANEL: Detail Inspector, Insights, Contradictions & Version History */}
        <Card className="lg:col-span-4 lg:sticky lg:top-20">
          <div className="flex border-b border-border px-2 pt-2 gap-1">
            {[
              { id: "details", label: "Details", icon: ShieldCheck },
              { id: "insights", label: `Risks (${project.contradictions.length})`, icon: AlertTriangle },
              { id: "questions", label: `Q&A (${project.questions.length})`, icon: HelpCircle },
              { id: "versions", label: `v${project.current_version}`, icon: History },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => setRightTab(t.id as any)}
                  className={`flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-medium transition-colors ${
                    rightTab === t.id
                      ? "border-primary text-primary"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" /> {t.label}
                </button>
              );
            })}
          </div>

          <CardContent className="p-4 max-h-[680px] overflow-y-auto space-y-4">
            {rightTab === "details" && (
              <>
                {!activeReq ? (
                  <p className="py-10 text-center text-xs text-muted-foreground">
                    Select any requirement in the middle column to inspect evidence, dependencies, and criteria.
                  </p>
                ) : editing ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-primary">Editing {activeReq.req_code}</span>
                      <button onClick={() => setEditing(false)} className="text-xs text-muted-foreground hover:text-foreground">
                        Cancel
                      </button>
                    </div>
                    <div className="space-y-1">
                      <Label>Title</Label>
                      <Input value={editDraft.title} onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label>Description</Label>
                      <Textarea
                        rows={3}
                        value={editDraft.description}
                        onChange={(e) => setEditDraft({ ...editDraft, description: e.target.value })}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label>Status</Label>
                        <Select
                          value={editDraft.status}
                          onChange={(e) => setEditDraft({ ...editDraft, status: e.target.value as ReqStatus })}
                        >
                          <option value="CONFIRMED">CONFIRMED</option>
                          <option value="UNCLEAR">UNCLEAR</option>
                          <option value="MISSING">MISSING</option>
                          <option value="AI_SUGGESTION">AI_SUGGESTION</option>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label>Priority</Label>
                        <Select
                          value={editDraft.priority}
                          onChange={(e) => setEditDraft({ ...editDraft, priority: e.target.value })}
                        >
                          <option>Critical</option>
                          <option>High</option>
                          <option>Medium</option>
                          <option>Low</option>
                        </Select>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label>Evidence Quote (verified against original text)</Label>
                      <Textarea
                        rows={2}
                        value={editDraft.evidence_quote}
                        onChange={(e) => setEditDraft({ ...editDraft, evidence_quote: e.target.value })}
                      />
                    </div>
                    <label className="flex items-center gap-2 text-xs text-foreground">
                      <input
                        type="checkbox"
                        checked={editDraft.is_critical_blocker}
                        onChange={(e) => setEditDraft({ ...editDraft, is_critical_blocker: e.target.checked })}
                      />
                      Mark as Critical Blocker (overrides "Ready" status)
                    </label>
                    <div className="flex gap-2 pt-2">
                      <Button
                        size="sm"
                        className="flex-1"
                        disabled={updateReqMut.isPending}
                        onClick={() => updateReqMut.mutate({ id: activeReq.id, payload: editDraft })}
                      >
                        Save Changes
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => {
                          if (confirm(`Delete ${activeReq.req_code}?`)) deleteReqMut.mutate(activeReq.id);
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-primary">{activeReq.req_code}</span>
                          <ReqStatusBadge status={activeReq.status} compact />
                        </div>
                        <button
                          onClick={() => setEditing(true)}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          <Edit3 className="h-3 w-3" /> Edit
                        </button>
                      </div>
                      <h3 className="mt-2 text-base font-bold text-foreground">{activeReq.title}</h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{activeReq.description}</p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <PriorityBadge priority={activeReq.priority} />
                      <RiskBadge level={activeReq.risk_level} />
                      <Badge variant="outline">{activeReq.category}</Badge>
                      <Badge variant="outline">Weight: {activeReq.weight}</Badge>
                      <Badge variant="outline">Confidence: {Math.round(activeReq.confidence * 100)}%</Badge>
                    </div>

                    {/* Evidence Box */}
                    <div
                      className={`rounded-xl border p-3 ${
                        activeReq.evidence_verified
                          ? "border-emerald-500/30 bg-emerald-500/5"
                          : activeReq.status === "MISSING"
                          ? "border-red-500/25 bg-red-500/5"
                          : "border-amber-500/30 bg-amber-500/5"
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-semibold">
                        <span className="text-foreground">Source Evidence Verification</span>
                        <Badge variant={activeReq.evidence_verified ? "green" : "amber"}>
                          {activeReq.evidence_verified ? "Verbatim Match" : activeReq.status === "MISSING" ? "Missing" : "Unverified"}
                        </Badge>
                      </div>
                      {activeReq.evidence_quote ? (
                        <blockquote className="mt-2 border-l-2 border-primary/50 pl-2.5 text-xs italic text-foreground">
                          "{activeReq.evidence_quote}"
                        </blockquote>
                      ) : (
                        <p className="mt-1.5 text-[11px] text-muted-foreground">
                          No quote exists in the original client request.
                        </p>
                      )}
                      {activeReq.evidence_note && (
                        <p className="mt-1.5 text-[10px] text-muted-foreground">{activeReq.evidence_note}</p>
                      )}
                    </div>

                    {activeReq.clarification_evidence && (
                      <div className="rounded-xl border border-blue-500/25 bg-blue-500/5 p-3">
                        <div className="text-[11px] font-semibold text-blue-700 dark:text-blue-400">
                          Clarification Evidence (Added Later)
                        </div>
                        <p className="mt-1 whitespace-pre-wrap text-xs text-foreground">
                          {activeReq.clarification_evidence}
                        </p>
                      </div>
                    )}

                    {activeReq.uncertainty_reason && (
                      <div className="rounded-lg bg-muted/60 p-3 text-xs">
                        <span className="font-semibold text-foreground">Uncertainty / Gap Reason: </span>
                        <span className="text-muted-foreground">{activeReq.uncertainty_reason}</span>
                      </div>
                    )}

                    {activeReq.dependencies?.length > 0 && (
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                          Dependencies
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {activeReq.dependencies.map((d) => (
                            <Badge key={d} variant="secondary">{d}</Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {activeReq.risks?.length > 0 && (
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-red-700 dark:text-red-400 mb-1.5">
                          Risks
                        </div>
                        <ul className="space-y-1 text-xs text-muted-foreground list-disc pl-4">
                          {activeReq.risks.map((rk, i) => (
                            <li key={i}>{rk}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {activeReq.acceptance_criteria?.length > 0 && (
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                          Acceptance Criteria
                        </div>
                        <ul className="space-y-1.5">
                          {activeReq.acceptance_criteria.map((ac, i) => (
                            <li key={i} className="flex items-start gap-2 text-xs text-foreground">
                              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                              <span>{ac}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {relatedQuestions.length > 0 && (
                      <div className="rounded-xl border border-border p-3 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-foreground">Related Client Question</span>
                          <Link
                            to={`/app/clarifications?project=${project.id}`}
                            className="text-[11px] font-medium text-primary hover:underline"
                          >
                            Answer →
                          </Link>
                        </div>
                        {relatedQuestions.map((q) => (
                          <p key={q.id} className="text-xs text-muted-foreground">{q.question_text}</p>
                        ))}
                      </div>
                    )}

                    {/* Quick Human Review Actions */}
                    <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                      <Button
                        size="sm"
                        variant={activeReq.human_approved ? "secondary" : "default"}
                        onClick={() =>
                          updateReqMut.mutate({
                            id: activeReq.id,
                            payload: {
                              human_approved: !activeReq.human_approved,
                              status: activeReq.status === "AI_SUGGESTION" ? "CONFIRMED" : activeReq.status,
                            },
                          })
                        }
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {activeReq.human_approved ? "Approved" : "Approve Requirement"}
                      </Button>
                      {activeReq.status === "AI_SUGGESTION" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            updateReqMut.mutate({
                              id: activeReq.id,
                              payload: { status: "CONFIRMED", human_approved: true },
                            })
                          }
                        >
                          <Sparkles className="h-3.5 w-3.5" /> Accept AI Suggestion
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}

            {rightTab === "insights" && (
              <div className="space-y-3">
                <div className="text-xs font-semibold text-foreground">Contradictions & Conflicts</div>
                {project.contradictions.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border p-4 text-xs text-muted-foreground text-center">
                    No textual contradictions detected in the original request.
                  </p>
                ) : (
                  project.contradictions.map((c) => (
                    <div key={c.id} className="rounded-xl border border-red-500/25 bg-red-500/5 p-3 space-y-1.5 text-xs">
                      <div className="font-semibold text-red-700 dark:text-red-400">{c.title}</div>
                      <p className="text-muted-foreground"><strong>A:</strong> {c.statement_a}</p>
                      <p className="text-muted-foreground"><strong>B:</strong> {c.statement_b}</p>
                      <p className="text-foreground">{c.explanation}</p>
                      <p className="text-[11px] font-medium text-primary">Clarify: {c.suggested_clarification}</p>
                    </div>
                  ))
                )}

                <div className="pt-2 text-xs font-semibold text-foreground">Critical Blockers</div>
                {project.readiness.critical_blockers.length === 0 ? (
                  <p className="rounded-lg bg-emerald-500/5 border border-emerald-500/20 p-3 text-xs text-emerald-700 dark:text-emerald-400">
                    No critical blockers remain.
                  </p>
                ) : (
                  project.readiness.critical_blockers.map((b) => (
                    <button
                      key={b.id}
                      onClick={() => {
                        setActiveReqId(b.id);
                        setRightTab("details");
                      }}
                      className="flex w-full items-center justify-between rounded-lg border border-red-500/20 bg-red-500/5 p-2.5 text-left text-xs hover:bg-red-500/10"
                    >
                      <span className="font-medium text-foreground">{b.req_code}: {b.title}</span>
                      <Badge variant="red">{b.status}</Badge>
                    </button>
                  ))
                )}
              </div>
            )}

            {rightTab === "questions" && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground">Prioritized Questions</span>
                  <Button size="sm" variant="outline" onClick={() => navigate(`/app/clarifications?project=${project.id}`)}>
                    Open Center <ArrowRight className="h-3 w-3" />
                  </Button>
                </div>
                {project.questions.map((q) => (
                  <div key={q.id} className="rounded-xl border border-border p-3 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <PriorityBadge priority={q.priority} />
                      <Badge variant={q.status === "APPROVED" ? "green" : q.status === "ANSWERED" ? "blue" : "outline"}>
                        {q.status}
                      </Badge>
                    </div>
                    <p className="font-medium text-foreground">{q.question_text}</p>
                    {q.answer_text && (
                      <p className="rounded bg-emerald-500/10 px-2 py-1 text-[11px] text-emerald-800 dark:text-emerald-300">
                        Answer: {q.answer_text}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            {rightTab === "versions" && (
              <div className="space-y-3">
                <div className="text-xs font-semibold text-foreground">Version & Reconciliation History</div>
                {project.versions.map((v) => (
                  <div key={v.id} className="rounded-xl border border-border p-3 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-foreground">{v.label}</span>
                      <Badge variant={v.has_critical_blocker ? "red" : v.readiness_score >= 80 ? "green" : "amber"}>
                        {Math.round(v.readiness_score)}%
                      </Badge>
                    </div>
                    <p className="text-[11px] text-muted-foreground">{v.summary}</p>
                    {v.diff_entries?.length > 0 && (
                      <div className="mt-2 space-y-1 border-t border-border pt-2">
                        {v.diff_entries.map((d, i) => (
                          <div key={i} className="text-[11px]">
                            <span className="font-mono font-semibold">{d.req_code}</span>{" "}
                            <span className="text-amber-600">{d.before_status}</span> →{" "}
                            <span className="text-emerald-600 font-semibold">{d.after_status}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Add Manual Requirement Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => setShowAddModal(false)} />
          <div className="relative z-10 w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-2xl space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-foreground">Add Manual Requirement</h3>
              <button onClick={() => setShowAddModal(false)} className="p-1 rounded hover:bg-muted">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-1">
              <Label>Title *</Label>
              <Input value={newReq.title} onChange={(e) => setNewReq({ ...newReq, title: e.target.value })} placeholder="e.g., GST Invoice Generation" />
            </div>
            <div className="space-y-1">
              <Label>Description *</Label>
              <Textarea rows={3} value={newReq.description} onChange={(e) => setNewReq({ ...newReq, description: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Status</Label>
                <Select value={newReq.status} onChange={(e) => setNewReq({ ...newReq, status: e.target.value as ReqStatus })}>
                  <option value="CONFIRMED">CONFIRMED</option>
                  <option value="UNCLEAR">UNCLEAR</option>
                  <option value="MISSING">MISSING</option>
                  <option value="AI_SUGGESTION">AI_SUGGESTION</option>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Priority</Label>
                <Select value={newReq.priority} onChange={(e) => setNewReq({ ...newReq, priority: e.target.value })}>
                  <option>Critical</option>
                  <option>High</option>
                  <option>Medium</option>
                  <option>Low</option>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label>Evidence Quote (optional)</Label>
              <Input value={newReq.evidence_quote} onChange={(e) => setNewReq({ ...newReq, evidence_quote: e.target.value })} placeholder="Exact quote from original request" />
            </div>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={newReq.is_critical_blocker}
                onChange={(e) => setNewReq({ ...newReq, is_critical_blocker: e.target.checked })}
              />
              Mark as Critical Blocker
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setShowAddModal(false)}>Cancel</Button>
              <Button
                size="sm"
                disabled={!newReq.title.trim() || !newReq.description.trim() || createReqMut.isPending}
                onClick={() => createReqMut.mutate(newReq)}
              >
                Add Requirement
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
