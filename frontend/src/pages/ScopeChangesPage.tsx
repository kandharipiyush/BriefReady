import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bookmark,
  CheckCircle2,
  GitCompareArrows,
  HelpCircle,
  Sparkles,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { RiskBadge } from "@/components/StatusBadge";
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
  Textarea,
} from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { formatRelativeDate } from "@/lib/utils";

const SAMPLE_UPDATES = [
  "Can we also launch a native iOS and Android mobile app and add multi-vendor seller dashboards before the deadline?",
  "Actually let's move the launch date up to next Friday and include WhatsApp order notifications and discount promo codes.",
  "Drop the admin panel analytics requirement for now, but add Cash on Delivery and automated GST invoices.",
];

export function ScopeChangesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: projects = [], isLoading: loadingP } = useQuery({
    queryKey: ["projects"],
    queryFn: api.listProjects,
  });

  const selectedProjectId = searchParams.get("project") || projects[0]?.id || "";
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!searchParams.get("project") && projects[0]?.id) {
      setSearchParams({ project: projects[0].id }, { replace: true });
    }
  }, [projects, searchParams, setSearchParams]);

  const { data: project, isLoading } = useQuery({
    queryKey: ["project", selectedProjectId],
    queryFn: () => api.getProject(selectedProjectId),
    enabled: !!selectedProjectId,
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["project", selectedProjectId] });
    qc.invalidateQueries({ queryKey: ["projects"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const analyzeMut = useMutation({
    mutationFn: () => api.analyzeScopeChange(selectedProjectId, message),
    onSuccess: (items) => {
      setMessage("");
      invalidate();
      toast.success(`Detected ${items.length} potential scope change(s).`);
    },
    onError: (e: any) => toast.error(e.message || "Scope change analysis failed"),
  });

  const reviewMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.updateScopeChange(id, { approval_status: status }),
    onSuccess: (sc) => {
      invalidate();
      toast.success(`Marked as ${sc.approval_status}.`);
    },
  });

  if (loadingP) return <Skeleton className="h-96 w-full" />;

  if (projects.length === 0) {
    return (
      <EmptyState
        icon={<GitCompareArrows className="h-6 w-6" />}
        title="No projects to compare scope against"
        description="Analyze a baseline project request first, then paste follow-up client messages here."
        action={<Button onClick={() => navigate("/app/new")}>Analyze a Project</Button>}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Scope Change Intelligence</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Compare late client messages against your current project scope. All impact estimates are labeled as suggestions.
          </p>
        </div>
        <Select
          value={selectedProjectId}
          onChange={(e) => setSearchParams({ project: e.target.value })}
          className="w-64"
        >
          {projects.map((p) => (
            <option key={p.id} value={p.id}>{p.title}</option>
          ))}
        </Select>
      </div>

      {/* Submit New Client Message */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Compare New Client Message</CardTitle>
          <CardDescription>
            Paste any follow-up email, WhatsApp update, or meeting note to detect added features, changed deadlines, removals, or new integrations.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {SAMPLE_UPDATES.map((sample, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setMessage(sample)}
                className="rounded-full border border-border bg-muted/50 px-3 py-1 text-[11px] font-medium text-foreground hover:border-primary/40 hover:bg-primary/5"
              >
                Sample #{i + 1}
              </button>
            ))}
          </div>
          <Textarea
            rows={4}
            placeholder='e.g. "Hey, can we also add WhatsApp order notifications, promo coupons, and launch 2 weeks earlier?"'
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] text-muted-foreground">
              Impact estimates are heuristic suggestions — always verify exact effort before quoting.
            </span>
            <Button
              disabled={message.trim().length < 10 || analyzeMut.isPending}
              onClick={() => analyzeMut.mutate()}
            >
              <Sparkles className="h-4 w-4" />
              {analyzeMut.isPending ? "Comparing…" : "Detect Scope Changes"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Comparison History Table */}
      <Card className="overflow-hidden">
        <CardHeader className="pb-3 border-b border-border">
          <CardTitle className="text-base">
            Detected Scope Changes &amp; Approval History ({project?.scope_changes?.length || 0})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6"><Skeleton className="h-40 w-full" /></div>
          ) : (project?.scope_changes?.length || 0) === 0 ? (
            <div className="p-10 text-center text-sm text-muted-foreground">
              No scope changes logged for this project yet. Paste a follow-up message above to compare.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border bg-muted/50 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <th className="p-4">Previous Scope</th>
                    <th className="p-4">New Scope &amp; Evidence</th>
                    <th className="p-4">Type</th>
                    <th className="p-4">Suggested Impact</th>
                    <th className="p-4">Status &amp; Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {project?.scope_changes.map((sc) => (
                    <tr key={sc.id} className="align-top hover:bg-muted/30 transition-colors">
                      <td className="p-4 max-w-[190px] text-muted-foreground">{sc.previous_scope}</td>
                      <td className="p-4 max-w-[270px] space-y-1.5">
                        <div className="font-semibold text-foreground">{sc.new_scope}</div>
                        <blockquote className="border-l-2 border-primary/50 pl-2 italic text-muted-foreground">
                          "{sc.evidence_quote}"
                        </blockquote>
                        <div className="text-[10px] text-muted-foreground">{formatRelativeDate(sc.created_at)}</div>
                      </td>
                      <td className="p-4 space-y-1.5">
                        <Badge variant="blue">{sc.change_type}</Badge>
                        <div><RiskBadge level={sc.risk_impact} /></div>
                      </td>
                      <td className="p-4 max-w-[240px] space-y-1 text-[11px]">
                        <div><strong>Timeline:</strong> {sc.timeline_impact}</div>
                        <div><strong>Complexity:</strong> {sc.complexity_impact}</div>
                        <div><strong>Cost:</strong> {sc.cost_impact}</div>
                        <div className="text-muted-foreground"><strong>Deps:</strong> {sc.dependency_impact}</div>
                      </td>
                      <td className="p-4 space-y-2 min-w-[180px]">
                        <Badge
                          variant={
                            sc.approval_status === "APPROVED"
                              ? "green"
                              : sc.approval_status === "REJECTED"
                              ? "red"
                              : sc.approval_status === "CLARIFICATION_REQUESTED"
                              ? "amber"
                              : "outline"
                          }
                        >
                          {sc.approval_status}
                        </Badge>
                        <div className="flex flex-wrap gap-1 pt-1">
                          <Button size="sm" variant="outline" className="h-7 px-2 text-[11px]" onClick={() => reviewMut.mutate({ id: sc.id, status: "APPROVED" })}>
                            <CheckCircle2 className="h-3 w-3 text-emerald-600" /> Approve
                          </Button>
                          <Button size="sm" variant="outline" className="h-7 px-2 text-[11px]" onClick={() => reviewMut.mutate({ id: sc.id, status: "REJECTED" })}>
                            <XCircle className="h-3 w-3 text-red-600" /> Reject
                          </Button>
                          <Button size="sm" variant="outline" className="h-7 px-2 text-[11px]" onClick={() => reviewMut.mutate({ id: sc.id, status: "CLARIFICATION_REQUESTED" })}>
                            <HelpCircle className="h-3 w-3 text-amber-600" /> Clarify
                          </Button>
                          <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px]" onClick={() => reviewMut.mutate({ id: sc.id, status: "SAVED" })}>
                            <Bookmark className="h-3 w-3" /> Save
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
