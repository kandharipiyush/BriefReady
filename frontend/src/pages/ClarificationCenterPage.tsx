import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  CheckCircle2,
  Download,
  GitCompareArrows,
  HelpCircle,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { PriorityBadge } from "@/components/StatusBadge";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Select,
  Skeleton,
  Switch,
  Textarea,
} from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { triggerDownload } from "@/lib/utils";
import type { ClarificationQuestion, ReconcileResult } from "@/types";

export function ClarificationCenterPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: projects = [], isLoading: loadingP } = useQuery({
    queryKey: ["projects"],
    queryFn: api.listProjects,
  });

  const selectedProjectId = searchParams.get("project") || projects[0]?.id || "";
  const [clientMode, setClientMode] = useState(true);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [reconcileResult, setReconcileResult] = useState<ReconcileResult | null>(null);

  const { data: project, isLoading: loadingProj } = useQuery({
    queryKey: ["project", selectedProjectId],
    queryFn: () => api.getProject(selectedProjectId),
    enabled: !!selectedProjectId,
  });

  useEffect(() => {
    if (!searchParams.get("project") && projects[0]?.id) {
      setSearchParams({ project: projects[0].id }, { replace: true });
    }
  }, [projects, searchParams, setSearchParams]);

  useEffect(() => {
    if (project?.questions) {
      const next: Record<string, string> = {};
      project.questions.forEach((q) => {
        next[q.id] = q.answer_text || "";
      });
      setDrafts(next);
    }
  }, [project]);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["project", selectedProjectId] });
    qc.invalidateQueries({ queryKey: ["projects"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const updateQMut = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: { answer_text?: string; status?: string; answer_approved?: boolean } }) =>
      api.updateQuestion(id, payload),
    onSuccess: () => {
      invalidate();
      toast.success("Answer saved.");
    },
    onError: (e: any) => toast.error(e.message || "Could not save answer"),
  });

  const genMoreMut = useMutation({
    mutationFn: () => api.generateMoreQuestions(selectedProjectId),
    onSuccess: (created) => {
      invalidate();
      toast.success(`Generated ${created.length} clarification question(s).`);
    },
  });

  const reconcileMut = useMutation({
    mutationFn: () => api.reconcileProject(selectedProjectId),
    onSuccess: (res) => {
      setReconcileResult(res);
      invalidate();
      toast.success(
        `Reconciled into v${res.new_version}! Readiness moved ${res.before_readiness.score}% → ${res.after_readiness.score}%.`
      );
    },
    onError: (e: any) => toast.error(e.message || "Save at least one answer before reconciling."),
  });

  const handleExport = async () => {
    try {
      const { blob, filename } = await api.exportQuestionnaire(selectedProjectId, clientMode);
      triggerDownload(blob, filename);
      toast.success("Client questionnaire exported!");
    } catch (e: any) {
      toast.error(e.message || "Export failed");
    }
  };

  const grouped = useMemo(() => {
    const map: Record<string, ClarificationQuestion[]> = {};
    for (const q of project?.questions || []) {
      const cat = q.category || "Critical Decisions";
      if (!map[cat]) map[cat] = [];
      map[cat].push(q);
    }
    return Object.entries(map);
  }, [project]);

  const unappliedAnsweredCount = (project?.questions || []).filter(
    (q) => q.answer_text && q.answer_text.trim() && q.status !== "SKIPPED" && !q.applied_in_version
  ).length;

  if (loadingP) return <Skeleton className="h-96 w-full" />;

  if (projects.length === 0) {
    return (
      <EmptyState
        icon={<HelpCircle className="h-6 w-6" />}
        title="No projects to clarify yet"
        description="Analyze a client request first so BriefReady can generate targeted clarification questions."
        action={<Button onClick={() => navigate("/app/new")}>Analyze a Project</Button>}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Clarification Center</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Answer client questions, preserve original evidence, and run live requirement reconciliation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Select
            value={selectedProjectId}
            onChange={(e) => {
              setSearchParams({ project: e.target.value });
              setReconcileResult(null);
            }}
            className="w-64"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </Select>
          <Button variant="outline" size="sm" onClick={handleExport} disabled={!selectedProjectId}>
            <Download className="h-4 w-4" /> Export Questionnaire
          </Button>
          <Button variant="outline" size="sm" onClick={() => genMoreMut.mutate()} disabled={genMoreMut.isPending}>
            <Plus className="h-4 w-4" /> More Questions
          </Button>
        </div>
      </div>

      {/* Mode Bar + Live Reconciliation CTA */}
      <Card className="border-primary/25 bg-primary/5">
        <CardContent className="p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2.5">
              <Switch checked={clientMode} onCheckedChange={setClientMode} />
              <div>
                <div className="text-xs font-semibold text-foreground">
                  {clientMode ? "Client-Friendly Mode (Simple Language)" : "Technical Review Mode"}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  Toggle jargon-free questions when sharing with non-technical clients.
                </div>
              </div>
            </div>
            <Badge variant={unappliedAnsweredCount > 0 ? "blue" : "outline"}>
              {unappliedAnsweredCount} answer(s) ready to reconcile
            </Badge>
          </div>

          <Button
            variant="navy"
            onClick={() => reconcileMut.mutate()}
            disabled={reconcileMut.isPending || unappliedAnsweredCount === 0}
          >
            <RefreshCw className={`h-4 w-4 ${reconcileMut.isPending ? "animate-spin" : ""}`} />
            {reconcileMut.isPending ? "Reconciling…" : "Run Live Reconciliation"}
          </Button>
        </CardContent>
      </Card>

      {/* Before / After Reconciliation Diff Panel */}
      {reconcileResult && (
        <Card className="border-emerald-500/35 bg-emerald-500/5">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base flex items-center gap-2 text-emerald-800 dark:text-emerald-300">
                <GitCompareArrows className="h-5 w-5" />
                Live Reconciliation Complete — Created v{reconcileResult.new_version}
              </CardTitle>
              <div className="flex items-center gap-2 text-sm font-bold">
                <span className="text-muted-foreground">{reconcileResult.before_readiness.score}%</span>
                <ArrowRight className="h-4 w-4 text-emerald-600" />
                <span className="text-emerald-700 dark:text-emerald-400">
                  {reconcileResult.after_readiness.score}%
                </span>
              </div>
            </div>
            <CardDescription>
              Original source quotes were preserved. Clarification responses were logged separately and updated {reconcileResult.updated_count} requirement(s).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {reconcileResult.diff_entries.map((d, i) => (
              <div
                key={i}
                className="rounded-xl border border-border bg-card p-3 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono font-bold text-primary">{d.req_code}</span>
                    <span className="font-semibold text-foreground">{d.title}</span>
                    {d.blocker_cleared && <Badge variant="green">Blocker Cleared</Badge>}
                    {d.client_approved && <Badge variant="blue">Client Approved</Badge>}
                  </div>
                  <p className="mt-1 text-muted-foreground">
                    <strong>New decision:</strong> {d.after_summary}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant={d.before_status === "MISSING" ? "red" : "amber"}>{d.before_status}</Badge>
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                  <Badge variant={d.after_status === "CONFIRMED" ? "green" : "amber"}>{d.after_status}</Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Grouped Questions */}
      {loadingProj ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <div className="space-y-6">
          {grouped.map(([category, items]) => (
            <div key={category} className="space-y-3">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">{category}</h2>
                <Badge variant="outline">{items.length}</Badge>
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                {items.map((q) => {
                  const draft = drafts[q.id] ?? "";
                  const dirty = draft.trim() !== (q.answer_text || "").trim();
                  return (
                    <Card key={q.id} className={q.applied_in_version ? "border-emerald-500/30" : ""}>
                      <CardContent className="p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <PriorityBadge priority={q.priority} />
                            {q.req_code && <span className="font-mono text-[10px] font-semibold text-muted-foreground">{q.req_code}</span>}
                          </div>
                          <div className="flex items-center gap-1.5">
                            {dirty && (
                              <Badge variant="amber">Unsaved edit</Badge>
                            )}
                            {q.applied_in_version && (
                              <Badge variant="green">Applied v{q.applied_in_version}</Badge>
                            )}
                            <Badge variant={q.status === "APPROVED" ? "green" : q.status === "ANSWERED" ? "blue" : q.status === "SKIPPED" ? "outline" : "amber"}>
                              {q.status}
                            </Badge>
                          </div>
                        </div>

                        <p className="text-sm font-semibold text-foreground leading-snug">
                          {clientMode ? q.client_friendly_text : q.question_text}
                        </p>

                        <div className="text-[11px] text-muted-foreground space-y-0.5">
                          <p><strong>Why it matters:</strong> {q.why_it_matters}</p>
                          {q.risk_if_unanswered && (
                            <p className="text-red-700/90 dark:text-red-400"><strong>Risk if unanswered:</strong> {q.risk_if_unanswered}</p>
                          )}
                        </div>

                        {q.options?.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {q.options.map((opt) => (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => setDrafts((prev) => ({ ...prev, [q.id]: opt }))}
                                className="rounded-full border border-border bg-muted/50 px-2.5 py-1 text-[11px] text-foreground hover:border-primary/40 hover:bg-primary/5 transition-colors"
                              >
                                {opt}
                              </button>
                            ))}
                          </div>
                        )}

                        <Textarea
                          rows={2}
                          placeholder="Type client response or pick a suggested option above…"
                          value={draft}
                          onChange={(e) => setDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))}
                          className="min-h-[68px] text-xs"
                        />

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <div className="flex gap-1.5">
                            <Button
                              size="sm"
                              disabled={!draft.trim() || updateQMut.isPending}
                              variant={dirty ? "default" : "outline"}
                              onClick={() =>
                                updateQMut.mutate({
                                  id: q.id,
                                  payload: { answer_text: draft, status: "ANSWERED" },
                                })
                              }
                            >
                              <Send className="h-3 w-3" /> Save Answer
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={!draft.trim() || updateQMut.isPending}
                              onClick={() =>
                                updateQMut.mutate({
                                  id: q.id,
                                  payload: { answer_text: draft, answer_approved: true, status: "APPROVED" },
                                })
                              }
                            >
                              <CheckCircle2 className="h-3 w-3 text-emerald-600" /> Approve
                            </Button>
                          </div>
                          <button
                            onClick={() => updateQMut.mutate({ id: q.id, payload: { status: "SKIPPED" } })}
                            className="text-[11px] text-muted-foreground hover:text-foreground"
                          >
                            Skip
                          </button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
