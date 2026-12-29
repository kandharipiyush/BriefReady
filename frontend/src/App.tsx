import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { AppShell } from "@/components/AppShell";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { AuthProvider } from "@/context/AuthContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { AnalyticsPage } from "@/pages/AnalyticsPage";
import { ClarificationCenterPage } from "@/pages/ClarificationCenterPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { IntelligenceWorkspacePage } from "@/pages/IntelligenceWorkspacePage";
import { LandingPage } from "@/pages/LandingPage";
import { LoginPage } from "@/pages/LoginPage";
import { NewAnalysisPage } from "@/pages/NewAnalysisPage";
import { ProjectBriefPage } from "@/pages/ProjectBriefPage";
import { ProjectsPage } from "@/pages/ProjectsPage";
import { RegisterPage } from "@/pages/RegisterPage";
import { RequirementsDirectoryPage } from "@/pages/RequirementsDirectoryPage";
import { ScopeChangesPage } from "@/pages/ScopeChangesPage";
import { SettingsPage } from "@/pages/SettingsPage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: 1,
    },
  },
});

function ShellRoute({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <AppShell>{children}</AppShell>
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
