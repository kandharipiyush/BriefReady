import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BarChart3,
  FilePlus2,
  FileText,
  FolderKanban,
  GitCompareArrows,
  HelpCircle,
  LayoutDashboard,
  Search,
  Settings,
  ShieldCheck,
} from "lucide-react";
import type { ProjectSummary } from "@/types";

export function CommandPalette({
  open,
  onClose,
  projects,
}: {
  open: boolean;
  onClose: () => void;
  projects: ProjectSummary[];
}) {
  const [query, setQuery] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  const actions = useMemo(
    () => [
      { label: "Overview Dashboard", group: "Navigate", to: "/app", icon: LayoutDashboard },
      { label: "Projects Directory", group: "Navigate", to: "/app/projects", icon: FolderKanban },
      { label: "New AI Analysis", group: "Navigate", to: "/app/new", icon: FilePlus2 },
      { label: "Requirements Intelligence", group: "Navigate", to: "/app/requirements", icon: ShieldCheck },
      { label: "Clarification Center", group: "Navigate", to: "/app/clarifications", icon: HelpCircle },
      { label: "Scope Changes", group: "Navigate", to: "/app/scope-changes", icon: GitCompareArrows },
      { label: "Project Briefs", group: "Navigate", to: "/app/briefs", icon: FileText },
      { label: "Analytics", group: "Navigate", to: "/app/analytics", icon: BarChart3 },
      { label: "Settings & Privacy", group: "Navigate", to: "/app/settings", icon: Settings },
    ],
    []
  );

  const q = query.toLowerCase();
  const filteredActions = actions.filter((a) => a.label.toLowerCase().includes(q));
  const filteredProjects = projects.filter(
    (p) => p.title.toLowerCase().includes(q) || p.client_name.toLowerCase().includes(q)
  );

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] px-4">
      <div className="fixed inset-0 bg-slate-950/55 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
        <div className="flex items-center gap-3 border-b border-border px-4 py-3">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to page or search projects…"
            className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
            ESC
          </kbd>
        </div>

        <div className="max-h-[340px] overflow-y-auto p-2">
          {filteredProjects.length > 0 && (
            <div className="mb-2">
              <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Projects
              </div>
              {filteredProjects.map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    navigate(`/app/projects/${p.id}`);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm hover:bg-muted"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FolderKanban className="h-4 w-4 shrink-0 text-primary" />
                    <span className="truncate font-medium text-foreground">{p.title}</span>
                  </div>
                  <span className="ml-2 text-xs text-muted-foreground">{Math.round(p.readiness_score)}%</span>
                </button>
              ))}
            </div>
          )}

          {filteredActions.length > 0 && (
            <div>
              <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Navigation
              </div>
              {filteredActions.map((a) => {
                const Icon = a.icon;
                return (
                  <button
                    key={a.to}
                    onClick={() => {
                      navigate(a.to);
                      onClose();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-foreground hover:bg-muted"
                  >
                    <Icon className="h-4 w-4 text-muted-foreground" />
                    <span>{a.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {filteredActions.length === 0 && filteredProjects.length === 0 && (
            <div className="px-4 py-8 text-center text-sm text-muted-foreground">
              No matches found for "{query}".
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
