import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Select,
  Switch,
  Textarea,
} from "@/components/ui/primitives";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import { newAnalysisSchema } from "@/lib/validation";

type FormValues = z.infer<typeof newAnalysisSchema>;

const SAMPLES = [
  {
    label: "Clothing E-Commerce (Hackathon Demo)",
    title: "Modern E-Commerce Website for a Clothing Brand",
    client_name: "Aarav Mehta • Vela Apparel",
    project_type: "E-Commerce Web Application",
    source_channel: "WhatsApp Message",
    original_request:
      "Build a modern e-commerce website for my clothing brand. Customers should be able to browse products, add items to cart, and pay online. I also want an admin panel to manage products and orders. Make it easy to use and launch as soon as possible.",
  },
  {
    label: "Booking App w/ Contradiction",
    title: "Clinic Appointment & Telehealth Portal",
    client_name: "Dr. Kabir Patel",
    project_type: "Booking Platform",
    source_channel: "Email",
    original_request:
      "Please build a fast and secure clinic appointment portal. Patients should book with guest checkout without an account, and also they must log in to manage appointments. We want it complete ASAP with a low budget and native iOS and Android apps.",
  },
  {
    label: "B2B SaaS Dashboard",
    title: "Team Expense Approval SaaS",
    client_name: "Northstar Ops",
    project_type: "SaaS Web Application",
    source_channel: "Meeting Notes",
    original_request:
      "We need a clean, scalable web app where employees upload receipts and managers approve expenses. Send Slack notifications when an expense is rejected. Should be user-friendly and support exporting monthly CSV reports for accounting.",
  },
];

const PIPELINE_STAGES = [
  "Validating request & consent",
  "Extracting structured requirements",
  "Verifying evidence spans against source text",
  "Detecting vague wording & contradictions",
  "Generating prioritized clarification questions",
  "Calculating readiness score & saving brief",
];

export function NewAnalysisPage() {
  const { aiConfigured, aiModel, user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [stageIdx, setStageIdx] = useState(0);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(newAnalysisSchema),
    defaultValues: {
      title: "",
      client_name: "",
      project_type: "Web Application",
      source_channel: "WhatsApp Message",
      original_request: "",
      ai_consent_given: Boolean(user?.ai_consent_default && aiConfigured),
    },
  });

  const consent = watch("ai_consent_given");
  const reqText = watch("original_request") || "";

  const analyzeMut = useMutation({
    mutationFn: api.analyzeProject,
    onSuccess: (project) => {
      qc.invalidateQueries({ queryKey: ["projects"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(
        `Analysis complete! Found ${project.readiness.confirmed_count} Confirmed, ${project.readiness.unclear_count} Unclear, ${project.readiness.missing_count} Missing.`
      );
      navigate(`/app/projects/${project.id}`);
    },
    onError: (e: any) => {
      toast.error(e.message || "Analysis failed");
      setStageIdx(0);
    },
  });

  const onSubmit = (values: FormValues) => {
    setStageIdx(1);
    const timer = window.setInterval(() => {
      setStageIdx((prev) => (prev < PIPELINE_STAGES.length - 1 ? prev + 1 : prev));
    }, 350);
    analyzeMut.mutate(
      {
        title: values.title,
        client_name: values.client_name || "",
        project_type: values.project_type,
        source_channel: values.source_channel,
        original_request: values.original_request,
        ai_consent_given: values.ai_consent_given,
      },
      { onSettled: () => window.clearInterval(timer) }
    );
  };

  const applySample = (s: (typeof SAMPLES)[number]) => {
    setValue("title", s.title, { shouldValidate: true });
    setValue("client_name", s.client_name);
    setValue("project_type", s.project_type);
    setValue("source_channel", s.source_channel);
    setValue("original_request", s.original_request, { shouldValidate: true });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">New Project Analysis</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Paste any informal client message, email, or meeting note. BriefReady preserves original wording
          and validates every extracted requirement against verbatim source quotes.
        </p>
      </div>

      {/* Quick Samples */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground">Load sample request:</span>
        {SAMPLES.map((s) => (
          <button
            key={s.label}
            type="button"
            onClick={() => applySample(s)}
            className="rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-foreground hover:border-primary/40 hover:bg-primary/5 transition-colors"
          >
            {s.label}
          </button>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Request Intake</CardTitle>
          <CardDescription>
            Original wording will never be rewritten silently. Unknown details stay marked "To Be Confirmed."
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="title">Project Title *</Label>
                <Input id="title" placeholder="e.g., E-Commerce Website for Clothing Brand" {...register("title")} />
                {errors.title && <p className="text-xs text-destructive">{errors.title.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="client_name">Client Name / Company</Label>
                <Input id="client_name" placeholder="Optional" {...register("client_name")} />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="project_type">Project Type</Label>
                <Select id="project_type" {...register("project_type")}>
                  <option>E-Commerce Web Application</option>
                  <option>Web Application</option>
                  <option>SaaS Web Application</option>
                  <option>Booking Platform</option>
                  <option>Mobile App</option>
                  <option>Internal Dashboard / Tool</option>
                  <option>Marketing Website</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="source_channel">Source Channel</Label>
                <Select id="source_channel" {...register("source_channel")}>
                  <option>WhatsApp Message</option>
                  <option>Email</option>
                  <option>Meeting Notes</option>
                  <option>Slack / Discord Thread</option>
                  <option>Proposal / Brief Draft</option>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="original_request">Original Client Request *</Label>
                <span className="text-[11px] text-muted-foreground">{reqText.length} / 30,000 chars</span>
              </div>
              <Textarea
                id="original_request"
                rows={7}
                placeholder='Paste the exact message from your client (e.g. "Build a modern e-commerce website for my clothing brand...")'
                className="min-h-[160px] leading-relaxed"
                {...register("original_request")}
              />
              {errors.original_request && (
                <p className="text-xs text-destructive">{errors.original_request.message}</p>
              )}
            </div>

            {/* External AI Processing Disclosure & Consent */}
            <div className="rounded-xl border border-border bg-muted/40 p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-foreground">
                        External AI Processing Consent
                      </span>
                      <Badge variant={aiConfigured ? "purple" : "outline"}>
                        {aiConfigured ? `Gemini Ready (${aiModel})` : "Local Verified Rule Engine"}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                      {aiConfigured
                        ? "When enabled, your request text is sent strictly from the FastAPI backend to the configured Gemini API for structured extraction. API keys are never exposed to your browser. If turned off, BriefReady runs the local deterministic analyzer."
                        : "No external GEMINI_API_KEY is configured on this server right now. Analysis will run using BriefReady's local deterministic intelligence engine so no text leaves your machine. Set GEMINI_API_KEY in backend/.env to enable Gemini extraction."}
                    </p>
                  </div>
                </div>
                <Switch
                  checked={consent}
                  onCheckedChange={(v) => setValue("ai_consent_given", v)}
                  disabled={!aiConfigured}
                />
              </div>
            </div>

            {analyzeMut.isPending && (
              <div className="rounded-xl border border-primary/25 bg-primary/5 p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-primary">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Running BriefReady Intelligence Pipeline…
                </div>
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {PIPELINE_STAGES.map((stage, i) => (
                    <div
                      key={stage}
                      className={`flex items-center gap-2 text-xs ${
                        i <= stageIdx ? "text-foreground font-medium" : "text-muted-foreground"
                      }`}
                    >
                      <CheckCircle2
                        className={`h-3.5 w-3.5 ${
                          i < stageIdx ? "text-emerald-600" : i === stageIdx ? "text-primary animate-pulse" : "text-muted-foreground/40"
                        }`}
                      />
                      <span>{stage}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Evidence quotes validated server-side before saving
              </div>
              <Button type="submit" size="lg" disabled={analyzeMut.isPending}>
                <Sparkles className="h-4 w-4" />
                {analyzeMut.isPending ? "Analyzing…" : "Run Intelligence Analysis"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
