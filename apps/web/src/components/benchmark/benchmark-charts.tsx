"use client";

import type { BenchRunDTO } from "@pr-sentinel/shared";
import { Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, XAxis, YAxis } from "recharts";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { formatModel, formatUsd } from "@/lib/format";

const pct = (value: number) => `${Math.round(value * 100)}%`;

export function configLabel(run: Pick<BenchRunDTO, "model" | "selfCheck">) {
  return `${formatModel(run.model).split(" ")[0]}${run.selfCheck ? " + self-check" : ""}`;
}

/** Most recent run of each (model, selfCheck) configuration on the latest dataset. */
export function latestPerConfig(runs: BenchRunDTO[]) {
  const dataset = runs[0]?.datasetVersion;
  const seen = new Map<string, BenchRunDTO>();
  for (const run of runs) {
    if (run.datasetVersion !== dataset) continue;
    const key = `${run.model}:${run.selfCheck}`;
    if (!seen.has(key)) seen.set(key, run);
  }
  return [...seen.values()].sort((a, b) => a.avgCostUsd - b.avgCostUsd || Number(a.selfCheck) - Number(b.selfCheck));
}

const trendConfig = {
  recall: { label: "Recall", color: "var(--chart-1)" },
  precision: { label: "Precision", color: "var(--chart-3)" },
} satisfies ChartConfig;

export function QualityTrendChart({ runs }: { runs: BenchRunDTO[] }) {
  const data = [...runs].reverse().map((run) => ({
    label: new Date(run.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    config: `${configLabel(run)} · ${run.datasetVersion}`,
    recall: run.recall,
    precision: run.precision,
  }));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Recall and precision across runs</CardTitle>
        <CardDescription>Every benchmark run, oldest to newest</CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={trendConfig} className="aspect-auto h-[260px] w-full">
          <LineChart data={data} margin={{ left: -8, right: 12, top: 8 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
            <YAxis domain={[0, 1]} tickFormatter={pct} tickLine={false} axisLine={false} width={52} />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.config}
                  formatter={(value, name) => (<><span className="text-muted-foreground capitalize">{String(name)}</span><span className="text-foreground ml-auto pl-3 font-mono font-medium tabular-nums">{pct(Number(value))}</span></>)}
                />
              }
            />
            <Line dataKey="recall" type="monotone" stroke="var(--color-recall)" strokeWidth={2} dot={{ r: 3 }} />
            <Line dataKey="precision" type="monotone" stroke="var(--color-precision)" strokeWidth={2} dot={{ r: 3 }} />
            <ChartLegend content={<ChartLegendContent />} />
          </LineChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}

export function AblationChart({ runs }: { runs: BenchRunDTO[] }) {
  const data = latestPerConfig(runs).map((run) => ({ config: configLabel(run), recall: run.recall, precision: run.precision }));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Ablation: model × self-check</CardTitle>
        <CardDescription>Latest run per configuration on dataset {runs[0]?.datasetVersion}</CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={trendConfig} className="aspect-auto h-[260px] w-full">
          <BarChart data={data} margin={{ left: -8, right: 8, top: 20 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="config" tickLine={false} axisLine={false} tickMargin={8} interval={0} fontSize={11} />
            <YAxis domain={[0, 1]} tickFormatter={pct} tickLine={false} axisLine={false} width={52} />
            <ChartTooltip cursor={false} content={<ChartTooltipContent formatter={(value, name) => (<><span className="text-muted-foreground capitalize">{String(name)}</span><span className="text-foreground ml-auto pl-3 font-mono font-medium tabular-nums">{pct(Number(value))}</span></>)} />} />
            <Bar dataKey="recall" fill="var(--color-recall)" radius={[4, 4, 0, 0]}>
              <LabelList dataKey="recall" position="top" formatter={(value: unknown) => pct(Number(value))} className="fill-foreground" fontSize={10} />
            </Bar>
            <Bar dataKey="precision" fill="var(--color-precision)" radius={[4, 4, 0, 0]}>
              <LabelList dataKey="precision" position="top" formatter={(value: unknown) => pct(Number(value))} className="fill-foreground" fontSize={10} />
            </Bar>
            <ChartLegend content={<ChartLegendContent />} />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}

const costConfig = {
  avgCostUsd: { label: "Avg cost / review", color: "var(--chart-2)" },
} satisfies ChartConfig;

export function CostChart({ runs }: { runs: BenchRunDTO[] }) {
  const data = latestPerConfig(runs).map((run) => ({ config: configLabel(run), avgCostUsd: run.avgCostUsd }));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Cost per review</CardTitle>
        <CardDescription>Average USD per PR, latest run per configuration</CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={costConfig} className="aspect-auto h-[260px] w-full">
          <BarChart data={data} layout="vertical" margin={{ left: 8, right: 56 }}>
            <CartesianGrid horizontal={false} />
            <YAxis dataKey="config" type="category" tickLine={false} axisLine={false} width={120} fontSize={11} />
            <XAxis type="number" hide />
            <ChartTooltip cursor={false} content={<ChartTooltipContent formatter={(value, name) => (<><span className="text-muted-foreground capitalize">{String(name)}</span><span className="text-foreground ml-auto pl-3 font-mono font-medium tabular-nums">{formatUsd(Number(value))}</span></>)} />} />
            <Bar dataKey="avgCostUsd" fill="var(--color-avgCostUsd)" radius={4}>
              <LabelList dataKey="avgCostUsd" position="right" formatter={(value: unknown) => formatUsd(Number(value))} className="fill-foreground" fontSize={11} />
            </Bar>
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
