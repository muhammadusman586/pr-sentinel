"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Pagination, PaginationContent, PaginationEllipsis, PaginationItem } from "@/components/ui/pagination";
import { usePagination } from "@/hooks/use-pagination";
import { cn } from "@/lib/utils";

/** Server-side pagination footer, styled after the shadcn studio transaction datatable. */
export function DataPagination({
  page,
  pageSize,
  total,
  onPageChange,
  className,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  className?: string;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const { pages, showLeftEllipsis, showRightEllipsis } = usePagination({
    currentPage: page,
    totalPages,
    paginationItemsToDisplay: 3,
  });
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <div className={cn("flex items-center justify-between gap-3 px-4 py-3 max-sm:flex-col", className)}>
      <p className="text-muted-foreground text-sm whitespace-nowrap" aria-live="polite">
        Showing <span className="text-foreground font-medium">{from}</span> to{" "}
        <span className="text-foreground font-medium">{to}</span> of{" "}
        <span className="text-foreground font-medium">{total}</span> entries
      </p>
      <Pagination className="mx-0 w-auto">
        <PaginationContent>
          <PaginationItem>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onPageChange(page - 1)}
              disabled={page <= 1}
              aria-label="Go to previous page"
            >
              <ChevronLeftIcon aria-hidden="true" />
              <span className="max-sm:hidden">Previous</span>
            </Button>
          </PaginationItem>
          {showLeftEllipsis && (
            <PaginationItem>
              <PaginationEllipsis />
            </PaginationItem>
          )}
          {pages.map((item) => {
            const active = item === page;
            return (
              <PaginationItem key={item}>
                <Button
                  size="icon-sm"
                  variant={active ? "default" : "ghost"}
                  className={cn(!active && "bg-primary/10 text-primary hover:bg-primary/20")}
                  onClick={() => onPageChange(item)}
                  aria-current={active ? "page" : undefined}
                  aria-label={`Page ${item}`}
                >
                  {item}
                </Button>
              </PaginationItem>
            );
          })}
          {showRightEllipsis && (
            <PaginationItem>
              <PaginationEllipsis />
            </PaginationItem>
          )}
          <PaginationItem>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onPageChange(page + 1)}
              disabled={page >= totalPages}
              aria-label="Go to next page"
            >
              <span className="max-sm:hidden">Next</span>
              <ChevronRightIcon aria-hidden="true" />
            </Button>
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  );
}
