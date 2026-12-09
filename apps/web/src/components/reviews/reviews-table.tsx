"use client";

import type { ReviewSummaryDTO } from "@pr-sentinel/shared";
import { GitPullRequestIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { EmptyState } from "@/components/common/states";
import { StatusBadge } from "@/components/reviews/badges";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatLatency, formatModel, formatRelative, formatUsd } from "@/lib/format";

type ReviewsTableProps = {
  reviews: ReviewSummaryDTO[] | undefined;
  isLoading?: boolean;
  skeletonRows?: number;
  emptyTitle?: string;
  emptyDescription?: string;
};

export function ReviewsTable({
  reviews,
  isLoading,
  skeletonRows = 5,
  emptyTitle = "No reviews yet",
  emptyDescription = "Open a pull request on an enabled repository and PR Sentinel will review it within a minute.",
}: ReviewsTableProps) {
  const router = useRouter();

  if (!isLoading && reviews?.length === 0) {
    return <EmptyState icon={<GitPullRequestIcon />} title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="text-muted-foreground h-11 pl-4">Pull request</TableHead>
          <TableHead className="text-muted-foreground">Status</TableHead>
          <TableHead className="text-muted-foreground text-right">Findings</TableHead>
          <TableHead className="text-muted-foreground max-md:hidden">Model</TableHead>
          <TableHead className="text-muted-foreground text-right max-md:hidden">Cost</TableHead>
          <TableHead className="text-muted-foreground text-right max-lg:hidden">Latency</TableHead>
          <TableHead className="text-muted-foreground pr-4 text-right">Created</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {isLoading || !reviews
          ? Array.from({ length: skeletonRows }, (_, index) => (
              <TableRow key={index}>
                <TableCell className="pl-4">
                  <Skeleton className="mb-1.5 h-4 w-56" />
                  <Skeleton className="h-3 w-32" />
                </TableCell>
                <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                <TableCell><Skeleton className="ml-auto h-4 w-6" /></TableCell>
                <TableCell className="max-md:hidden"><Skeleton className="h-4 w-20" /></TableCell>
                <TableCell className="max-md:hidden"><Skeleton className="ml-auto h-4 w-12" /></TableCell>
                <TableCell className="max-lg:hidden"><Skeleton className="ml-auto h-4 w-12" /></TableCell>
                <TableCell className="pr-4"><Skeleton className="ml-auto h-4 w-16" /></TableCell>
              </TableRow>
            ))
          : reviews.map((review) => (
              <TableRow
                key={review.id}
                className="cursor-pointer"
                onClick={() => router.push(`/reviews/${review.id}`)}
              >
                <TableCell className="max-w-[22rem] pl-4">
                  <Link
                    href={`/reviews/${review.id}`}
                    className="hover:text-primary block truncate font-medium focus-visible:underline focus-visible:outline-none"
                    onClick={(event) => event.stopPropagation()}
                  >
                    {review.prTitle}
                  </Link>
                  <span className="text-muted-foreground block truncate text-xs">
                    {review.repoFullName} <span className="font-mono">#{review.prNumber}</span>
                  </span>
                </TableCell>
                <TableCell>
                  <StatusBadge status={review.status} />
                </TableCell>
                <TableCell className="text-right font-medium tabular-nums">
                  {review.status === "done" ? review.findingsCount : "–"}
                </TableCell>
                <TableCell className="text-muted-foreground max-md:hidden">{formatModel(review.model)}</TableCell>
                <TableCell className="text-right tabular-nums max-md:hidden">
                  {review.costUsd ? formatUsd(review.costUsd) : "–"}
                </TableCell>
                <TableCell className="text-right tabular-nums max-lg:hidden">
                  {review.latencyMs ? formatLatency(review.latencyMs) : "–"}
                </TableCell>
                <TableCell className="text-muted-foreground pr-4 text-right whitespace-nowrap">
                  <time dateTime={review.createdAt} title={new Date(review.createdAt).toLocaleString()}>
                    {formatRelative(review.createdAt)}
                  </time>
                </TableCell>
              </TableRow>
            ))}
      </TableBody>
    </Table>
  );
}
