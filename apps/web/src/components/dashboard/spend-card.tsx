import type { ReactNode } from 'react'
import Link from 'next/link'
import { EllipsisVerticalIcon, ChevronUpIcon, ChevronDownIcon } from 'lucide-react'

import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Progress } from '@/components/ui/progress'

type Props = {
  title: string
  amount: string
  trend: 'up' | 'down'
  percentage: number
  comparisonText: string
  rows: { icon: ReactNode; name: string; detail: string; amount: string; progressPercentage: number }[]
  className?: string
}

/** Adapted from the shadcn studio `widget-total-earning` block. */
const SpendCard = ({ rows, title, amount, trend, percentage, comparisonText, className }: Props) => {
  return (
    <Card className={className}>
      <CardContent className='flex flex-col gap-6'>
        <span className='flex items-center justify-between'>
          <div className='text-lg font-semibold'>{title}</div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant='ghost' size='icon' className='text-muted-foreground size-6 rounded-full'>
                <EllipsisVerticalIcon />
                <span className='sr-only'>Menu</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align='end'>
              <DropdownMenuGroup>
                <DropdownMenuItem asChild>
                  <Link href='/repos'>Set cost limits</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href='/reviews'>All reviews</Link>
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </span>
        <div className='flex flex-col gap-1'>
          <div className='flex items-center gap-2'>
            <span className='text-2xl font-semibold'>{amount}</span>
            <span className='flex items-center gap-1'>
              {trend === 'up' ? <ChevronUpIcon className='size-4' /> : <ChevronDownIcon className='size-4' />}
              <span className='text-sm'>{percentage}%</span>
            </span>
          </div>
          <span className='text-muted-foreground text-sm'>{comparisonText}</span>
        </div>
      </CardContent>
      <CardContent className='flex flex-1 flex-col gap-4'>
        <div className='flex flex-1 flex-col justify-evenly gap-4'>
          {rows.map(row => (
            <div key={row.name} className='flex items-center justify-between gap-2.5'>
              <div className='flex min-w-0 items-center justify-between gap-2.5'>
                <Avatar className='size-11 rounded-sm after:rounded-[inherit] after:border-0'>
                  <AvatarFallback className='bg-primary/10 text-primary shrink-0 rounded-sm'>{row.icon}</AvatarFallback>
                </Avatar>
                <div className='flex min-w-0 flex-col gap-1'>
                  <span className='truncate text-base font-medium'>{row.name}</span>
                  <span className='text-muted-foreground text-sm'>{row.detail}</span>
                </div>
              </div>
              <div className='shrink-0 space-y-2'>
                <p className='text-sm'>{row.amount}</p>
                <Progress value={row.progressPercentage} className='h-1.5 w-20 xl:w-24' />
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

export default SpendCard
