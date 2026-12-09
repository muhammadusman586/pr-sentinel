"use client";

import type { ReviewStatus } from "@pr-sentinel/shared";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";
import { FilterXIcon } from "lucide-react";

import { DataPagination } from "@/components/common/data-pagination";
import { PageHeader } from "@/components/common/page-header";
import { ErrorState } from "@/components/common/states";
import { REVIEW_STATUSES, statusLabel } from "@/components/reviews/badges";
import { ReviewsTable } from "@/components/reviews/reviews-table";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useRepos, useReviews } from "@/lib/queries";

const PAGE_SIZE = 10;
const ALL = "all";

export function ReviewsView() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const statusParam = searchParams.get("status");
  const status = REVIEW_STATUSES.includes(statusParam as ReviewStatus) ? (statusParam as ReviewStatus) : undefined;
  const repo = searchParams.get("repo") ?? undefined;
  const page = Math.max(1, Number(searchParams.get("page")) || 1);

  const repos = useRepos();
  const reviews = useReviews({ status, repo, page, pageSize: PAGE_SIZE });

  const updateParams = useCallback(
    (updates: Record<string, string | undefined>) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value === undefined || value === ALL) next.delete(key);
        else next.set(key, value);
      }
      const query = next.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const hasFilters = Boolean(status || repo);

  return (
    <>
      <PageHeader title="Reviews" description="Every pull request PR Sentinel has reviewed." />

      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex flex-wrap items-center gap-2 border-b p-4">
          <Select value={status ?? ALL} onValueChange={(value) => updateParams({ status: value, page: undefined })}>
            <SelectTrigger className="w-40" aria-label="Filter by status">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All statuses</SelectItem>
              {REVIEW_STATUSES.map((value) => (
                <SelectItem key={value} value={value}>
                  {statusLabel(value)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={repo ?? ALL} onValueChange={(value) => updateParams({ repo: value, page: undefined })}>
            <SelectTrigger className="w-56" aria-label="Filter by repository">
              <SelectValue placeholder="Repository" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All repositories</SelectItem>
              {repos.data?.map((item) => (
                <SelectItem key={item.id} value={item.fullName}>
                  {item.fullName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={() => updateParams({ status: undefined, repo: undefined, page: undefined })}>
              <FilterXIcon /> Clear filters
            </Button>
          )}
        </div>

        {reviews.isError ? (
          <ErrorState error={reviews.error} onRetry={() => reviews.refetch()} title="Could not load reviews" />
        ) : (
          <div className={reviews.isPlaceholderData ? "opacity-60 transition-opacity" : "transition-opacity"}>
            <ReviewsTable
              reviews={reviews.data?.items}
              isLoading={reviews.isPending}
              skeletonRows={PAGE_SIZE}
              emptyTitle={hasFilters ? "No reviews match these filters" : undefined}
              emptyDescription={hasFilters ? "Try a different status or repository." : undefined}
            />
          </div>
        )}

        {reviews.data && reviews.data.total > 0 && (
          <DataPagination
            className="border-t"
            page={reviews.data.page}
            pageSize={reviews.data.pageSize}
            total={reviews.data.total}
            onPageChange={(next) => updateParams({ page: next === 1 ? undefined : String(next) })}
          />
        )}
      </Card>
    </>
  );
}
