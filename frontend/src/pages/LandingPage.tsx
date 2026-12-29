import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  FileText,
  Gauge,
  GitCompareArrows,
  HelpCircle,
  Lock,
  MessageSquareQuote,
  Moon,
  Radar,
  ShieldCheck,
  Sparkles,
  Sun,
} from "lucide-react";
import { toast } from "sonner";
import { Logo } from "@/components/Logo";
import { ReadinessRing } from "@/components/ReadinessRing";
import { Button, Badge } from "@/components/ui/primitives";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";

const HERO_REQUEST =
  "Build a modern e-commerce website for my clothing brand. Customers should be able to browse products, add items to cart, and pay online. I also want an admin panel to manage products and orders. Make it easy to use and launch as soon as possible.";

const HERO_ITEMS = [
  {
    id: "h1",
    code: "REQ-002",
    title: "Product Catalog & Browsing",
    status: "CONFIRMED" as const,
    quote: "browse products",
    note: "Exact verbatim evidence verified in source text.",
  },
  {
    id: "h2",
    code: "REQ-003",
    title: "Shopping Cart Functionality",
    status: "CONFIRMED" as const,
    quote: "add items to cart",
    note: "Exact verbatim evidence verified in source text.",
  },
  {
    id: "h3",
    code: "REQ-004",
    title: "Online Payment Support",
    status: "CONFIRMED" as const,
    quote: "pay online",
    note: "Stated explicitly, but gateway provider is still missing.",
  },
  {
    id: "h4",
    code: "REQ-008",
    title: "Meaning of 'Modern' Design",
    status: "UNCLEAR" as const,
    quote: "modern",
    note: "Ambiguous term — needs style guide or 2–3 reference stores.",
  },
  {
    id: "h5",
    code: "REQ-010",
    title: "Expected Launch Window",
    status: "UNCLEAR" as const,
    quote: "launch as soon as possible",
    note: "Critical blocker — 'ASAP' cannot be scheduled without a date.",
  },
  {
    id: "h6",
    code: "REQ-013",
    title: "Payment Provider Selection",
    status: "MISSING" as const,
    quote: "",
    note: "No gateway (Razorpay, Stripe, PayPal), currency, or tax rules stated.",
  },
  {
    id: "h7",
    code: "REQ-015",
    title: "Inventory & Stock Tracking",
    status: "MISSING" as const,
    quote: "",
    note: "Missing variant stock counts and out-of-stock handling.",
  },
];

function renderHeroQuoteHighlight(text: string, quote: string, status: string) {
  if (!quote) return text;
  const idx = text.toLowerCase().indexOf(quote.toLowerCase());
  if (idx === -1) return text;
  const cls =
    status === "CONFIRMED"
      ? "bg-emerald-300/80 dark:bg-emerald-500/40 ring-2 ring-emerald-500 text-emerald-950 dark:text-emerald-50"
      : "bg-amber-300/80 dark:bg-amber-500/40 ring-2 ring-amber-500 text-amber-950 dark:text-amber-50";
  return (
    <>
      {text.slice(0, idx)}
      <mark className={`rounded px-1 py-0.5 transition-all ${cls}`}>
        {text.slice(idx, idx + quote.length)}
      </mark>
      {text.slice(idx + quote.length)}
    </>
  );
}

const WORKFLOW_STEPS = [
  { icon: MessageSquareQuote, title: "Request Intake", desc: "Paste WhatsApp, email, or meeting notes verbatim." },
  { icon: Sparkles, title: "AI Extraction", desc: "Extract features, roles, constraints, and dates." },
  { icon: ShieldCheck, title: "Evidence Verification", desc: "Match every quote to exact source wording." },
  { icon: Radar, title: "Gap & Risk Analysis", desc: "Flag vague phrases, conflicts, and blockers." },
  { icon: HelpCircle, title: "Smart Questions", desc: "Prioritize client-friendly clarifications." },
  { icon: GitCompareArrows, title: "Reconcile & Version", desc: "Merge answers with before/after diff tracking." },
  { icon: Gauge, title: "Readiness Gate", desc: "Weighted clarity score + critical blocker override." },
  { icon: FileText, title: "Verified Brief", desc: "Editable spec, checklist, PDF & DOCX export." },
];

export function LandingPage() {
  const { loginDemo, user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [selectedId, setSelectedId] = useState("h1");
  const [demoLoading, setDemoLoading] = useState(false);

  const selected = HERO_ITEMS.find((h) => h.id === selectedId) || HERO_ITEMS[0];

  const handleExploreDemo = async () => {
    try {
      setDemoLoading(true);
      await loginDemo();
      toast.success("Demo workspace loaded! Explore the clothing brand e-commerce brief.");
      navigate("/app");
    } catch (e: any) {
      toast.error(e.message || "Could not start demo. Is the backend running?");
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/">
            <Logo showTagline />
          </Link>
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-muted-foreground">
            <a href="#problem" className="hover:text-foreground transition-colors">Problem</a>
            <a href="#workflow" className="hover:text-foreground transition-colors">How It Works</a>
            <a href="#evidence" className="hover:text-foreground transition-colors">Evidence Engine</a>
            <a href="#comparison" className="hover:text-foreground transition-colors">Comparison</a>
            <a href="#responsible-ai" className="hover:text-foreground transition-colors">Responsible AI</a>
          </nav>
          <div className="flex items-center gap-2.5">
            <button
              onClick={toggleTheme}
              className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            {user ? (
              <Button size="sm" onClick={() => navigate("/app")}>
                Open Workspace <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <>
                <Link to="/login" className="hidden sm:inline-block">
                  <Button variant="ghost" size="sm">Sign in</Button>
                </Link>
                <Button size="sm" variant="navy" onClick={handleExploreDemo} disabled={demoLoading}>
                  {demoLoading ? "Loading…" : "Explore Demo"}
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* 1. Hero Section */}
      <section className="relative overflow-hidden border-b border-border/60">
        <div className="mx-auto max-w-7xl px-4 pb-16 pt-14 sm:px-6 lg:px-8 lg:pb-24 lg:pt-20">
          <div className="mx-auto max-w-3xl text-center">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3.5 py-1 text-xs font-medium text-primary"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Evidence-Driven Requirements Intelligence & Scope Assurance
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.05 }}
              className="text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl lg:text-6xl leading-[1.1]"
            >
              Stop Guessing What Your Client Actually Wants.
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.1 }}
              className="mt-5 text-base sm:text-lg text-muted-foreground leading-relaxed"
            >
              Turn vague project requests into evidence-backed requirements, intelligent clarification questions,
              and development-ready briefs — before scope creep begins.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.15 }}
              className="mt-8 flex flex-wrap items-center justify-center gap-3"
            >
              <Button size="lg" onClick={() => navigate(user ? "/app/new" : "/register")}>
                Analyze a Project <ArrowRight className="h-4 w-4" />
              </Button>
              <Button size="lg" variant="outline" onClick={handleExploreDemo} disabled={demoLoading}>
                <Eye className="h-4 w-4" />
                {demoLoading ? "Launching Demo…" : "Explore the Demo"}
              </Button>
            </motion.div>
            <p className="mt-3 text-xs text-muted-foreground">
              Interactive demo preloaded with real clothing e-commerce case study • No API key needed to test
            </p>
          </div>

          {/* Interactive Hero Product Preview */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.22 }}
            className="mx-auto mt-12 max-w-6xl overflow-hidden rounded-2xl border border-border bg-card shadow-xl shadow-slate-900/5 dark:shadow-black/30"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/50 px-5 py-3">
              <div className="flex items-center gap-2.5">
                <div className="flex gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-400/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                </div>
                <span className="ml-2 text-xs font-semibold text-foreground">
                  BriefReady — Requirement Intelligence Preview
                </span>
                <Badge variant="blue">Interactive • Click any item</Badge>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-medium">
                <span className="text-emerald-700 dark:text-emerald-400">7 Confirmed</span>
                <span className="text-muted-foreground">•</span>
                <span className="text-amber-700 dark:text-amber-400">5 Unclear</span>
                <span className="text-muted-foreground">•</span>
                <span className="text-red-700 dark:text-red-400">7 Missing</span>
              </div>
            </div>

            <div className="grid lg:grid-cols-12">
              {/* Left: Original Client Request */}
              <div className="border-b border-border p-5 lg:col-span-5 lg:border-b-0 lg:border-r bg-muted/20">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Original Client Request (WhatsApp)
                  </span>
                  <Badge variant="outline">Verbatim Source</Badge>
                </div>
                <p className="rounded-xl border border-border bg-background p-4 text-[14px] leading-[1.85] text-foreground">
                  "{renderHeroQuoteHighlight(HERO_REQUEST, selected.quote, selected.status)}"
                </p>

                <div className="mt-4 rounded-xl border border-border bg-background p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-foreground">
                      {selected.code} — {selected.title}
                    </span>
                    <Badge
                      variant={
                        selected.status === "CONFIRMED"
                          ? "green"
                          : selected.status === "UNCLEAR"
                          ? "amber"
                          : "red"
                      }
                    >
                      {selected.status}
                    </Badge>
                  </div>
                  <p className="mt-1.5 text-xs text-muted-foreground">{selected.note}</p>
                  {selected.status === "MISSING" && (
                    <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-red-700 dark:text-red-400">
                      <AlertOctagon className="h-3.5 w-3.5" />
                      No supporting wording exists in the original message
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center gap-4 rounded-xl border border-red-500/20 bg-red-500/5 p-3">
                  <ReadinessRing score={50} hasBlocker size={68} strokeWidth={7} />
                  <div>
                    <div className="text-xs font-semibold text-red-700 dark:text-red-400">
                      Blocked — Critical Decision Open
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      Critical blocker override active: payment provider, launch date & acceptance criteria missing.
                    </p>
                  </div>
                </div>
              </div>

              {/* Right: Extracted Requirements Intelligence */}
              <div className="p-5 lg:col-span-7">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Evidence-Linked Requirement Intelligence
                  </span>
                  <span className="text-[11px] text-muted-foreground">Select to trace quote →</span>
                </div>
                <div className="space-y-2">
                  {HERO_ITEMS.map((item) => {
                    const active = item.id === selectedId;
                    return (
                      <button
                        key={item.id}
                        onClick={() => setSelectedId(item.id)}
                        className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all ${
                          active
                            ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                            : "border-border bg-background hover:bg-muted/60"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {item.status === "CONFIRMED" ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                          ) : item.status === "UNCLEAR" ? (
                            <HelpCircle className="h-4 w-4 shrink-0 text-amber-600" />
                          ) : (
                            <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[10px] font-medium text-muted-foreground">
                                {item.code}
                              </span>
                              <span className="truncate text-sm font-medium text-foreground">
                                {item.title}
                              </span>
                            </div>
                            <p className="truncate text-[11px] text-muted-foreground">
                              {item.quote ? `Evidence: "${item.quote}"` : "No source quote — marked To Be Confirmed"}
                            </p>
                          </div>
                        </div>
                        <Badge
                          variant={
                            item.status === "CONFIRMED"
                              ? "green"
                              : item.status === "UNCLEAR"
                              ? "amber"
                              : "red"
                          }
                        >
                          {item.status}
                        </Badge>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 2. The Problem */}
      <section id="problem" className="py-20 bg-muted/30 border-b border-border/60">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <Badge variant="amber">The Problem</Badge>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-foreground">
              Generic AI summaries hide uncertainty. BriefReady exposes it.
            </h2>
            <p className="mt-3 text-muted-foreground leading-relaxed">
              Projects start in WhatsApp threads, quick calls, and informal emails. When developers fill in
              missing details with unspoken assumptions, misunderstandings become scope creep, delays, and rework.
            </p>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {[
              {
                title: "Vague Requests Look 'Clear'",
                desc: "Phrases like 'modern design', 'easy to use', and 'launch ASAP' mask dozens of unspoken expectations and budget risks.",
                stat: "Ambiguity",
              },
              {
                title: "AI Summaries Hallucinate Scope",
                desc: "A polished chat summary makes unconfirmed guesses read like client-approved facts without linking back to actual wording.",
                stat: "Traceability",
              },
              {
                title: "Missing Decisions Surface Too Late",
                desc: "Discovering missing payment providers, variant schemas, or refund policies mid-sprint causes costly rework.",
                stat: "Scope Creep",
              },
            ].map((c) => (
              <div key={c.title} className="rounded-xl border border-border bg-card p-6">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">{c.stat}</span>
                <h3 className="mt-2 text-lg font-semibold text-foreground">{c.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{c.desc}</p>
              </div>
            ))}
          </div>
          <p className="mt-6 text-xs text-muted-foreground">
            Research motivation: Requirements-engineering literature highlights ambiguity, incompleteness, inconsistency,
            and traceability gaps as recurring project risks (e.g., Harness 2025 survey notes 25% reporting missing
            acceptance criteria and 54% reporting scope creep &gt;20% in recent sprints — separate survey items, used as problem context).
          </p>
        </div>
      </section>

      {/* 3. How BriefReady Works */}
      <section id="workflow" className="py-20 border-b border-border/60">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <Badge variant="blue">End-to-End Workflow</Badge>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-foreground">
              The Iterative Requirement Intelligence Loop
            </h2>
            <p className="mt-3 text-muted-foreground">
              Not a one-shot prompt wrapper — a closed-loop assurance workflow that evolves as client answers arrive.
            </p>
          </div>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((s, idx) => {
              const Icon = s.icon;
              return (
                <div key={s.title} className="relative rounded-xl border border-border bg-card p-5">
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-mono text-xs font-semibold text-muted-foreground">0{idx + 1}</span>
                  </div>
                  <h3 className="mt-4 text-sm font-semibold text-foreground">{s.title}</h3>
                  <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">{s.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4–8. Core Differentiators Grid */}
      <section id="evidence" className="py-20 bg-muted/30 border-b border-border/60">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: ShieldCheck,
                badge: "Evidence Engine",
                title: "Every Confirmed Item Links to Source Text",
                desc: "Our backend Evidence Validator verifies every quote verbatim against the client's original text. Unsupported claims are flagged and downgraded instead of silently accepted.",
                color: "text-emerald-600",
              },
              {
                icon: Sparkles,
                badge: "Requirement Intelligence",
                title: "Four Strict Status Classifications",
                desc: "Confirmed (explicit evidence), Unclear (ambiguous phrasing), Missing (omitted decision), and AI Suggestion (kept strictly separate and excluded from readiness score).",
                color: "text-purple-600",
              },
              {
                icon: HelpCircle,
                badge: "Smart Clarification",
                title: "Client-Friendly Questionnaires",
                desc: "Generates prioritized questions from actual gaps, with a one-click jargon-free client mode, suggested answer options, and Markdown export.",
                color: "text-blue-600",
              },
              {
                icon: GitCompareArrows,
                badge: "Scope-Change Detection",
                title: "Protect Scope After Baseline Approval",
                desc: "Paste any late WhatsApp or email update. BriefReady compares it to your current brief, flags additions/removals/deadline shifts, and suggests timeline and risk impacts.",
                color: "text-amber-600",
              },
              {
                icon: Gauge,
                badge: "Readiness Engine",
                title: "Weighted Clarity + Critical Blocker Override",
                desc: "Confirmed = 1, Unclear = 0.5, Missing = 0. Even a 90% score will never display 'Ready' while a critical blocker remains unresolved.",
                color: "text-red-600",
              },
              {
                icon: FileText,
                badge: "Living Briefs",
                title: "Assumption-Safe 22-Section Spec",
                desc: "Unknown details remain marked 'To Be Confirmed.' Edit inline with auto-save, check off deliverables, track versions, and export to PDF, DOCX, Markdown, or JSON.",
                color: "text-primary",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="rounded-xl border border-border bg-card p-6 flex flex-col">
                  <div className="flex items-center gap-2.5">
                    <Icon className={`h-5 w-5 ${item.color}`} />
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {item.badge}
                    </span>
                  </div>
                  <h3 className="mt-3 text-base font-semibold text-foreground">{item.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 9. Qualitative Comparison */}
      <section id="comparison" className="py-20 border-b border-border/60">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <Badge variant="outline">Positioning</Badge>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-foreground">
              Built specifically for evidence-driven clarity
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Qualitative concept comparison — not a benchmark of named competitor products.
            </p>
          </div>
          <div className="mt-10 overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="p-4">Approach</th>
                  <th className="p-4">Evidence-Linked</th>
                  <th className="p-4">Clarification Loop</th>
                  <th className="p-4">Scope-Change Control</th>
                  <th className="p-4">Freelancer-Friendly</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                <tr>
                  <td className="p-4 font-medium">Generic AI Chat</td>
                  <td className="p-4 text-muted-foreground">Not guaranteed</td>
                  <td className="p-4 text-muted-foreground">User-managed</td>
                  <td className="p-4 text-muted-foreground">Prompt-dependent</td>
                  <td className="p-4 text-muted-foreground">Manual</td>
                </tr>
                <tr>
                  <td className="p-4 font-medium">Document Templates</td>
                  <td className="p-4 text-muted-foreground">Manual</td>
                  <td className="p-4 text-muted-foreground">Outside template</td>
                  <td className="p-4 text-muted-foreground">Manual tracking</td>
                  <td className="p-4 text-muted-foreground">Simple</td>
                </tr>
                <tr>
                  <td className="p-4 font-medium">Enterprise ALM Suites</td>
                  <td className="p-4 text-muted-foreground">Process-dependent</td>
                  <td className="p-4 text-muted-foreground">Complex setup</td>
                  <td className="p-4 text-muted-foreground">Formal workflows</td>
                  <td className="p-4 text-muted-foreground">Heavyweight</td>
                </tr>
                <tr className="bg-primary/5">
                  <td className="p-4 font-bold text-primary">BriefReady</td>
                  <td className="p-4 font-medium text-emerald-700 dark:text-emerald-400">Core verified engine</td>
                  <td className="p-4 font-medium text-emerald-700 dark:text-emerald-400">Built-in reconciliation</td>
                  <td className="p-4 font-medium text-emerald-700 dark:text-emerald-400">Diff + impact review</td>
                  <td className="p-4 font-medium text-emerald-700 dark:text-emerald-400">Lightweight SaaS</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 10. Privacy & Responsible AI */}
      <section id="responsible-ai" className="py-20 bg-muted/30 border-b border-border/60">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-2 items-center">
            <div>
              <Badge variant="green">
                <Lock className="h-3 w-3" /> Responsible AI & Privacy
              </Badge>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-foreground">
                Humans stay in control of every requirement.
              </h2>
              <p className="mt-3 text-muted-foreground leading-relaxed">
                BriefReady is intentionally honest about AI uncertainty. It never silently turns suggestions
                into client-approved requirements, never exposes API keys to the browser, and always discloses
                external AI processing before sending text.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { t: "Server-Side AI Keys", d: "Gemini API runs strictly through the FastAPI backend." },
                { t: "Consent & Disclosure", d: "Explicit toggle before sending client text to external AI." },
                { t: "Retention & Deletion", d: "One-click raw request redaction, data export, and project delete." },
                { t: "Evidence Validation", d: "Unverified or fabricated quotes are automatically flagged." },
              ].map((p) => (
                <div key={p.t} className="rounded-xl border border-border bg-card p-4">
                  <div className="text-sm font-semibold text-foreground">{p.t}</div>
                  <p className="mt-1 text-xs text-muted-foreground">{p.d}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 11. Final CTA */}
      <section className="py-20">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <div className="rounded-2xl bg-[#0B162C] px-8 py-14 text-white shadow-xl">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              From vague requests to verified scope — in minutes.
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-sm text-slate-300 sm:text-base">
              Launch the preloaded demo workspace to inspect evidence tracing, answer client questions,
              run live reconciliation, and export a real project brief.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Button
                size="lg"
                className="bg-blue-600 text-white hover:bg-blue-500"
                onClick={handleExploreDemo}
                disabled={demoLoading}
              >
                Explore the Interactive Demo <ArrowRight className="h-4 w-4" />
              </Button>
              <Link to="/register">
                <Button size="lg" variant="outline" className="border-white/25 bg-transparent text-white hover:bg-white/10">
                  Create Free Account
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 12. Footer */}
      <footer className="border-t border-border py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 lg:px-8">
          <Logo showTagline />
          <p className="text-xs text-muted-foreground text-center">
            Built for We Code Coders Hackathon • Team: The Fantastic Four (Piyush Kandhari, James Lijo, Sahil Mirchandani, Zaid Mulla)
          </p>
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <Link to="/login" className="hover:text-foreground">Sign in</Link>
            <Link to="/register" className="hover:text-foreground">Get Started</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
