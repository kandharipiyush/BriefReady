import React, { Suspense, lazy } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { AppShell } from "@/components/AppShell";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Skeleton } from "@/components/ui/primitives";
import { AuthProvider } from "@/context/AuthContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { LandingPage } from "@/pages/LandingPage";
import { LoginPage } from "@/pages/LoginPage";
import { RegisterPage } from "@/pages/RegisterPage";

const DashboardPage = lazy(() => import("@/pages/DashboardPage").then((m) => ({ default: m.DashboardPage })));
const ProjectsPage = lazy(() => import("@/pages/ProjectsPage").then((m) => ({ default: m.ProjectsPage })));
const IntelligenceWorkspacePage = lazy(() =>
  import("@/pages/IntelligenceWorkspacePage").then((m) => ({ default: m.IntelligenceWorkspacePage }))
);
const NewAnalysisPage = lazy(() => import("@/pages/NewAnalysisPage").then((m) => ({ default: m.NewAnalysisPage })));
const RequirementsDirectoryPage = lazy(() =>
  import("@/pages/RequirementsDirectoryPage").then((m) => ({ default: m.RequirementsDirectoryPage }))
);
const ClarificationCenterPage = lazy(() =>
  import("@/pages/ClarificationCenterPage").then((m) => ({ default: m.ClarificationCenterPage }))
);
const ScopeChangesPage = lazy(() => import("@/pages/ScopeChangesPage").then((m) => ({ default: m.ScopeChangesPage })));
const ProjectBriefPage = lazy(() => import("@/pages/ProjectBriefPage").then((m) => ({ default: m.ProjectBriefPage })));
const AnalyticsPage = lazy(() => import("@/pages/AnalyticsPage").then((m) => ({ default: m.AnalyticsPage })));
const SettingsPage = lazy(() => import("@/pages/SettingsPage").then((m) => ({ default: m.SettingsPage })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: 1,
    },
  },
});

function PageFallback() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-44 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

function ShellRoute({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <AppShell>
        <Suspense fallback={<PageFallback />}>{children}</Suspense>
      </AppShell>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

              <Route path="/app" element={<ShellRoute><DashboardPage /></ShellRoute>} />
              <Route path="/app/projects" element={<ShellRoute><ProjectsPage /></ShellRoute>} />
              <Route path="/app/projects/:projectId" element={<ShellRoute><IntelligenceWorkspacePage /></ShellRoute>} />
              <Route path="/app/new" element={<ShellRoute><NewAnalysisPage /></ShellRoute>} />
              <Route path="/app/requirements" element={<ShellRoute><RequirementsDirectoryPage /></ShellRoute>} />
              <Route path="/app/clarifications" element={<ShellRoute><ClarificationCenterPage /></ShellRoute>} />
              <Route path="/app/scope-changes" element={<ShellRoute><ScopeChangesPage /></ShellRoute>} />
              <Route path="/app/briefs" element={<ShellRoute><ProjectBriefPage /></ShellRoute>} />
              <Route path="/app/analytics" element={<ShellRoute><AnalyticsPage /></ShellRoute>} />
              <Route path="/app/settings" element={<ShellRoute><SettingsPage /></ShellRoute>} />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            <Toaster position="bottom-right" richColors closeButton />
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
