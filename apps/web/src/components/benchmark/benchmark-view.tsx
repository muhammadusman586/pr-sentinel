"use client";

import type { BenchRunDTO } from "@pr-sentinel/shared";
import { BadgeDollarSignIcon, CrosshairIcon, FlaskConicalIcon, ScanSearchIcon, ShieldOffIcon } from "lucide-react";

import { AblationChart, CostChart, QualityTrendChart, configLabel } from "@/components/benchmark/benchmark-charts";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState, ErrorState } from "@/components/common/states";
import StatisticsWithStatus from "@/components/shadcn-studio/blocks/statistics-with-status";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, formatLatency, formatModel, formatPercent, formatUsd } from "@/lib/format";
import { useBenchRuns } from "@/lib/queries";
import { cn } from "@/lib/utils";

/** The headline run: best recall among self-check runs on the newest dataset (falls back to newest run). */
function headlineRun(runs: BenchRunDTO[]) {
  const dataset = runs[0].datasetVersion;
  const candidates = runs.filter((run) => run.datasetVersion === dataset && run.selfCheck);
  return candidates.sort((a, b) => b.recall - a.recall)[0] ?? runs[0];
}

export function BenchmarkView() {
  const runs = useBenchRuns();

  const header = (
    <PageHeader
      title="Benchmark"
      description="PR Sentinel replayed against real bug-fix commits (reversed so the PR introduces the bug) plus clean PRs to measure false positives."
    />
  );

  if (runs.isError) {
    return (
      <>
        {header}
        <Card>
          <ErrorState error={runs.error} onRetry={() => runs.refetch()} title="Could not load benchmark runs" />
        </Card>
      </>
    );
  }

  if (runs.data?.length === 0) {
    return (
      <>
        {header}
        <Card>
          <EmptyState
            icon={<FlaskConicalIcon />}
            title="No benchmark runs yet"
            description="Run `pnpm --filter bench run` to evaluate the reviewer on the dataset. Results show up here."
          />
        </Card>
      </>
    );
  }

  const best = runs.data ? headlineRun(runs.data) : undefined;

  return (
    <>
      {header}

      <section aria-label="Headline results" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {!best ? (
          Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-[140px] rounded-xl" />)
        ) : (
          <>
            <StatisticsWithStatus icon={<ScanSearchIcon />} title="Bugs caught (recall)" value={formatPercent(best.recall, 0)} status={best.recall >= 0.7 ? "within" : "observe"} label="Target" range="70%+" />
            <StatisticsWithStatus icon={<CrosshairIcon />} title="Precision" value={formatPercent(best.precision, 0)} status={best.precision >= 0.75 ? "within" : "observe"} label="Target" range="75%+" />
            <StatisticsWithStatus icon={<ShieldOffIcon />} title="False positives / clean PR" value={best.fpPerCleanPr.toFixed(1)} status={best.fpPerCleanPr <= 0.5 ? "within" : "exceed"} label="Limit" range="0.5" />
            <StatisticsWithStatus icon={<BadgeDollarSignIcon />} title="Avg cost per review" value={formatUsd(best.avgCostUsd)} status="unknown" label="Median time" range={formatLatency(best.p50LatencyMs)} />
          </>
        )}
      </section>
      {best && (
        <p className="text-muted-foreground -mt-2 text-xs">
          Headline config: <span className="text-foreground font-medium">{configLabel(best)}</span> on dataset {best.datasetVersion},
          run {formatDate(best.createdAt)}.
        </p>
      )}

      {runs.data ? (
        <>
          <QualityTrendChart runs={runs.data} />
          <div className="grid gap-6 lg:grid-cols-2">
            <AblationChart runs={runs.data} />
            <CostChart runs={runs.data} />
          </div>
        </>
      ) : (
        <>
          <Skeleton className="h-[360px] rounded-xl" />
          <div className="grid gap-6 lg:grid-cols-2">
            <Skeleton className="h-[360px] rounded-xl" />
            <Skeleton className="h-[360px] rounded-xl" />
          </div>
        </>
      )}

      <Card className="gap-0 overflow-hidden pb-0">
        <CardHeader className="border-b pb-4">
          <CardTitle>Run history</CardTitle>
          <CardDescription>Every evaluation of the reviewer, newest first</CardDescription>
        </CardHeader>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="text-muted-foreground h-11 pl-4">Run</TableHead>
              <TableHead className="text-muted-foreground">Model</TableHead>
              <TableHead className="text-muted-foreground">Self-check</TableHead>
              <TableHead className="text-muted-foreground text-right">Recall</TableHead>
              <TableHead className="text-muted-foreground text-right">Precision</TableHead>
              <TableHead className="text-muted-foreground text-right max-md:hidden">FP / clean PR</TableHead>
              <TableHead className="text-muted-foreground text-right max-md:hidden">Avg cost</TableHead>
              <TableHead className="text-muted-foreground pr-4 text-right max-lg:hidden">p50 latency</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!runs.data
              ? Array.from({ length: 5 }, (_, index) => (
                  <TableRow key={index}>
                    {Array.from({ length: 8 }, (_, cell) => (
                      <TableCell key={cell} className={cn(cell === 0 && "pl-4", cell > 4 && "max-md:hidden")}>
                        <Skeleton className="h-4 w-16" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              : runs.data.map((run) => (
                  <TableRow key={run.id} className={cn(run.id === best?.id && "bg-primary/5")}>
                    <TableCell className="pl-4">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs">{run.id}</span>
                        <Badge variant="outline" className="font-mono">{run.datasetVersion}</Badge>
                      </div>
                      <span className="text-muted-foreground text-xs">{formatDate(run.createdAt)}</span>
                    </TableCell>
                    <TableCell>{formatModel(run.model)}</TableCell>
                    <TableCell>
                      {run.selfCheck ? (
                        <Badge className="bg-primary/10 text-primary rounded-sm">On</Badge>
                      ) : (
                        <Badge variant="secondary" className="rounded-sm">Off</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">{formatPercent(run.recall, 0)}</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">{formatPercent(run.precision, 0)}</TableCell>
                    <TableCell className="text-right tabular-nums max-md:hidden">{run.fpPerCleanPr.toFixed(1)}</TableCell>
                    <TableCell className="text-right tabular-nums max-md:hidden">{formatUsd(run.avgCostUsd)}</TableCell>
                    <TableCell className="pr-4 text-right tabular-nums max-lg:hidden">{formatLatency(run.p50LatencyMs)}</TableCell>
                  </TableRow>
                ))}
          </TableBody>
        </Table>
      </Card>
    </>
  );
}
