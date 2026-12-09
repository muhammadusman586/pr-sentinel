'use client'

import type { ReactNode } from 'react'
import { Bar, BarChart, Label, Pie, PieChart } from 'recharts'
import { ShieldCheckIcon, ThumbsUpIcon } from 'lucide-react'

import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart'
import { GithubIcon } from '@/components/icons/github-icon'

type Props = {
  className?: string
  owner: string
  repoCount: number
  metrics: { icon: ReactNode; title: string; value: string }[]
  recall: number
  recallTarget: number
  signalRate: number
}

const totalBars = 24

const goalConfig = {
  value: { label: 'Share' },
  caught: { label: 'Caught', color: 'var(--signal)' },
  gap: { label: 'Left to target', color: 'color-mix(in oklab, var(--signal) 35%, transparent)' },
  missed: { label: 'Missed', color: 'color-mix(in oklab, var(--foreground) 12%, transparent)' }
} satisfies ChartConfig

const barsConfig = { useful: { label: 'Useful' } } satisfies ChartConfig

/** Adapted from the shadcn studio `chart-sales-metrics` block. */
const ReviewQualityCard = ({ className, owner, repoCount, metrics, recall, recallTarget, signalRate }: Props) => {
  const caught = Math.round(recall * 100)
  const target = Math.round(recallTarget * 100)
  const goalData = [
    { name: 'caught', value: caught, fill: 'var(--color-caught)' },
    { name: 'gap', value: Math.max(target - caught, 0), fill: 'var(--color-gap)' },
    { name: 'missed', value: 100 - Math.max(target, caught), fill: 'var(--color-missed)' }
  ]
  const signalPct = Math.round(signalRate * 100)
  const filled = Math.round((signalPct * totalBars) / 100)
  const barsData = Array.from({ length: totalBars }, (_, index) => ({ i: index, useful: index < filled ? 315 : 0.0001 }))

  return (
    <Card className={className}>
      <CardContent>
        <div className='grid gap-6 lg:grid-cols-5'>
          <div className='flex flex-col justify-between gap-7 lg:col-span-3'>
            <span className='text-lg font-semibold'>Review quality</span>
            <div className='flex items-center gap-3'>
              <div className='bg-foreground text-background flex size-10.5 items-center justify-center rounded-lg'>
                <GithubIcon className='size-5' />
              </div>
              <div className='flex flex-col gap-0.5'>
                <span className='text-xl font-medium'>{owner}</span>
                <span className='text-muted-foreground text-sm'>
                  {repoCount} {repoCount === 1 ? 'repository' : 'repositories'} connected
                </span>
              </div>
            </div>

            <div className='grid gap-4 sm:grid-cols-2'>
              {metrics.map(metric => (
                <Card key={metric.title} className='ring-foreground/10 py-2 shadow-none ring-1'>
                  <CardContent className='flex items-center gap-3 px-4'>
                    <Avatar className='rounded-sm after:border-0'>
                      <AvatarFallback className='bg-primary/10 text-primary shrink-0 rounded-sm'>{metric.icon}</AvatarFallback>
                    </Avatar>
                    <div className='flex flex-col gap-0.5'>
                      <span className='text-muted-foreground text-sm font-medium'>{metric.title}</span>
                      <span className='text-lg font-medium'>{metric.value}</span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
          <Card className='ring-foreground/10 justify-between gap-4 shadow-none ring-1 lg:col-span-2'>
            <CardHeader className='gap-1'>
              <CardTitle className='text-lg font-semibold'>Recall goal</CardTitle>
            </CardHeader>

            <CardContent className='space-y-4'>
              <ChartContainer config={goalConfig} className='h-38.5 w-full'>
                <PieChart margin={{ top: 0, bottom: 0, left: 0, right: 0 }}>
                  <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel />} />
                  <Pie
                    data={goalData}
                    dataKey='value'
                    nameKey='name'
                    startAngle={90}
                    endAngle={-270}
                    innerRadius={58}
                    outerRadius={75}
                    paddingAngle={2}
                  >
                    <Label
                      content={({ viewBox }) => {
                        if (viewBox && 'cx' in viewBox && 'cy' in viewBox) {
                          return (
                            <text x={viewBox.cx} y={viewBox.cy} textAnchor='middle' dominantBaseline='middle'>
                              <tspan x={viewBox.cx} y={(viewBox.cy || 0) - 12} className='fill-card-foreground text-lg font-medium'>
                                {caught}%
                              </tspan>
                              <tspan x={viewBox.cx} y={(viewBox.cy || 0) + 19} className='fill-muted-foreground text-sm'>
                                Bugs caught
                              </tspan>
                            </text>
                          )
                        }
                      }}
                    />
                  </Pie>
                </PieChart>
              </ChartContainer>
              <div className='flex items-center justify-between'>
                <span className='text-muted-foreground text-base'>Target</span>
                <span className='text-2xl font-medium'>{target}%</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </CardContent>
      <CardContent>
        <Card className='ring-foreground/10 shadow-none ring-1'>
          <CardContent className='grid gap-6 lg:grid-cols-5'>
            <div className='flex flex-col justify-center gap-4 lg:min-w-28'>
              <span className='text-lg font-semibold'>Signal rate</span>
              <span className='text-4xl font-medium tabular-nums'>{signalPct}%</span>
              <span className='text-muted-foreground text-sm'>Findings marked useful, not noise</span>
            </div>
            <div className='flex flex-col gap-4 text-base md:col-span-4'>
              <span className='font-medium'>Why this number matters</span>
              <span className='text-muted-foreground text-wrap'>
                Developers mute noisy bots. Every 👍 or 👎 on a finding feeds this score, and the self-check pass is
                tuned to keep it high without hiding real bugs.
              </span>
              <div className='grid gap-6 md:grid-cols-2'>
                <div className='flex items-center gap-2'>
                  <ThumbsUpIcon className='size-6' />
                  <span className='text-lg font-medium'>Developer feedback</span>
                </div>
                <div className='flex items-center gap-2'>
                  <ShieldCheckIcon className='size-6' />
                  <span className='text-lg font-medium'>Self-check filter</span>
                </div>
              </div>

              <ChartContainer config={barsConfig} className='h-7.75 w-full'>
                <BarChart accessibilityLayer data={barsData} margin={{ left: 0, right: 0 }} maxBarSize={16}>
                  <Bar
                    dataKey='useful'
                    fill='var(--primary)'
                    background={{ fill: 'color-mix(in oklab, var(--primary) 10%, transparent)', radius: 12 }}
                    radius={12}
                  />
                </BarChart>
              </ChartContainer>
            </div>
          </CardContent>
        </Card>
      </CardContent>
    </Card>
  )
}

export default ReviewQualityCard
