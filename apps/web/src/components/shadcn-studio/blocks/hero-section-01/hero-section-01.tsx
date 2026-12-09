import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { GITHUB_APP_INSTALL_URL } from '@/lib/config'
import { ArrowRightIcon } from 'lucide-react'

const HeroSection = () => {
  return (
    <section className='flex min-h-[calc(100dvh-4rem)] flex-1 flex-col justify-between gap-12 overflow-x-hidden pt-8 sm:gap-16 sm:pt-16 lg:gap-24 lg:pt-24'>
      {/* Hero Content */}
      <div className='mx-auto flex max-w-7xl flex-col items-center gap-8 px-4 text-center sm:px-6 lg:px-8'>
        <div className='bg-muted flex items-center gap-2.5 rounded-full border px-2 py-1 text-sm'>
          <Badge>Benchmarked</Badge>
          <span className='text-muted-foreground'>Tested on 150 real pull requests</span>
        </div>

        <h1 className='text-3xl leading-[1.29167] font-bold text-balance sm:text-4xl lg:text-5xl'>
          AI code review that
          <br />
          <span className='relative'>
            proves
            <svg
              width='223'
              height='12'
              viewBox='0 0 223 12'
              fill='none'
              xmlns='http://www.w3.org/2000/svg'
              className='absolute inset-x-0 bottom-0 w-full translate-y-1/2 max-sm:hidden'
            >
              <path
                d='M1.11716 10.428C39.7835 4.97282 75.9074 2.70494 114.894 1.98894C143.706 1.45983 175.684 0.313587 204.212 3.31596C209.925 3.60546 215.144 4.59884 221.535 5.74551'
                stroke='url(#paint0_linear_10365_68643)'
                strokeWidth='2'
                strokeLinecap='round'
              />
              <defs>
                <linearGradient
                  id='paint0_linear_10365_68643'
                  x1='18.8541'
                  y1='3.72033'
                  x2='42.6487'
                  y2='66.6308'
                  gradientUnits='userSpaceOnUse'
                >
                  <stop stopColor='var(--primary)' />
                  <stop offset='1' stopColor='var(--primary-foreground)' />
                </linearGradient>
              </defs>
            </svg>
          </span>{' '}
          how many bugs it catches
        </h1>

        <p className='text-muted-foreground'>
          PR Sentinel reviews every pull request, leaves one-click fixes on the exact lines,
          <br className='max-sm:hidden' />
          and publishes its recall, precision and cost, misses included.
        </p>

        <div className='flex flex-wrap justify-center gap-3'>
          <Button size='lg' asChild>
            <a href={GITHUB_APP_INSTALL_URL}>
              Install on GitHub
              <ArrowRightIcon />
            </a>
          </Button>
          <Button size='lg' variant='outline' asChild>
            <Link href='/dashboard'>Open live demo</Link>
          </Button>
        </div>
      </div>

      {/* Image */}
      <div className='mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8'>
        <div className='bg-muted ring-foreground/10 rounded-t-2xl p-2 pb-0 shadow-2xl ring-1'>
          <img
            src='/hero-dashboard.png'
            alt='PR Sentinel dashboard showing reviews, benchmark recall and AI spend'
            className='w-full rounded-t-xl border border-b-0 object-cover object-top'
          />
        </div>
      </div>
    </section>
  )
}

export default HeroSection
