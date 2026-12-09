import { cn } from '@/lib/utils'

export const LogoMark = ({ className }: { className?: string }) => (
  <svg viewBox='0 0 32 32' fill='none' className={cn('size-8', className)} aria-hidden='true'>
    <rect width='32' height='32' rx='8' className='fill-primary' />
    <path
      d='M16 6.5 8.5 9.5v6c0 4.7 3.2 8.6 7.5 10 4.3-1.4 7.5-5.3 7.5-10v-6L16 6.5Z'
      className='stroke-primary-foreground'
      strokeWidth='1.8'
      strokeLinejoin='round'
    />
    <path d='m12.5 16 2.5 2.5 4.5-5' className='stroke-primary-foreground' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round' />
  </svg>
)

const Logo = ({ className, textClassName }: { className?: string; textClassName?: string }) => (
  <div className={cn('flex items-center gap-2.5', className)}>
    <LogoMark />
    <span className={cn('text-lg font-bold tracking-tight', textClassName)}>PR Sentinel</span>
  </div>
)

export default Logo
