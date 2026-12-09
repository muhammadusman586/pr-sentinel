'use client'

import { useState } from 'react'
import Link from 'next/link'
import type { ReviewSummaryDTO } from '@pr-sentinel/shared'
import type { ColumnDef, PaginationState } from '@tanstack/react-table'
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable
} from '@tanstack/react-table'
import { ChevronLeftIcon, ChevronRightIcon, EllipsisVerticalIcon, GitPullRequestIcon } from 'lucide-react'

import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Pagination, PaginationContent, PaginationEllipsis, PaginationItem } from '@/components/ui/pagination'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { usePagination } from '@/hooks/use-pagination'
import { formatModel, formatRelative, formatUsd } from '@/lib/format'
import { cn } from '@/lib/utils'

const statusStyles: Record<ReviewSummaryDTO['status'], string> = {
  done: 'bg-primary/10 text-primary',
  running: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  queued: 'bg-muted text-muted-foreground',
  failed: 'bg-destructive/10 text-destructive'
}

const columns: ColumnDef<ReviewSummaryDTO>[] = [
  {
    accessorKey: 'prTitle',
    header: 'Pull request',
    cell: ({ row }) => (
      <Link href={`/reviews/${row.original.id}`} className='group flex items-center gap-2'>
        <Avatar className='size-9'>
          <AvatarFallback className='bg-primary/10 text-primary'>
            <GitPullRequestIcon className='size-4' />
          </AvatarFallback>
        </Avatar>
        <div className='flex min-w-0 flex-col text-sm'>
          <span className='text-card-foreground max-w-[22rem] truncate font-medium group-hover:underline'>
            {row.original.prTitle}
          </span>
          <span className='text-muted-foreground'>
            {row.original.repoFullName} #{row.original.prNumber} · {formatRelative(row.original.createdAt)}
          </span>
        </div>
      </Link>
    )
  },
  {
    accessorKey: 'findingsCount',
    header: 'Findings',
    cell: ({ row }) => <span className='tabular-nums'>{row.original.findingsCount}</span>
  },
  {
    accessorKey: 'status',
    header: 'Status',
    cell: ({ row }) => (
      <Badge className={cn('h-auto rounded-sm px-1.5 capitalize', statusStyles[row.original.status])}>
        {row.original.status}
      </Badge>
    )
  },
  {
    accessorKey: 'model',
    header: 'Model',
    cell: ({ row }) => <span className='text-muted-foreground'>{formatModel(row.original.model)}</span>
  },
  {
    accessorKey: 'costUsd',
    header: 'Cost',
    cell: ({ row }) => <span className='tabular-nums'>{formatUsd(row.original.costUsd)}</span>
  },
  {
    id: 'actions',
    header: () => 'Actions',
    cell: ({ row }) => <RowActions review={row.original} />,
    size: 60
  }
]

/** Adapted from the shadcn studio `datatable-transaction` block. */
const ReviewsDatatable = ({ data }: { data: ReviewSummaryDTO[] }) => {
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 5 })

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    onPaginationChange: setPagination,
    state: { pagination }
  })

  const { pages, showLeftEllipsis, showRightEllipsis } = usePagination({
    currentPage: table.getState().pagination.pageIndex + 1,
    totalPages: table.getPageCount(),
    paginationItemsToDisplay: 2
  })

  const { pageIndex, pageSize } = table.getState().pagination

  return (
    <div className='w-full'>
      <div className='flex items-center justify-between gap-3 px-6 pt-5 pb-1'>
        <span className='text-lg font-semibold'>Recent reviews</span>
        <Button variant='ghost' size='sm' asChild>
          <Link href='/reviews'>View all</Link>
        </Button>
      </div>
      <div className='border-b'>
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map(headerGroup => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map(header => (
                  <TableHead key={header.id} className='text-muted-foreground h-14 first:pl-4'>
                    {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map(row => (
                <TableRow key={row.id}>
                  {row.getVisibleCells().map(cell => (
                    <TableCell key={cell.id} className='first:pl-4'>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} className='h-24 text-center'>
                  No reviews yet. Open a pull request on a connected repo.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className='flex items-center justify-between gap-3 px-6 py-4 max-sm:flex-col md:max-lg:flex-col'>
        <p className='text-muted-foreground text-sm whitespace-nowrap' aria-live='polite'>
          Showing {data.length ? pageIndex * pageSize + 1 : 0} to {Math.min(pageIndex * pageSize + pageSize, table.getRowCount())} of{' '}
          {table.getRowCount()} reviews
        </p>

        <Pagination className='mx-0 w-auto'>
          <PaginationContent>
            <PaginationItem>
              <Button
                className='disabled:pointer-events-none disabled:opacity-50'
                variant='ghost'
                onClick={() => table.previousPage()}
                disabled={!table.getCanPreviousPage()}
                aria-label='Go to previous page'
              >
                <ChevronLeftIcon aria-hidden='true' />
                Previous
              </Button>
            </PaginationItem>
            {showLeftEllipsis && (
              <PaginationItem>
                <PaginationEllipsis />
              </PaginationItem>
            )}
            {pages.map(page => {
              const isActive = page === pageIndex + 1

              return (
                <PaginationItem key={page}>
                  <Button
                    size='icon'
                    className={cn(!isActive && 'bg-primary/10 text-primary hover:bg-primary/20')}
                    onClick={() => table.setPageIndex(page - 1)}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    {page}
                  </Button>
                </PaginationItem>
              )
            })}
            {showRightEllipsis && (
              <PaginationItem>
                <PaginationEllipsis />
              </PaginationItem>
            )}
            <PaginationItem>
              <Button
                className='disabled:pointer-events-none disabled:opacity-50'
                variant='ghost'
                onClick={() => table.nextPage()}
                disabled={!table.getCanNextPage()}
                aria-label='Go to next page'
              >
                Next
                <ChevronRightIcon aria-hidden='true' />
              </Button>
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      </div>
    </div>
  )
}

export default ReviewsDatatable

function RowActions({ review }: { review: ReviewSummaryDTO }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size='icon' variant='ghost' aria-label='Review actions'>
          <EllipsisVerticalIcon className='size-5' aria-hidden='true' />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end'>
        <DropdownMenuGroup>
          <DropdownMenuItem asChild>
            <Link href={`/reviews/${review.id}`}>Open review</Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <a href={`https://github.com/${review.repoFullName}/pull/${review.prNumber}`} target='_blank' rel='noreferrer'>
              View on GitHub
            </a>
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
