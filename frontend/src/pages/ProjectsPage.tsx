import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  FilePlus2,
  FileText,
  FolderKanban,
  HelpCircle,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { ReadinessRing } from "@/components/ReadinessRing";
import { Badge, Button, Card, CardContent, EmptyState, Input, Select, Skeleton } from "@/components/ui/primitives";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import { formatRelativeDate } from "@/lib/utils";

export function ProjectsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const { data: projects = [], isLoading } = useQuery({
    queryKey: ["projects"],
    queryFn: api.listProjects,
  });

  const deleteMut = useMutation({
    mutationFn: api.deleteProject,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["projects"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success("Project deleted.");
    },
    onError: (e: any) => toast.error(e.message || "Delete failed"),
  });

  const demoMut = useMutation({
    mutationFn: api.loadDemo,
    onSuccess: (p) => {
      qc.invalidateQueries({ queryKey: ["projects"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success("Demo project ready!");
      navigate(`/app/projects/${p.id}`);
    },
  });

  const resetDemoMut = useMutation({
    mutationFn: api.resetDemo,
    onSuccess: () => {
      qc.invalidateQueries();
      toast.success("Demo workspace restored to baseline v1!");
    },
    onError: (e: any) => toast.error(e.message || "Reset failed"),
  });

  const filtered = projects.filter((p) => {
    const matchesSearch =
      p.title.toLowerCase().includes(search.toLowerCase()) ||
      p.client_name.toLowerCase().includes(search.toLowerCase()) ||
      p.project_type.toLowerCase().includes(search.toLowerCase());
    const matchesStatus =
      statusFilter === "ALL" ||
      (statusFilter === "BLOCKED" && p.has_critical_blocker) ||
      (statusFilter === "CLARIFY" && !p.has_critical_blocker && p.readiness_score < 80) ||
      (statusFilter === "READY" && !p.has_critical_blocker && p.readiness_score >= 80);
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Projects</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage analyzed client requests, track readiness versions, and open briefs.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {user?.is_demo && (
            <Button
              variant="outline"
              onClick={() => {
                if (confirm("Reset the Demo Workspace back to its pristine baseline v1 state?")) {
                  resetDemoMut.mutate();
                }
              }}
              disabled={resetDemoMut.isPending}
            >
              <RotateCcw className="h-4 w-4" /> Reset Demo
            </Button>
          )}
          <Button variant="outline" onClick={() => demoMut.mutate()} disabled={demoMut.isPending}>
            <Sparkles className="h-4 w-4" /> Load Demo
          </Button>
          <Button onClick={() => navigate("/app/new")}>
            <FilePlus2 className="h-4 w-4" /> New Analysis
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects by title, client, or type…"
            className="pl-9"
          />
        </div>
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="sm:w-52"
        >
          <option value="ALL">All Statuses</option>
          <option value="BLOCKED">Critical Blockers</option>
          <option value="CLARIFY">Needs Clarification</option>
          <option value="READY">Review Open / High Clarity</option>
        </Select>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 2 }).map((_, i) => (
            <Skeleton key={i} className="h-48 w-full" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-6 w-6" />}
          title={projects.length === 0 ? "No projects yet" : "No matching projects"}
          description="Analyze your first informal client message or load the prebuilt clothing e-commerce demo."
          action={
            <Button onClick={() => navigate("/app/new")}>
              <FilePlus2 className="h-4 w-4" /> Analyze a Project
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((p) => (
            <Card key={p.id} className="flex flex-col justify-between hover:border-primary/40 transition-all">
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {p.is_demo && <Badge variant="blue">DEMO</Badge>}
                      <Badge variant="outline">v{p.current_version}</Badge>
                      <Badge variant={p.has_critical_blocker ? "red" : p.readiness_score >= 80 ? "green" : "amber"}>
                        {p.has_critical_blocker ? "Blocked" : p.readiness_band}
                      </Badge>
                    </div>
                    <h3
                      onClick={() => navigate(`/app/projects/${p.id}`)}
                      className="mt-2.5 text-base font-bold text-foreground hover:text-primary cursor-pointer"
                    >
                      {p.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {p.client_name || "Unnamed Client"} • {p.project_type} • {p.source_channel}
                    </p>
                  </div>
                  <ReadinessRing score={p.readiness_score} hasBlocker={p.has_critical_blocker} size={64} strokeWidth={6} />
                </div>

                <p className="mt-3 text-xs leading-relaxed text-muted-foreground line-clamp-2">{p.summary}</p>

                <div className="mt-4 flex flex-wrap gap-2 text-[11px]">
                  <Badge variant="green">{p.confirmed_count} Confirmed</Badge>
                  <Badge variant="amber">{p.unclear_count} Unclear</Badge>
                  <Badge variant="red">{p.missing_count} Missing</Badge>
                  <Badge variant="purple">{p.ai_suggestion_count} AI Suggestions</Badge>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3.5">
                  <div className="flex flex-wrap gap-1.5">
                    <Button size="sm" onClick={() => navigate(`/app/projects/${p.id}`)}>
                      Intelligence <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => navigate(`/app/clarifications?project=${p.id}`)}>
                      <HelpCircle className="h-3.5 w-3.5" /> Q&amp;A ({p.pending_questions_count})
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => navigate(`/app/briefs?project=${p.id}`)}>
                      <FileText className="h-3.5 w-3.5" /> Brief
                    </Button>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-muted-foreground">{formatRelativeDate(p.updated_at)}</span>
                    <button
                      onClick={() => {
                        if (confirm(`Delete "${p.title}" and all its requirements, versions, and briefs?`)) {
                          deleteMut.mutate(p.id);
                        }
                      }}
                      className="rounded-md p-1.5 text-muted-foreground hover:bg-red-500/10 hover:text-red-600 transition-colors"
                      title="Delete project"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
