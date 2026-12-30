import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  ClipboardCopy,
  Download,
  FileDown,
  FileText,
  Printer,
  RefreshCw,
  Save,
} from "lucide-react";
import { toast } from "sonner";
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  Input,
  Select,
  Skeleton,
  Textarea,
} from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { triggerDownload } from "@/lib/utils";
import type { BriefSection, ChecklistItem } from "@/types";

export function ProjectBriefPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: projects = [], isLoading: loadingP } = useQuery({
    queryKey: ["projects"],
    queryFn: api.listProjects,
  });

  const selectedProjectId = searchParams.get("project") || projects[0]?.id || "";
  const [title, setTitle] = useState("");
  const [sections, setSections] = useState<BriefSection[]>([]);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const autoSaveTimer = useRef<number | null>(null);

  useEffect(() => {
    if (!searchParams.get("project") && projects[0]?.id) {
      setSearchParams({ project: projects[0].id }, { replace: true });
    }
  }, [projects, searchParams, setSearchParams]);

  const { data: brief, isLoading } = useQuery({
    queryKey: ["brief", selectedProjectId],
    queryFn: () => api.getBrief(selectedProjectId),
    enabled: !!selectedProjectId,
  });

  const loadedBriefKey = useRef<string>("");

  useEffect(() => {
    if (autoSaveTimer.current) {
      window.clearTimeout(autoSaveTimer.current);
      autoSaveTimer.current = null;
    }
    loadedBriefKey.current = "";
    setSaveState("idle");
    return () => {
      if (autoSaveTimer.current) {
        window.clearTimeout(autoSaveTimer.current);
        autoSaveTimer.current = null;
      }
    };
  }, [selectedProjectId]);

  useEffect(() => {
    if (!brief) return;
    const key = `${brief.id}:${brief.version_number}:${brief.last_generated_at}`;
    if (loadedBriefKey.current !== key) {
      loadedBriefKey.current = key;
      setTitle(brief.title);
      setSections(brief.sections || []);
      setChecklist(brief.checklist || []);
    }
  }, [brief]);

  const saveMut = useMutation({
    mutationFn: (payload: {
      projectId: string;
      title: string;
      sections: BriefSection[];
      checklist: ChecklistItem[];
    }) =>
      api.updateBrief(payload.projectId, {
        title: payload.title,
        sections: payload.sections,
        checklist: payload.checklist,
      }),
    onSuccess: (saved, vars) => {
      if (vars.projectId === selectedProjectId) {
        setSaveState("saved");
      }
      qc.setQueryData(["brief", vars.projectId], saved);
    },
    onError: () => {
      setSaveState("idle");
      toast.error("Failed to save brief changes.");
    },
  });

  const scheduleSave = (nextTitle: string, nextSections: BriefSection[], nextChecklist: ChecklistItem[]) => {
    const targetProjectId = selectedProjectId;
    if (!targetProjectId) return;
    setSaveState("saving");
    if (autoSaveTimer.current) window.clearTimeout(autoSaveTimer.current);
    autoSaveTimer.current = window.setTimeout(() => {
      saveMut.mutate({
        projectId: targetProjectId,
        title: nextTitle,
        sections: nextSections,
        checklist: nextChecklist,
      });
    }, 800);
  };

  const regenMut = useMutation({
    mutationFn: () => api.regenerateBrief(selectedProjectId),
    onSuccess: (b) => {
      setTitle(b.title);
      setSections(b.sections || []);
      setChecklist(b.checklist || []);
      qc.invalidateQueries({ queryKey: ["brief", selectedProjectId] });
      toast.success(`Brief regenerated from latest v${b.version_number} data.`);
    },
  });

  const handleExport = async (fmt: "md" | "pdf" | "docx" | "json") => {
    try {
      const { blob, filename } = await api.exportBrief(selectedProjectId, fmt);
      triggerDownload(blob, filename);
      toast.success(`Exported ${fmt.toUpperCase()} brief!`);
    } catch (e: any) {
      toast.error(e.message || `Export failed (${fmt})`);
    }
  };

  const handleCopy = async () => {
    const text =
      `# ${title}\n\n` +
      sections.map((s) => `## ${s.heading}\n${s.content}`).join("\n\n") +
      "\n\n## Deliverables Checklist\n" +
      checklist.map((c) => `- [${c.done ? "x" : " "}] ${c.req_code} ${c.text}`).join("\n");
    await navigator.clipboard.writeText(text);
    toast.success("Copied Markdown brief to clipboard!");
  };

  const updateSectionContent = (idx: number, content: string) => {
    const next = sections.map((s, i) => (i === idx ? { ...s, content, status: "edited" } : s));
    setSections(next);
    scheduleSave(title, next, checklist);
  };

  const toggleChecklist = (id: string) => {
    const next = checklist.map((c) => (c.id === id ? { ...c, done: !c.done } : c));
    setChecklist(next);
    scheduleSave(title, sections, next);
  };

  if (loadingP) return <Skeleton className="h-96 w-full" />;

  if (projects.length === 0) {
    return (
      <EmptyState
        icon={<FileText className="h-6 w-6" />}
        title="No project briefs yet"
        description="Analyze a client request to generate an editable, assumption-safe project brief."
        action={<Button onClick={() => navigate("/app/new")}>New Analysis</Button>}
      />
    );
  }

  const completedCount = checklist.filter((c) => c.done).length;

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="no-print flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Project Brief</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Editable specification with "To Be Confirmed" markers, deliverables checklist, and auto-save.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={selectedProjectId}
            onChange={(e) => setSearchParams({ project: e.target.value })}
            className="w-60"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.title}</option>
            ))}
          </Select>

          <span className="text-xs text-muted-foreground px-1">
            {saveState === "saving" ? "Saving…" : saveState === "saved" ? "✓ Auto-saved" : ""}
          </span>

          <Button size="sm" variant="outline" onClick={() => regenMut.mutate()} disabled={regenMut.isPending}>
            <RefreshCw className={`h-3.5 w-3.5 ${regenMut.isPending ? "animate-spin" : ""}`} /> Sync Latest
          </Button>
          <Button size="sm" variant="outline" onClick={handleCopy}>
            <ClipboardCopy className="h-3.5 w-3.5" /> Copy MD
          </Button>
          <Button size="sm" variant="outline" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" /> Print
          </Button>
          <Button size="sm" variant="outline" onClick={() => handleExport("md")}>
            <Download className="h-3.5 w-3.5" /> MD
          </Button>
          <Button size="sm" variant="outline" onClick={() => handleExport("docx")}>
            <FileDown className="h-3.5 w-3.5" /> DOCX
          </Button>
          <Button size="sm" onClick={() => handleExport("pdf")}>
            <FileDown className="h-3.5 w-3.5" /> Export PDF
          </Button>
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-[600px] w-full" />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Document Editor */}
          <Card className="print-container lg:col-span-8 shadow-sm">
            <CardContent className="p-6 sm:p-8 space-y-6">
              <div className="border-b border-border pb-4 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="blue">BriefReady Living Spec</Badge>
                  <Badge variant="outline">v{brief?.version_number || 1}</Badge>
                  <Badge variant="amber">Unknown details remain "To Be Confirmed"</Badge>
                </div>
                <Input
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    scheduleSave(e.target.value, sections, checklist);
                  }}
                  className="text-xl font-bold h-auto border-transparent px-0 focus-visible:ring-0 focus-visible:border-border"
                />
              </div>

              <div className="space-y-6">
                {sections.map((sec, idx) => (
                  <div key={sec.key} className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-sm font-bold uppercase tracking-wider text-primary">
                        {idx + 1}. {sec.heading}
                      </h2>
                      {sec.status === "tbc" && <Badge variant="amber">To Be Confirmed</Badge>}
                      {sec.status === "edited" && <Badge variant="green">Edited</Badge>}
                    </div>
                    <Textarea
                      value={sec.content}
                      onChange={(e) => updateSectionContent(idx, e.target.value)}
                      rows={Math.max(3, Math.min(12, sec.content.split("\n").length + 1))}
                      className="font-sans text-[13px] leading-relaxed bg-background/60"
                    />
                  </div>
                ))}
              </div>

              <div className="no-print flex justify-end pt-2">
                <Button
                  size="sm"
                  onClick={() => saveMut.mutate({ projectId: selectedProjectId, title, sections, checklist })}
                  disabled={saveMut.isPending}
                >
                  <Save className="h-3.5 w-3.5" /> Save Brief Now
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Deliverables Checklist Sidebar */}
          <div className="no-print space-y-4 lg:col-span-4">
            <Card className="sticky top-20">
              <CardContent className="p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-foreground">Deliverables Checklist</h3>
                    <p className="text-xs text-muted-foreground">
                      {completedCount} / {checklist.length} verified
                    </p>
                  </div>
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                </div>

                <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
                  {checklist.map((item) => (
                    <label
                      key={item.id}
                      className={`flex items-start gap-2.5 rounded-lg border p-2.5 cursor-pointer transition-colors ${
                        item.done ? "border-emerald-500/30 bg-emerald-500/5" : "border-border hover:bg-muted/50"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={item.done}
                        onChange={() => toggleChecklist(item.id)}
                        className="mt-0.5 rounded border-border"
                      />
                      <div className="min-w-0 flex-1 text-xs">
                        <div className={item.done ? "line-through text-muted-foreground" : "text-foreground font-medium"}>
                          {item.text}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-[10px] text-muted-foreground">
                          <span className="font-mono">{item.req_code}</span>
                          <span>•</span>
                          <span>{item.status}</span>
                        </div>
                      </div>
                    </label>
                  ))}
                </div>

                <div className="border-t border-border pt-3 flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" className="flex-1" onClick={() => handleExport("json")}>
                    JSON
                  </Button>
                  <Button variant="outline" size="sm" className="flex-1" onClick={() => handleExport("md")}>
                    Markdown
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
