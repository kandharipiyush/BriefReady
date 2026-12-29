import React, { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  Bell,
  ChevronRight,
  Compass,
  FilePlus2,
  FileText,
  FolderKanban,
  GitCompareArrows,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { Logo } from "@/components/Logo";
import { CommandPalette } from "@/components/CommandPalette";
import { WalkthroughModal } from "@/components/WalkthroughModal";
import { Button } from "@/components/ui/primitives";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { to: "/app", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/app/projects", label: "Projects", icon: FolderKanban },
  { to: "/app/new", label: "New Analysis", icon: FilePlus2 },
  { to: "/app/requirements", label: "Requirements", icon: ShieldCheck },
  { to: "/app/clarifications", label: "Clarification Center", icon: HelpCircle },
  { to: "/app/scope-changes", label: "Scope Changes", icon: GitCompareArrows },
  { to: "/app/briefs", label: "Project Briefs", icon: FileText },
  { to: "/app/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/app/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, logout, aiConfigured, aiModel } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [walkthroughOpen, setWalkthroughOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const { data: projects = [] } = useQuery({
    queryKey: ["projects"],
    queryFn: api.listProjects,
    enabled: !!user,
  });

  const { data: analytics } = useQuery({
    queryKey: ["dashboard"],
    queryFn: api.dashboard,
    enabled: !!user,
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.key === "Escape") {
        setCmdOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const segments = location.pathname.split("/").filter(Boolean);
  const breadcrumbLabel = (seg: string, idx: number) => {
    if (seg === "app") return "Workspace";
    if (seg === "new") return "New Analysis";
    if (seg === "clarifications") return "Clarification Center";
    if (seg === "scope-changes") return "Scope Changes";
    if (idx > 1) {
      const p = projects.find((pr) => pr.id === seg);
      if (p) return p.title.length > 28 ? p.title.slice(0, 28) + "…" : p.title;
    }
    return seg.charAt(0).toUpperCase() + seg.slice(1);
  };

  const pendingCount =
    (analytics?.kpis.critical_gaps || 0) + (analytics?.kpis.clarifications_pending || 0);

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "no-print hidden lg:flex flex-col border-r border-border bg-card transition-all duration-200 sticky top-0 h-screen shrink-0",
          collapsed ? "w-[70px]" : "w-[248px]"
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-border px-4">
          <Link to="/app" className="min-w-0">
            <Logo collapsed={collapsed} showTagline={!collapsed} />
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors",
                    isActive
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    collapsed && "justify-center px-2"
                  )
                }
                title={collapsed ? item.label : undefined}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-border p-3 space-y-2">
          {!collapsed && (
            <button
              onClick={() => setWalkthroughOpen(true)}
              className="flex w-full items-center gap-2.5 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-left text-xs font-medium text-primary hover:bg-primary/10 transition-colors"
            >
              <Compass className="h-4 w-4 shrink-0" />
              <span>How BriefReady Works</span>
            </button>
          )}
          {!collapsed && (
            <div className="flex items-center gap-2 rounded-lg bg-muted/60 px-3 py-2 text-[11px] text-muted-foreground">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-purple-600 dark:text-purple-400" />
              <span className="truncate">
                Engine: {aiConfigured ? aiModel : "Local Verified Rules"}
              </span>
            </div>
          )}
          <div className={cn("flex items-center gap-2", collapsed ? "justify-center" : "justify-between px-1")}>
            <button
              onClick={() => setCollapsed((c) => !c)}
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>
            {!collapsed && (
              <button
                onClick={() => {
                  logout();
                  navigate("/");
                }}
                className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <LogOut className="h-3.5 w-3.5" /> Sign out
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-950/50" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 flex w-72 max-w-[82vw] flex-col bg-card border-r border-border shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-border px-4">
              <Logo showTagline />
              <button onClick={() => setMobileOpen(false)} className="p-1.5 rounded-lg hover:bg-muted">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      cn(
                        "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium",
                        isActive ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                      )
                    }
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
            <div className="border-t border-border p-3">
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => {
                  logout();
                  navigate("/");
                }}
              >
                <LogOut className="h-4 w-4" /> Sign out
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Topbar */}
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-card/85 px-4 backdrop-blur-md lg:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-muted-foreground hover:bg-muted lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground truncate">
              {segments.map((seg, i) => (
                <React.Fragment key={`${seg}-${i}`}>
                  {i > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-60" />}
                  <span
                    className={cn(
                      "truncate",
                      i === segments.length - 1 ? "font-semibold text-foreground" : ""
                    )}
                  >
                    {breadcrumbLabel(seg, i)}
                  </span>
                </React.Fragment>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setCmdOpen(true)}
              className="hidden sm:flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-muted-foreground hover:border-primary/40 hover:text-foreground transition-colors"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Quick jump…</span>
              <kbd className="ml-2 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium">Ctrl K</kbd>
            </button>

            <button
              onClick={toggleTheme}
              className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
              aria-label="Toggle theme"
              title="Toggle light/dark theme"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <div className="relative">
              <button
                onClick={() => setNotifOpen((o) => !o)}
                className="relative rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {pendingCount > 0 && (
                  <span className="absolute right-1.5 top-1.5 flex h-2 w-2 rounded-full bg-red-500" />
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-border bg-card p-3 shadow-xl z-40">
                  <div className="flex items-center justify-between border-b border-border pb-2 mb-2">
                    <span className="text-xs font-semibold text-foreground">Open Scope Alerts</span>
                    <button
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-muted-foreground hover:text-foreground"
                    >
                      Close
                    </button>
                  </div>
                  {(analytics?.critical_blockers?.length || 0) === 0 &&
                  (analytics?.pending_decisions?.length || 0) === 0 ? (
                    <p className="py-4 text-center text-xs text-muted-foreground">
                      No open blockers or pending questions.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-72 overflow-y-auto">
                      {analytics?.critical_blockers?.slice(0, 3).map((b) => (
                        <button
                          key={b.id}
                          onClick={() => {
                            navigate(`/app/projects/${b.project_id}`);
                            setNotifOpen(false);
                          }}
                          className="w-full rounded-lg border border-red-500/20 bg-red-500/5 p-2.5 text-left hover:bg-red-500/10"
                        >
                          <div className="text-[11px] font-semibold text-red-700 dark:text-red-400">
                            Critical Blocker • {b.req_code}
                          </div>
                          <div className="mt-0.5 text-xs text-foreground truncate">{b.title}</div>
                        </button>
                      ))}
                      {analytics?.pending_decisions?.slice(0, 2).map((q) => (
                        <button
                          key={q.id}
                          onClick={() => {
                            navigate(`/app/clarifications?project=${q.project_id}`);
                            setNotifOpen(false);
                          }}
                          className="w-full rounded-lg border border-amber-500/20 bg-amber-500/5 p-2.5 text-left hover:bg-amber-500/10"
                        >
                          <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                            Pending Clarification
                          </div>
                          <div className="mt-0.5 text-xs text-foreground line-clamp-2">{q.question_text}</div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <Link
              to="/app/settings"
              className="flex items-center gap-2 rounded-lg border border-border bg-background pl-1.5 pr-3 py-1 hover:bg-muted transition-colors"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary/15 text-xs font-bold text-primary">
                {user?.full_name?.[0]?.toUpperCase() || "U"}
              </div>
              <div className="hidden md:block leading-tight">
                <div className="text-xs font-semibold text-foreground max-w-[120px] truncate">
                  {user?.full_name}
                </div>
                {user?.is_demo && (
                  <div className="text-[10px] font-medium text-primary">Demo Mode</div>
                )}
              </div>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">{children}</main>
      </div>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} projects={projects} />
      <WalkthroughModal open={walkthroughOpen} onClose={() => setWalkthroughOpen(false)} />
    </div>
  );
}
