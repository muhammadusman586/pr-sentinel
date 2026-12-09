import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

import { cn } from '@/lib/utils'
import { TrendingUpIcon, MinusIcon, TrendingDownIcon, ShieldAlertIcon } from "lucide-react"

export type StatisticsCardProps = {
  value: string
  title: string
  status: 'within' | 'observe' | 'exceed' | 'unknown'
  className?: string
  range: string
  icon?: React.ReactNode
  label?: string
}

const statusConfig = {
  within: {
    color: 'bg-pass/10 text-pass',
    icon: (
      <TrendingUpIcon
      />
    ),
    label: 'On Track'
  },
  observe: {
    color: 'bg-warn/10 text-warn',
    icon: (
      <MinusIcon
      />
    ),
    label: 'Stable'
  },
  exceed: {
    color: 'bg-destructive/10 text-destructive',
    icon: (
      <TrendingDownIcon
      />
    ),
    label: 'At Risk'
  },
  unknown: {
    color: 'bg-primary/10 text-primary',
    icon: (
      <ShieldAlertIcon
      />
    ),
    label: 'Under Review'
  }
}

const StatisticsCard = ({ status, value, title, className, range, icon, label }: StatisticsCardProps) => {
  return (
    <Card className={cn('flex flex-col gap-3', className)}>
      <CardHeader className='flex items-center justify-between'>
        <CardTitle className='text-sm font-semibold'>{title}</CardTitle>
        {icon && (
          <div className='bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-sm [&>svg]:size-4.5'>
            {icon}
          </div>
        )}
      </CardHeader>

      <CardContent className='flex flex-col gap-3'>
        <p className='text-3xl font-semibold tracking-tight'>{value}</p>

        <Badge className={cn(statusConfig[status].color, 'gap-1.5 [&>svg]:size-3.5!')}>
          {statusConfig[status].icon}
          <span>{label ?? statusConfig[status].label}:</span>
          <span>{range}</span>
        </Badge>
      </CardContent>
    </Card>
  )
}

export default StatisticsCard
