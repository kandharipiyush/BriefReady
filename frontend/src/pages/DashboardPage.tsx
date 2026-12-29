import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertOctagon,
  ArrowRight,
  CheckCircle2,
  Clock,
  FilePlus2,
  FolderKanban,
  GitCompareArrows,
  HelpCircle,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { ReadinessRing } from "@/components/ReadinessRing";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Skeleton } from "@/components/ui/primitives";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import { formatRelativeDate, getGreeting } from "@/lib/utils";

export function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: analytics, isLoading: loadingA } = useQuery({
    queryKey: ["dashboard"],
    queryFn: api.dashboard,
  });

  const { data: projects = [], isLoading: loadingP } = useQuery({
    queryKey: ["projects"],
    queryFn: api.listProjects,
  });

  const loadDemoMut = useMutation({
    mutationFn: api.loadDemo,
    onSuccess: (p) => {
      qc.invalidateQueries({ queryKey: ["projects"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success("Sample demo project loaded!");
      navigate(`/app/projects/${p.id}`);
    },
    onError: (e: any) => toast.error(e.message || "Could not load demo project"),
  });

  const firstName = user?.full_name?.split(" ")[0] || "there";

  if (loadingA || loadingP) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-96 max-w-full" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
        <div className="grid gap-5 lg:grid-cols-2">
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      </div>
    );
  }

  // Beautiful Onboarding State for new users with 0 projects
  if (projects.length === 0) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              {getGreeting()}, {firstName}. Let's make your projects clearer.
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Paste your first client message or explore the prebuilt hackathon demo project.
            </p>
          </div>
        </div>

        <Card className="overflow-hidden border-primary/25 bg-gradient-to-br from-primary/5 via-card to-card">
          <CardContent className="p-8 sm:p-10">
            <div className="max-w-2xl">
              <Badge variant="blue">Welcome to BriefReady</Badge>
              <h2 className="mt-3 text-2xl font-bold tracking-tight text-foreground">
                Start with an evidence-backed project analysis
              </h2>
              <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                BriefReady transforms informal WhatsApp messages, emails, and meeting notes into verified
                requirements, highlights vague terms and missing decisions, asks smart client questions,
                and generates a professional brief.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button size="lg" onClick={() => navigate("/app/new")}>
                  <FilePlus2 className="h-4 w-4" /> Analyze a New Project
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  onClick={() => loadDemoMut.mutate()}
                  disabled={loadDemoMut.isPending}
                >
                  <Sparkles className="h-4 w-4" />
                  {loadDemoMut.isPending ? "Loading Demo…" : "Load E-Commerce Demo Project"}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const kpis = analytics?.kpis;
  const kpiCards = [
    { label: "Total Projects", value: kpis?.total_projects ?? 0, icon: FolderKanban, tone: "text-primary bg-primary/10" },
    { label: "Requirements Identified", value: kpis?.requirements_identified ?? 0, icon: CheckCircle2, tone: "text-emerald-600 bg-emerald-500/10" },
    { label: "Critical Gaps", value: kpis?.critical_gaps ?? 0, icon: ShieldAlert, tone: "text-red-600 bg-red-500/10" },
    { label: "Clarifications Pending", value: kpis?.clarifications_pending ?? 0, icon: HelpCircle, tone: "text-amber-600 bg-amber-500/10" },
    { label: "Ready for Review", value: kpis?.projects_ready_for_review ?? 0, icon: Sparkles, tone: "text-blue-600 bg-blue-500/10" },
  ];

  const hasStatusData = (analytics?.status_distribution || []).some((d) => d.value > 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {getGreeting()}, {firstName}. Let's make your projects clearer.
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Live project intelligence across your workspace — backed by database records.
          </p>
        </div>
        <Button onClick={() => navigate("/app/new")} size="lg">
          <FilePlus2 className="h-4 w-4" /> Analyze a New Project
        </Button>
      </div>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {kpiCards.map((k) => {
          const Icon = k.icon;
          return (
            <Card key={k.label} className="hover:border-primary/30 transition-colors">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-muted-foreground">{k.label}</div>
                  <div className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">{k.value}</div>
                </div>
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${k.tone}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Requirement Status Distribution</CardTitle>
            <CardDescription>Confirmed vs Unclear vs Missing vs AI Suggestions</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {hasStatusData ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={analytics?.status_distribution}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={52}
                    outerRadius={82}
                    paddingAngle={3}
                  >
                    {(analytics?.status_distribution || []).map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      background: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">No data yet</div>
            )}
            <div className="flex flex-wrap justify-center gap-3 -mt-2 text-[11px]">
              {(analytics?.status_distribution || []).map((d) => (
                <span key={d.name} className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.color }} />
                  {d.name}: <strong className="text-foreground">{d.value}</strong>
                </span>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Project Readiness Overview</CardTitle>
            <CardDescription>Weighted clarity score (red = critical blocker active)</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.readiness_overview || []} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="project" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} interval={0} angle={-10} textAnchor="end" />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="score" radius={[6, 6, 0, 0]} maxBarSize={48}>
                  {(analytics?.readiness_overview || []).map((entry, idx) => (
                    <Cell
                      key={idx}
                      fill={entry.blocked ? "#EF4444" : entry.score >= 80 ? "#10B981" : "#F59E0B"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Scope Change Types</CardTitle>
            <CardDescription>Logged mid-project additions and adjustments</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.scope_change_trends || []} layout="vertical" margin={{ top: 8, right: 16, left: 10, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis type="category" dataKey="type" width={108} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="count" fill="#2563EB" radius={[0, 6, 6, 0]} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Recent Projects & Action Lists */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle className="text-base">Recent Projects</CardTitle>
              <CardDescription>Click any project to open the Evidence Intelligence Workspace.</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate("/app/projects")}>
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {projects.slice(0, 4).map((p) => (
              <div
                key={p.id}
                onClick={() => navigate(`/app/projects/${p.id}`)}
                className="flex items-center gap-4 rounded-xl border border-border p-3.5 hover:border-primary/40 hover:bg-muted/40 cursor-pointer transition-all"
              >
                <ReadinessRing score={p.readiness_score} hasBlocker={p.has_critical_blocker} size={58} strokeWidth={6} />
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-semibold text-foreground">{p.title}</span>
                    {p.is_demo && <Badge variant="blue">DEMO</Badge>}
                    <Badge variant="outline">v{p.current_version}</Badge>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                    <span>{p.client_name || p.project_type}</span>
                    <span className="text-emerald-700 dark:text-emerald-400">{p.confirmed_count} Confirmed</span>
                    <span className="text-amber-700 dark:text-amber-400">{p.unclear_count} Unclear</span>
                    <span className="text-red-700 dark:text-red-400">{p.missing_count} Missing</span>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <AlertOctagon className="h-4 w-4 text-red-600" />
              Critical Blockers
            </CardTitle>
            <CardDescription>Unresolved items preventing "Ready" status.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {(analytics?.critical_blockers || []).length === 0 ? (
              <div className="rounded-lg bg-emerald-500/5 border border-emerald-500/20 p-4 text-center text-xs text-emerald-700 dark:text-emerald-400">
                No critical blockers across your projects.
              </div>
            ) : (
              analytics?.critical_blockers.map((b) => (
                <button
                  key={b.id}
                  onClick={() => navigate(`/app/projects/${b.project_id}`)}
                  className="flex w-full items-start justify-between gap-3 rounded-lg border border-red-500/20 bg-red-500/5 p-3 text-left hover:bg-red-500/10 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] font-semibold text-red-700 dark:text-red-400">
                        {b.req_code}
                      </span>
                      <span className="truncate text-xs font-semibold text-foreground">{b.title}</span>
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-muted-foreground">{b.project_title}</div>
                  </div>
                  <Badge variant="red">{b.status}</Badge>
                </button>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Grid */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <HelpCircle className="h-4 w-4 text-amber-600" /> Pending Decisions
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {(analytics?.pending_decisions || []).length === 0 ? (
              <p className="text-xs text-muted-foreground">All clarification questions answered.</p>
            ) : (
              analytics?.pending_decisions.slice(0, 4).map((q) => (
                <button
                  key={q.id}
                  onClick={() => navigate(`/app/clarifications?project=${q.project_id}`)}
                  className="w-full rounded-lg border border-border p-2.5 text-left hover:bg-muted/60 transition-colors"
                >
                  <div className="text-xs font-medium text-foreground line-clamp-2">{q.question_text}</div>
                  <div className="mt-1 flex items-center justify-between text-[10px] text-muted-foreground">
                    <span className="truncate">{q.project_title}</span>
                    <Badge variant={q.priority === "Critical" ? "red" : "amber"}>{q.priority}</Badge>
                  </div>
                </button>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <GitCompareArrows className="h-4 w-4 text-primary" /> Latest Scope Changes
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {(analytics?.latest_scope_changes || []).length === 0 ? (
              <p className="text-xs text-muted-foreground">No scope changes logged yet.</p>
            ) : (
              analytics?.latest_scope_changes.slice(0, 4).map((s) => (
                <button
                  key={s.id}
                  onClick={() => navigate(`/app/scope-changes?project=${s.project_id}`)}
                  className="w-full rounded-lg border border-border p-2.5 text-left hover:bg-muted/60 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="blue">{s.change_type}</Badge>
                    <Badge variant={s.approval_status === "APPROVED" ? "green" : s.approval_status === "REJECTED" ? "red" : "amber"}>
                      {s.approval_status}
                    </Badge>
                  </div>
                  <div className="mt-1.5 text-xs text-foreground line-clamp-2">{s.new_scope}</div>
                </button>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground" /> Recent AI Activity
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {(analytics?.recent_activity || []).length === 0 ? (
              <p className="text-xs text-muted-foreground">Activity will appear here as you analyze projects.</p>
            ) : (
              analytics?.recent_activity.slice(0, 5).map((a) => (
                <div key={a.id} className="border-l-2 border-primary/40 pl-3 py-0.5">
                  <div className="text-xs text-foreground leading-snug">{a.message}</div>
                  <div className="mt-0.5 text-[10px] text-muted-foreground">{formatRelativeDate(a.created_at)}</div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
