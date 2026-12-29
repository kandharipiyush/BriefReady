import React from "react";
import { cn } from "@/lib/utils";
import type { AmbiguityFlag, Requirement } from "@/types";

interface EvidenceSpan {
  start: number;
  end: number;
  type: "CONFIRMED" | "UNCLEAR" | "AMBIGUITY";
  reqId?: string;
  label: string;
}

export function EvidenceHighlighter({
  sourceText,
  requirements,
  ambiguities,
  activeReqId,
  onSelectReq,
  showAmbiguities = true,
}: {
  sourceText: string;
  requirements: Requirement[];
  ambiguities: AmbiguityFlag[];
  activeReqId?: string | null;
  onSelectReq?: (reqId: string) => void;
  showAmbiguities?: boolean;
}) {
  if (!sourceText) {
    return <p className="text-sm italic text-muted-foreground">No source text recorded.</p>;
  }

  // If a requirement is actively selected, prioritize its exact span so it pops immediately
  const activeReq = activeReqId ? requirements.find((r) => r.id === activeReqId) : null;

  const spans: EvidenceSpan[] = [];
  if (activeReq && activeReq.evidence_verified && activeReq.evidence_start !== null && activeReq.evidence_end !== null) {
    spans.push({
      start: activeReq.evidence_start,
      end: activeReq.evidence_end,
      type: activeReq.status === "CONFIRMED" ? "CONFIRMED" : "UNCLEAR",
      reqId: activeReq.id,
      label: `${activeReq.req_code}: ${activeReq.title}`,
    });
  } else {
    // Otherwise highlight non-overlapping verified spans from requirements + ambiguity terms
    for (const r of requirements) {
      if (r.evidence_verified && r.evidence_start !== null && r.evidence_end !== null && r.evidence_end > r.evidence_start) {
        spans.push({
          start: r.evidence_start,
          end: r.evidence_end,
          type: r.status === "CONFIRMED" ? "CONFIRMED" : "UNCLEAR",
          reqId: r.id,
          label: `${r.req_code}: ${r.title}`,
        });
      }
    }
    if (showAmbiguities) {
      for (const a of ambiguities) {
        if (a.evidence_start !== null && a.evidence_end !== null && a.evidence_end > a.evidence_start) {
          spans.push({
            start: a.evidence_start,
            end: a.evidence_end,
            type: "AMBIGUITY",
            label: `Ambiguous term: "${a.term}"`,
          });
        }
      }
    }
  }

  // Sort shortest/ambiguity-last so highlights stay readable and non-overlapping
  spans.sort((a, b) => a.start - b.start || (a.end - a.start) - (b.end - b.start));
  const merged: EvidenceSpan[] = [];
  let cursor = 0;
  for (const s of spans) {
    if (s.start < cursor || s.end > sourceText.length) continue;
    merged.push(s);
    cursor = s.end;
  }

  const pieces: React.ReactNode[] = [];
  let pos = 0;
  merged.forEach((s, idx) => {
    if (s.start > pos) {
      pieces.push(<span key={`t-${idx}`}>{sourceText.slice(pos, s.start)}</span>);
    }
    const isActive = activeReqId && s.reqId === activeReqId;
    const style =
      s.type === "CONFIRMED"
        ? isActive
          ? "bg-emerald-300/80 dark:bg-emerald-500/40 ring-2 ring-emerald-500 text-emerald-950 dark:text-emerald-50"
          : "bg-emerald-500/15 hover:bg-emerald-500/25 border-b-2 border-emerald-500/60"
        : s.type === "UNCLEAR"
        ? isActive
          ? "bg-amber-300/80 dark:bg-amber-500/40 ring-2 ring-amber-500 text-amber-950 dark:text-amber-50"
          : "bg-amber-500/15 hover:bg-amber-500/25 border-b-2 border-amber-500/60"
        : "bg-amber-400/25 border-b-2 border-dashed border-amber-600/70";

    pieces.push(
      <mark
        key={`m-${idx}`}
        title={s.label}
        onClick={() => s.reqId && onSelectReq?.(s.reqId)}
        className={cn(
          "rounded-sm px-0.5 py-0 text-foreground transition-all",
          s.reqId ? "cursor-pointer" : "cursor-help",
          style
        )}
      >
        {sourceText.slice(s.start, s.end)}
      </mark>
    );
    pos = s.end;
  });

  if (pos < sourceText.length) {
    pieces.push(<span key="tail">{sourceText.slice(pos)}</span>);
  }

  return (
    <div className="whitespace-pre-wrap text-[14px] leading-[1.85] text-foreground/90">
      {pieces}
    </div>
  );
}
