import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Search, ShieldCheck } from "lucide-react";
import { PriorityBadge, ReqStatusBadge } from "@/components/StatusBadge";
import { Badge, Button, Card, CardContent, EmptyState, Input, Select, Skeleton } from "@/components/ui/primitives";
import { api } from "@/lib/api";

export function RequirementsDirectoryPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [projectFilter, setProjectFilter] = useState("");

  const { data: projects = [] } = useQuery({ queryKey: ["projects"], queryFn: api.listProjects });
  const { data: requirements = [], isLoading } = useQuery({
    queryKey: ["all-requirements", statusFilter, projectFilter],
    queryFn: () => api.listAllRequirements(statusFilter, projectFilter),
  });

  const pMap = Object.fromEntries(projects.map((p) => [p.id, p.title]));
  const filtered = requirements.filter((r) => {
    const q = search.toLowerCase();
    return (
      !q ||
      r.title.toLowerCase().includes(q) ||
      r.req_code.toLowerCase().includes(q) ||
      r.evidence_quote.toLowerCase().includes(q) ||
      r.category.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">All Requirements</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Cross-project traceability index showing evidence status, priority, and blockers.
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search requirements or quotes…" className="pl-9" />
        </div>
        <Select value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)} className="sm:w-64">
          <option value="">All Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>{p.title}</option>
          ))}
        </Select>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="sm:w-44">
          <option value="">All Statuses</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="UNCLEAR">Unclear</option>
          <option value="MISSING">Missing</option>
          <option value="AI_SUGGESTION">AI Suggestion</option>
        </Select>
      </div>

      {isLoading ? (
        <Skeleton className="h-72 w-full" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck className="h-6 w-6" />}
          title="No requirements found"
          description="Analyze a project to extract evidence-backed requirements."
          action={<Button onClick={() => navigate("/app/new")}>New Analysis</Button>}
        />
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="p-3.5">Code</th>
                  <th className="p-3.5">Requirement</th>
                  <th className="p-3.5">Project</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Priority</th>
                  <th className="p-3.5">Evidence</th>
                  <th className="p-3.5"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-muted/40 transition-colors">
                    <td className="p-3.5 font-mono text-xs font-semibold text-primary whitespace-nowrap">{r.req_code}</td>
                    <td className="p-3.5">
                      <div className="font-medium text-foreground text-xs">{r.title}</div>
                      <div className="text-[11px] text-muted-foreground">{r.category}</div>
                    </td>
                    <td className="p-3.5 text-xs text-muted-foreground max-w-[180px] truncate">{pMap[r.project_id] || "Project"}</td>
                    <td className="p-3.5"><ReqStatusBadge status={r.status} compact /></td>
                    <td className="p-3.5"><PriorityBadge priority={r.priority} /></td>
                    <td className="p-3.5 text-xs max-w-[240px]">
                      {r.evidence_verified ? (
                        <span className="text-emerald-700 dark:text-emerald-400 line-clamp-1">"{r.evidence_quote}"</span>
                      ) : r.status === "MISSING" ? (
                        <Badge variant="red">Missing</Badge>
                      ) : (
                        <span className="text-muted-foreground italic">No verbatim quote</span>
                      )}
                    </td>
                    <td className="p-3.5 text-right">
                      <Button size="sm" variant="ghost" onClick={() => navigate(`/app/projects/${r.project_id}`)}>
                        Inspect <ArrowRight className="h-3 w-3" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
