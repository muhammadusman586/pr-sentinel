'use client'

import type { ReviewSummaryDTO, StatsDTO } from '@pr-sentinel/shared'
import {
  BadgeDollarSignIcon,
  BugIcon,
  FolderGit2Icon,
  GitPullRequestIcon,
  ThumbsDownIcon,
  TimerIcon,
  ListChecksIcon
} from 'lucide-react'

import StatisticsCard from '@/components/shadcn-studio/blocks/statistics-card-01'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/common/states'
import { formatLatency, formatNumber, formatPercent, formatUsd } from '@/lib/format'
import { useBenchRuns, useRepos, useReviews, useStats } from '@/lib/queries'

import BenchmarkInsightCard from './benchmark-insight-card'
import ReviewQualityCard from './review-quality-card'
import ReviewsDatatable from './reviews-datatable'
import SpendCard from './spend-card'

const RECALL_TARGET = 0.8

function weekChange(days: StatsDTO['reviewsByDay'], key: 'reviews' | 'findings') {
  const sum = (slice: typeof days) => slice.reduce((total, day) => total + day[key], 0)
  const current = sum(days.slice(-7))
  const previous = sum(days.slice(-14, -7))

  return { current, change: previous ? (current - previous) / previous : 0 }
}

const signed = (ratio: number) => `${ratio >= 0 ? '+' : ''}${(ratio * 100).toFixed(1)}%`

function spendByRepo(reviews: ReviewSummaryDTO[]) {
  const map = new Map<string, { cost: number; count: number }>()

  for (const review of reviews) {
    const entry = map.get(review.repoFullName) ?? { cost: 0, count: 0 }

    entry.cost += review.costUsd
    entry.count += 1
    map.set(review.repoFullName, entry)
  }

  return [...map.entries()].sort((a, b) => b[1].cost - a[1].cost)
}

export function DashboardView() {
  const stats = useStats()
  const reviews = useReviews({ page: 1, pageSize: 100 })
  const repos = useRepos()
  const bench = useBenchRuns()

  if (stats.isError) {
    return (
      <Card>
        <ErrorState error={stats.error} onRetry={() => stats.refetch()} title='Could not load stats' />
      </Card>
    )
  }

  if (!stats.data || !reviews.data || !repos.data || !bench.data) return <DashboardSkeleton />

  const data = stats.data
  const items = reviews.data.items
  const runs = bench.data
  const latestRun = [...runs].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).at(-1)
  const reviewsWeek = weekChange(data.reviewsByDay, 'reviews')
  const findingsWeek = weekChange(data.reviewsByDay, 'findings')
  const repoSpend = spendByRepo(items)
  const avgLatency = items.length ? items.reduce((t, r) => t + r.latencyMs, 0) / items.length : 0
  const owner = repos.data[0]?.fullName.split('/')[0] ?? 'your-org'

  return (
    <div className='grid grid-cols-2 gap-6 lg:grid-cols-3'>
      {/* Statistics Cards */}
      <div className='col-span-full grid gap-6 sm:grid-cols-3 md:max-lg:grid-cols-1'>
        <StatisticsCard
          icon={<GitPullRequestIcon className='size-4' />}
          value={formatNumber(reviewsWeek.current)}
          title='PRs reviewed'
          changePercentage={signed(reviewsWeek.change)}
        />
        <StatisticsCard
          icon={<BugIcon className='size-4' />}
          value={formatNumber(findingsWeek.current)}
          title='Issues flagged'
          changePercentage={signed(findingsWeek.change)}
        />
        <StatisticsCard
          icon={<ThumbsDownIcon className='size-4' />}
          value={formatPercent(data.falsePositiveRate, 0)}
          title='False-positive rate'
          changePercentage='Target'
          caption='under 20%'
        />
      </div>

      <div className='grid gap-6 max-xl:col-span-full lg:max-xl:grid-cols-2'>
        <BenchmarkInsightCard runs={runs} className='justify-between gap-3 *:data-[slot=card-content]:space-y-5' />

        <SpendCard
          title='AI spend'
          amount={formatUsd(data.totalCostUsd)}
          trend={reviewsWeek.change >= 0 ? 'up' : 'down'}
          percentage={Math.abs(Math.round(reviewsWeek.change * 100))}
          comparisonText={`${data.totalReviews ? formatUsd(data.totalCostUsd / data.totalReviews) : '$0'} per review on average`}
          rows={repoSpend.slice(0, 2).map(([name, entry]) => ({
            icon: <FolderGit2Icon className='size-5' />,
            name: name.split('/')[1] ?? name,
            detail: `${entry.count} reviews`,
            amount: formatUsd(entry.cost),
            progressPercentage: data.totalCostUsd ? (entry.cost / data.totalCostUsd) * 100 : 0
          }))}
          className='justify-between gap-5 sm:min-w-0'
        />
      </div>

      <ReviewQualityCard
        className='col-span-full *:data-[slot=card-content]:space-y-6 xl:col-span-2'
        owner={owner}
        repoCount={repos.data.length}
        recall={latestRun?.recall ?? 0}
        recallTarget={RECALL_TARGET}
        signalRate={1 - data.falsePositiveRate}
        metrics={[
          { icon: <BugIcon className='size-5' />, title: 'Total findings', value: formatNumber(data.totalFindings) },
          {
            icon: <ListChecksIcon className='size-5' />,
            title: 'Findings per PR',
            value: data.totalReviews ? (data.totalFindings / data.totalReviews).toFixed(1) : '0'
          },
          { icon: <TimerIcon className='size-5' />, title: 'Avg review time', value: formatLatency(avgLatency) },
          {
            icon: <BadgeDollarSignIcon className='size-5' />,
            title: 'Benchmark cost / PR',
            value: latestRun ? formatUsd(latestRun.avgCostUsd) : '—'
          }
        ]}
      />

      <Card className='col-span-full w-full py-0'>
        <ReviewsDatatable data={items} />
      </Card>
    </div>
  )
}

function DashboardSkeleton() {
  return (
    <div className='grid grid-cols-2 gap-6 lg:grid-cols-3' aria-busy='true' aria-label='Loading dashboard'>
      <div className='col-span-full grid gap-6 sm:grid-cols-3'>
        {[0, 1, 2].map(i => (
          <Skeleton key={i} className='h-36 rounded-xl' />
        ))}
      </div>
      <div className='grid gap-6 max-xl:col-span-full'>
        <Skeleton className='h-64 rounded-xl' />
        <Skeleton className='h-80 rounded-xl' />
      </div>
      <Skeleton className='col-span-full h-[38rem] rounded-xl xl:col-span-2' />
      <Skeleton className='col-span-full h-96 rounded-xl' />
    </div>
  )
}
