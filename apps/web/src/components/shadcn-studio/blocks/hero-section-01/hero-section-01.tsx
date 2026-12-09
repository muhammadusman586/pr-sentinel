import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { GITHUB_APP_INSTALL_URL } from '@/lib/config'
import { ArrowRightIcon } from 'lucide-react'

const HeroSection = () => {
  return (
    <section className='relative flex min-h-[calc(100dvh-4rem)] flex-1 flex-col justify-between gap-12 overflow-x-hidden pt-8 sm:gap-16 sm:pt-16 lg:gap-24 lg:pt-24'>
      {/* Blueprint grid */}
      <div
        aria-hidden
        className='blueprint-grid pointer-events-none absolute inset-x-0 top-0 -z-10 h-[78%] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_30%,black,transparent)]'
      />
      {/* Hero Content */}
      <div className='mx-auto flex max-w-7xl flex-col items-center gap-8 px-4 text-center sm:px-6 lg:px-8'>
        <div className='bg-card inline-grid grid-cols-[auto_auto_auto] divide-x rounded-sm border font-mono text-xs tracking-wide uppercase shadow-xs'>
          <span className='text-primary flex items-center gap-1.5 px-3 py-1.5 font-semibold'>
            <span className='bg-primary size-1.5 rounded-full' />
            Benchmarked
          </span>
          <span className='text-muted-foreground px-3 py-1.5'>
            <span className='text-foreground font-semibold'>100</span> bug cases
          </span>
          <span className='text-muted-foreground px-3 py-1.5'>
            <span className='text-foreground font-semibold'>50</span> clean controls
          </span>
        </div>

        <h1 className='text-3xl leading-[1.2] font-semibold tracking-tight text-balance sm:text-4xl lg:text-6xl'>
          AI code review that
          <br />
          <span className='measure-bracket text-primary relative inline-block px-3'>proves</span> how many bugs it
          catches
        </h1>

        <p className='text-muted-foreground max-w-2xl text-lg'>
          PR Sentinel reviews every pull request, leaves one-click fixes on the exact lines, and publishes its recall,
          precision and cost, <span className='text-foreground font-medium'>misses included</span>.
        </p>

        <div className='flex flex-wrap justify-center gap-3'>
          <Button size='lg' className='rounded-sm' asChild>
            <a href={GITHUB_APP_INSTALL_URL}>
              Install on GitHub
              <ArrowRightIcon />
            </a>
          </Button>
          <Button size='lg' variant='outline' className='bg-card rounded-sm' asChild>
            <Link href='/dashboard'>Open live demo</Link>
          </Button>
        </div>
      </div>

      {/* Image */}
      <div className='mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8'>
        <figure className='registration-marks relative'>
          <div className='bg-card rounded-t-md border-2 border-b-0 p-2 pb-0'>
            <img
              src='/hero-dashboard.png'
              alt='PR Sentinel dashboard showing reviews, benchmark recall and AI spend'
              className='w-full rounded-t-sm border border-b-0 object-cover object-top'
            />
          </div>
          <figcaption className='text-muted-foreground absolute -top-6 right-0 font-mono text-[11px] tracking-wide uppercase'>
            Fig. 1 · Dashboard · demo data
          </figcaption>
        </figure>
      </div>
    </section>
  )
}

export default HeroSection
