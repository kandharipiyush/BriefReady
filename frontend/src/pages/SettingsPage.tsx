import { useState } from "react";
import { Download, Lock, Save, ShieldCheck, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Label, Switch } from "@/components/ui/primitives";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import { triggerDownload } from "@/lib/utils";

export function SettingsPage() {
  const { user, refreshUser, aiConfigured, aiModel } = useAuth();
  const [fullName, setFullName] = useState(user?.full_name || "");
  const [role, setRole] = useState(user?.role || "");
  const [company, setCompany] = useState(user?.company || "");
  const [aiConsentDefault, setAiConsentDefault] = useState(Boolean(user?.ai_consent_default));
  const [retainRaw, setRetainRaw] = useState(Boolean(user?.retain_raw_requests));
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    try {
      setSaving(true);
      await api.updateSettings({
        full_name: fullName,
        role,
        company,
        ai_consent_default: aiConsentDefault,
        retain_raw_requests: retainRaw,
      });
      await refreshUser();
      toast.success("Settings saved.");
    } catch (e: any) {
      toast.error(e.message || "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const handleExportAll = async () => {
    try {
      const data = await api.exportAllData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      triggerDownload(blob, "briefready-workspace-export.json");
      toast.success("Workspace data exported!");
    } catch (e: any) {
      toast.error(e.message || "Export failed");
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Settings &amp; Privacy</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your profile, AI processing consent, raw request retention, and data exports.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Profile</CardTitle>
          <CardDescription>Displayed on workspace greetings and exported records.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Full Name</Label>
              <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input value={user?.email || ""} disabled />
            </div>
            <div className="space-y-1.5">
              <Label>Role</Label>
              <Input value={role} onChange={(e) => setRole(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Company / Team</Label>
              <Input value={company} onChange={(e) => setCompany(e.target.value)} />
            </div>
          </div>
          <Button onClick={handleSave} disabled={saving}>
            <Save className="h-4 w-4" /> {saving ? "Saving…" : "Save Changes"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Lock className="h-4 w-4 text-primary" /> Responsible AI &amp; Data Privacy
          </CardTitle>
          <CardDescription>
            External AI calls run strictly on the backend — API keys are never sent to the browser.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-muted/30 p-4">
            <div className="flex items-center gap-3">
              <Sparkles className="h-5 w-5 text-purple-600" />
              <div>
                <div className="text-sm font-semibold text-foreground">Backend AI Engine Status</div>
                <p className="text-xs text-muted-foreground">
                  {aiConfigured
                    ? `Google Gemini API configured (${aiModel}).`
                    : "GEMINI_API_KEY not set — running local deterministic rule engine."}
                </p>
              </div>
            </div>
            <Badge variant={aiConfigured ? "purple" : "outline"}>
              {aiConfigured ? "Gemini Connected" : "Local Mode"}
            </Badge>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-foreground">Default AI Consent</div>
              <p className="text-xs text-muted-foreground">
                Pre-select external AI processing consent on New Analysis (only when server key is active).
              </p>
            </div>
            <Switch checked={aiConsentDefault} onCheckedChange={setAiConsentDefault} />
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-foreground">Retain Original Raw Request Text</div>
              <p className="text-xs text-muted-foreground">
                If turned off, new projects omit full raw request storage and retain only structured quotes.
              </p>
            </div>
            <Switch checked={retainRaw} onCheckedChange={setRetainRaw} />
          </div>

          <div className="rounded-lg bg-emerald-500/5 border border-emerald-500/20 p-3 flex items-start gap-2 text-xs text-emerald-800 dark:text-emerald-300">
            <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              BriefReady never trains models on your client data, validates evidence quotes verbatim, and preserves human review for every requirement.
            </span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Export Your Data</CardTitle>
          <CardDescription>Download a complete JSON archive of your projects, requirements, and clarifications.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" onClick={handleExportAll}>
            <Download className="h-4 w-4" /> Export All Workspace Data (JSON)
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
