import { AlertTriangle, CheckCircle2, HelpCircle, ShieldAlert, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/primitives";
import type { PriorityLevel, ReqStatus, RiskLevel } from "@/types";

export function ReqStatusBadge({ status, compact = false }: { status: ReqStatus | string; compact?: boolean }) {
  if (status === "CONFIRMED") {
    return (
      <Badge variant="green">
        <CheckCircle2 className="h-3 w-3" />
        {compact ? "Confirmed" : "CONFIRMED"}
      </Badge>
    );
  }
  if (status === "UNCLEAR") {
    return (
      <Badge variant="amber">
        <HelpCircle className="h-3 w-3" />
        {compact ? "Unclear" : "UNCLEAR"}
      </Badge>
    );
  }
  if (status === "MISSING") {
    return (
      <Badge variant="red">
        <AlertTriangle className="h-3 w-3" />
        {compact ? "Missing" : "MISSING"}
      </Badge>
    );
  }
  return (
    <Badge variant="purple">
      <Sparkles className="h-3 w-3" />
      {compact ? "AI Suggestion" : "AI SUGGESTION"}
    </Badge>
  );
}

export function PriorityBadge({ priority }: { priority: PriorityLevel | string }) {
  const variant =
    priority === "Critical" ? "red" : priority === "High" ? "amber" : priority === "Medium" ? "blue" : "outline";
  return <Badge variant={variant}>{priority}</Badge>;
}

export function RiskBadge({ level }: { level: RiskLevel | string }) {
  const variant =
    level === "Critical" ? "red" : level === "High" ? "amber" : level === "Medium" ? "blue" : "green";
  return (
    <Badge variant={variant}>
      {(level === "Critical" || level === "High") && <ShieldAlert className="h-3 w-3" />}
      {level} Risk
    </Badge>
  );
}
