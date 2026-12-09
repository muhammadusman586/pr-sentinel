'use client'

import type { BenchRunDTO } from '@pr-sentinel/shared'
import { Bar, BarChart } from 'recharts'
import { FlaskConicalIcon } from 'lucide-react'

import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { type ChartConfig, ChartContainer } from '@/components/ui/chart'
import { Separator } from '@/components/ui/separator'
import { formatDate, formatModel, formatPercent } from '@/lib/format'

const recallConfig = { recall: { label: 'Recall', color: 'var(--primary)' } } satisfies ChartConfig
const precisionConfig = {
  precision: { label: 'Precision', color: 'color-mix(in oklab, var(--primary) 35%, transparent)' }
} satisfies ChartConfig

/** Adapted from the shadcn studio `widget-product-insights` block. */
const BenchmarkInsightCard = ({ runs, className }: { runs: BenchRunDTO[]; className?: string }) => {
  const ordered = [...runs].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(-5)
  const latest = ordered.at(-1)
  const data = ordered.map(run => ({ id: run.id, recall: run.recall * 100, precision: run.precision * 100 }))

  return (
    <Card className={className}>
      <CardHeader className='flex justify-between'>
        <div className='flex flex-col gap-1'>
          <span className='text-lg font-semibold'>Latest benchmark</span>
          <span className='text-muted-foreground text-sm'>
            {latest ? `Dataset ${latest.datasetVersion} · ${formatDate(latest.createdAt)}` : 'No runs yet'}
          </span>
        </div>
        <div className='bg-primary/10 text-primary flex h-14 w-20.5 flex-col items-center justify-center gap-1 rounded-md'>
          <FlaskConicalIcon className='size-5' />
          <span className='text-[11px] font-medium'>{latest ? formatModel(latest.model) : '—'}</span>
        </div>
      </CardHeader>
      <CardContent>
        <Separator />
      </CardContent>
      <CardContent className='space-y-4'>
        <div className='flex items-center justify-between gap-1'>
          <div className='flex flex-col gap-1'>
            <span className='text-xs'>Bugs caught (recall)</span>
            <span className='text-2xl font-semibold'>{latest ? formatPercent(latest.recall, 0) : '—'}</span>
          </div>
          <ChartContainer config={recallConfig} className='min-h-13 max-w-18'>
            <BarChart accessibilityLayer data={data} barSize={8}>
              <Bar dataKey='recall' fill='var(--color-recall)' radius={2} />
            </BarChart>
          </ChartContainer>
        </div>

        <div className='flex items-center justify-between gap-1'>
          <div className='flex flex-col gap-1'>
            <span className='text-xs'>Precision</span>
            <span className='text-2xl font-semibold'>{latest ? formatPercent(latest.precision, 0) : '—'}</span>
          </div>
          <ChartContainer config={precisionConfig} className='min-h-13 max-w-18'>
            <BarChart accessibilityLayer data={data} barSize={8}>
              <Bar dataKey='precision' fill='var(--color-precision)' radius={2} />
            </BarChart>
          </ChartContainer>
        </div>
      </CardContent>
    </Card>
  )
}

export default BenchmarkInsightCard
