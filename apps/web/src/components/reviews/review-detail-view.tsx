"use client";

import type { Severity } from "@pr-sentinel/shared";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowLeftIcon,
  BadgeDollarSignIcon,
  CpuIcon,
  ExternalLinkIcon,
  GitCommitHorizontalIcon,
  PartyPopperIcon,
  TimerIcon,
} from "lucide-react";

import { EmptyState, ErrorState } from "@/components/common/states";
import { SEVERITY_ORDER, StatusBadge } from "@/components/reviews/badges";
import { FindingCard } from "@/components/reviews/finding-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ApiError } from "@/lib/api";
import { formatDateTime, formatLatency, formatModel, formatUsd, shortSha } from "@/lib/format";
import { useFindingFeedback, useReview } from "@/lib/queries";

type SeverityFilter = Severity | "all";

function Meta({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="bg-primary/10 text-primary flex size-8 items-center justify-center rounded-md [&>svg]:size-4">{icon}</div>
      <div className="min-w-0">
        <p className="text-muted-foreground text-xs">{label}</p>
        <p className="truncate text-sm font-medium">{value}</p>
      </div>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading review">
      <Card>
        <CardContent className="space-y-4">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-8 w-3/4" />
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-10" />
            ))}
          </div>
        </CardContent>
      </Card>
      {Array.from({ length: 2 }, (_, index) => (
        <Skeleton key={index} className="h-64 rounded-xl" />
      ))}
    </div>
  );
}

export function ReviewDetailView({ id }: { id: string }) {
  const review = useReview(id);
  const feedback = useFindingFeedback(id);
  const [filter, setFilter] = useState<SeverityFilter>("all");

  const findings = useMemo(
    () =>
      [...(review.data?.findings ?? [])].sort(
        (a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity) || b.confidence - a.confidence,
      ),
    [review.data],
  );
  const counts = useMemo(
    () => Object.fromEntries(SEVERITY_ORDER.map((severity) => [severity, findings.filter((f) => f.severity === severity).length])),
    [findings],
  ) as Record<Severity, number>;
  const visible = filter === "all" ? findings : findings.filter((finding) => finding.severity === filter);

  const back = (
    <Button variant="ghost" size="sm" className="-ml-2" asChild>
      <Link href="/reviews">
        <ArrowLeftIcon /> All reviews
      </Link>
    </Button>
  );

  if (review.isPending) return <>{back}<DetailSkeleton /></>;

  if (review.isError) {
    const notFound = review.error instanceof ApiError && review.error.status === 404;
    return (
      <>
        {back}
        <Card>
          <ErrorState
            error={review.error}
            title={notFound ? "Review not found" : "Could not load review"}
            onRetry={notFound ? undefined : () => review.refetch()}
          />
        </Card>
      </>
    );
  }

  const data = review.data;
  const prUrl = `https://github.com/${data.repoFullName}/pull/${data.prNumber}`;

  return (
    <>
      {back}
      <Card>
        <CardContent className="space-y-5">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div className="min-w-0 space-y-2">
              <div className="text-muted-foreground flex flex-wrap items-center gap-2 text-sm">
                <span className="font-medium">{data.repoFullName}</span>
                <span className="font-mono">#{data.prNumber}</span>
                <StatusBadge status={data.status} />
              </div>
              <h1 className="text-xl font-semibold tracking-tight text-balance sm:text-2xl">{data.prTitle}</h1>
              <p className="text-muted-foreground text-sm">Reviewed {formatDateTime(data.createdAt)}</p>
            </div>
            <Button variant="outline" asChild className="shrink-0">
              <a href={prUrl} target="_blank" rel="noreferrer">
                Open on GitHub <ExternalLinkIcon />
              </a>
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-4 border-t pt-5 md:grid-cols-4">
            <Meta icon={<GitCommitHorizontalIcon />} label="Head commit" value={<span className="font-mono">{shortSha(data.headSha)}</span>} />
            <Meta icon={<CpuIcon />} label="Model" value={formatModel(data.model)} />
            <Meta icon={<BadgeDollarSignIcon />} label="Cost" value={data.costUsd ? formatUsd(data.costUsd) : "–"} />
            <Meta icon={<TimerIcon />} label="Latency" value={data.latencyMs ? formatLatency(data.latencyMs) : "–"} />
          </div>
        </CardContent>
      </Card>

      <section aria-labelledby="findings-heading" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 id="findings-heading" className="text-lg font-semibold">
            Findings <span className="text-muted-foreground font-normal">({findings.length})</span>
          </h2>
          {findings.length > 0 && (
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              value={filter}
              onValueChange={(value) => value && setFilter(value as SeverityFilter)}
              aria-label="Filter findings by severity"
              className="flex-wrap"
            >
              <ToggleGroupItem value="all" className="px-2.5">All</ToggleGroupItem>
              {SEVERITY_ORDER.map((severity) => (
                <ToggleGroupItem key={severity} value={severity} disabled={!counts[severity]} className="px-2.5 capitalize">
                  {severity} <span className="text-muted-foreground tabular-nums">{counts[severity]}</span>
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          )}
        </div>

        {findings.length === 0 ? (
          <Card>
            <EmptyState
              icon={<PartyPopperIcon />}
              title={data.status === "done" ? "No issues found" : "Review in progress"}
              description={
                data.status === "done"
                  ? "PR Sentinel did not find anything above this repository's confidence threshold."
                  : data.status === "failed"
                    ? "This review failed before producing findings. It will be retried automatically."
                    : "Findings will appear here when the review finishes."
              }
            />
          </Card>
        ) : (
          <div className="space-y-4">
            {visible.map((finding) => (
              <FindingCard
                key={finding.id}
                finding={finding}
                pending={feedback.isPending && feedback.variables?.findingId === finding.id}
                onFeedback={(value) => feedback.mutate({ findingId: finding.id, feedback: value })}
              />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
