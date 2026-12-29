import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileText,
  GitCompareArrows,
  HelpCircle,
  MessageSquareQuote,
  Radar,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/primitives";

const STEPS = [
  {
    icon: MessageSquareQuote,
    badge: "Step 1 of 6",
    title: "Paste Any Informal Client Request",
    body: "Drop in a WhatsApp message, email, or meeting note. BriefReady preserves the exact original wording — no silent rewriting, no lost context. External AI processing requires explicit consent.",
    tip: "Try the preloaded e-commerce clothing brand request for the fastest judge walkthrough.",
  },
  {
    icon: Sparkles,
    badge: "Step 2 of 6",
    title: "Evidence-Backed Extraction & Verification",
    body: "Each candidate requirement is classified as CONFIRMED, UNCLEAR, MISSING, or AI SUGGESTION. BriefReady's Evidence Engine checks every quote verbatim against the source text and flags any unsupported claim.",
    tip: "AI-generated suggestions are ALWAYS separated from confirmed client scope.",
  },
  {
    icon: Radar,
    badge: "Step 3 of 6",
    title: "Catch Ambiguity, Contradictions & Blockers",
    body: "Rule-based detectors flag subjective wording like 'modern', 'easy to use', and 'ASAP', detect conflicting instructions (e.g. guest checkout vs required login), and highlight critical missing decisions.",
    tip: "Click any requirement in the 3-column Intelligence Workspace to jump to its exact quote.",
  },
  {
    icon: HelpCircle,
    badge: "Step 4 of 6",
    title: "Smart Client Clarification Center",
    body: "BriefReady turns actual gaps into prioritized questions. Toggle Client-Friendly Mode to export simple, jargon-free questions that non-technical clients can answer quickly.",
    tip: "Use quick-select option chips or type custom client responses.",
  },
  {
    icon: GitCompareArrows,
    badge: "Step 5 of 6",
    title: "Live Reconciliation & Scope-Change Control",
    body: "When answers arrive, BriefReady reconciles requirements while preserving original quotes, logs a before/after diff, creates a new version, and recalculates readiness. Late client messages go to Scope Changes.",
    tip: "Critical Blocker Override prevents a high score from showing 'Ready' when a blocker stays open.",
  },
  {
    icon: FileText,
    badge: "Step 6 of 6",
    title: "Generate a Development-Ready Brief",
    body: "Export an editable 22-section brief with deliverables checklist, 'To Be Confirmed' markers, acceptance criteria, and risk mitigations in PDF, DOCX, Markdown, JSON, or print view.",
    tip: "Share with your client for written sign-off before development starts!",
  },
];

export function WalkthroughModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [step, setStep] = useState(0);
  const current = STEPS[step];
  const Icon = current.icon;

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.18 }}
            className="relative z-10 w-full max-w-lg rounded-2xl border border-border bg-card p-6 shadow-2xl"
          >
            <button
              onClick={onClose}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label="Close walkthrough"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mb-4 flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                  {current.badge}
                </span>
                <h2 className="text-lg font-bold tracking-tight text-foreground">{current.title}</h2>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-muted-foreground">{current.body}</p>

            <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-primary/20 bg-primary/5 p-3 text-xs text-foreground">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>{current.tip}</span>
            </div>

            <div className="mt-5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                {STEPS.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setStep(idx)}
                    className={`h-1.5 rounded-full transition-all ${
                      idx === step ? "w-6 bg-primary" : "w-1.5 bg-muted-foreground/30 hover:bg-muted-foreground/50"
                    }`}
                    aria-label={`Go to step ${idx + 1}`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>
                  <ArrowLeft className="h-3.5 w-3.5" /> Back
                </Button>
                {step < STEPS.length - 1 ? (
                  <Button size="sm" onClick={() => setStep((s) => s + 1)}>
                    Next <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                ) : (
                  <Button size="sm" onClick={onClose}>
                    <CheckCircle2 className="h-3.5 w-3.5" /> Got it
                  </Button>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
