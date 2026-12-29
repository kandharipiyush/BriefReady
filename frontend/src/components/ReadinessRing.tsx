import { AlertOctagon, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ReadinessBreakdown } from "@/types";

export function ReadinessRing({
  score,
  hasBlocker = false,
  size = 112,
  strokeWidth = 9,
  label,
}: {
  score: number;
  hasBlocker?: boolean;
  size?: number;
  strokeWidth?: number;
  label?: string;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const offset = circumference - (clamped / 100) * circumference;

  const color = hasBlocker
    ? "#EF4444"
    : clamped >= 80
    ? "#10B981"
    : clamped >= 50
    ? "#F59E0B"
    : "#EF4444";

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          className="text-muted/80"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 0.7s cubic-bezier(0.22, 1, 0.36, 1), stroke 0.3s ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-xl font-bold tracking-tight text-foreground">{Math.round(clamped)}%</span>
        <span className="text-[10px] font-medium text-muted-foreground">
          {label || (hasBlocker ? "Blocked" : clamped === 100 ? "No Gaps" : "Clarity")}
        </span>
      </div>
    </div>
  );
}

export function ReadinessPanel({ readiness }: { readiness: ReadinessBreakdown }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <ReadinessRing
          score={readiness.score}
          hasBlocker={readiness.has_critical_blocker}
          size={104}
        />
        <div className="flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold",
                readiness.has_critical_blocker
                  ? "bg-red-500/10 text-red-700 dark:text-red-400"
                  : readiness.score >= 80
                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                  : "bg-amber-500/10 text-amber-700 dark:text-amber-400"
              )}
            >
              {readiness.has_critical_blocker && <AlertOctagon className="h-3.5 w-3.5" />}
              {readiness.display_status}
            </span>
            <span className="text-xs text-muted-foreground">Band: {readiness.band}</span>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">{readiness.explanation}</p>
          <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px]">
            <span className="font-medium text-emerald-700 dark:text-emerald-400">
              {readiness.confirmed_count} Confirmed (×1)
            </span>
            <span className="font-medium text-amber-700 dark:text-amber-400">
              {readiness.unclear_count} Unclear (×0.5)
            </span>
            <span className="font-medium text-red-700 dark:text-red-400">
              {readiness.missing_count} Missing (×0)
            </span>
            <span className="font-medium text-purple-700 dark:text-purple-400">
              {readiness.ai_suggestion_count} AI Suggestions (excluded)
            </span>
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-start gap-2 rounded-lg bg-muted/60 px-3 py-2 text-[11px] text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
        <div>
          <span className="font-medium text-foreground">
            Calculation: {readiness.raw_weighted_score} / {readiness.total_weight} × 100 = {readiness.score}%
          </span>
          <span className="mx-1.5">•</span>
          <span>{readiness.threshold_note}</span>
          <span className="ml-1">Readiness is a clarity guide, not client sign-off.</span>
        </div>
      </div>
    </div>
  );
}
