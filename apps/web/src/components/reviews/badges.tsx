import type { Category, ReviewStatus, Severity } from "@pr-sentinel/shared";
import {
  BugIcon,
  CircleCheckIcon,
  CircleDashedIcon,
  CircleXIcon,
  GaugeIcon,
  LoaderCircleIcon,
  PaletteIcon,
  ShieldAlertIcon,
  ShuffleIcon,
  TriangleAlertIcon,
  type LucideIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const STATUS: Record<ReviewStatus, { label: string; icon: LucideIcon; className: string }> = {
  done: { label: "Done", icon: CircleCheckIcon, className: "bg-pass/10 text-pass" },
  running: { label: "Running", icon: LoaderCircleIcon, className: "bg-primary/10 text-primary" },
  queued: { label: "Queued", icon: CircleDashedIcon, className: "bg-muted text-muted-foreground" },
  failed: { label: "Failed", icon: CircleXIcon, className: "bg-fail/10 text-fail" },
};

export const REVIEW_STATUSES = Object.keys(STATUS) as ReviewStatus[];
export const statusLabel = (status: ReviewStatus) => STATUS[status].label;

export function StatusBadge({ status, className }: { status: ReviewStatus; className?: string }) {
  const { label, icon: Icon, className: tone } = STATUS[status];
  return (
    <Badge className={cn("rounded-sm px-1.5", tone, className)}>
      <Icon className={cn(status === "running" && "animate-spin")} aria-hidden="true" />
      {label}
    </Badge>
  );
}

const SEVERITY: Record<Severity, { label: string; className: string; dot: string }> = {
  critical: { label: "Critical", className: "bg-fail/15 text-fail border-fail/30", dot: "bg-fail" },
  high: { label: "High", className: "bg-warn/15 text-warn border-warn/30", dot: "bg-warn" },
  medium: { label: "Medium", className: "bg-warn/15 text-warn border-warn/30", dot: "bg-warn" },
  low: { label: "Low", className: "bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/25", dot: "bg-slate-400" },
};

export const SEVERITY_ORDER: Severity[] = ["critical", "high", "medium", "low"];

export function SeverityBadge({ severity, className }: { severity: Severity; className?: string }) {
  const { label, className: tone, dot } = SEVERITY[severity];
  return (
    <Badge variant="outline" className={cn("rounded-sm px-1.5 uppercase tracking-wide", tone, className)}>
      <span className={cn("size-1.5 rounded-full", dot)} aria-hidden="true" />
      {label}
    </Badge>
  );
}

const CATEGORY: Record<Category, { label: string; icon: LucideIcon }> = {
  bug: { label: "Bug", icon: BugIcon },
  security: { label: "Security", icon: ShieldAlertIcon },
  performance: { label: "Performance", icon: GaugeIcon },
  concurrency: { label: "Concurrency", icon: ShuffleIcon },
  "error-handling": { label: "Error handling", icon: TriangleAlertIcon },
  style: { label: "Style", icon: PaletteIcon },
};

export function CategoryBadge({ category, className }: { category: Category; className?: string }) {
  const { label, icon: Icon } = CATEGORY[category];
  return (
    <Badge variant="secondary" className={cn("rounded-sm px-1.5", className)}>
      <Icon aria-hidden="true" />
      {label}
    </Badge>
  );
}
