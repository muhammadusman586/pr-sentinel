import {
  BadgeDollarSignIcon,
  FlaskConicalIcon,
  GitPullRequestIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  WandSparklesIcon
} from 'lucide-react'

import CTASection from '@/components/shadcn-studio/blocks/cta-section-10/cta-section-10'
import FAQ from '@/components/shadcn-studio/blocks/faq-component-01/faq-component-01'
import Features from '@/components/shadcn-studio/blocks/features-section-01/features-section-01'
import HeroSection from '@/components/shadcn-studio/blocks/hero-section-01/hero-section-01'
import LogoCloud from '@/components/shadcn-studio/blocks/logo-cloud-10/logo-cloud-10'
import { Button } from '@/components/ui/button'
import { benchRuns } from '@/lib/mocks/fixtures'
import { formatLatency, formatModel, formatUsd } from '@/lib/format'

const STACK = [
  'github',
  'anthropic',
  'typescript',
  'nextdotjs',
  'nodedotjs',
  'express',
  'postgresql',
  'redis',
  'prisma',
  'docker',
  'tailwindcss',
  'shadcnui',
  'zod',
  'vitest'
].map(slug => ({ name: slug, image: `https://cdn.simpleicons.org/${slug}` }))

const FEATURES = [
  {
    icon: <WandSparklesIcon />,
    title: 'One-click fixes, on the line',
    description:
      'Findings land on the exact lines as GitHub suggestion blocks, so most fixes take one click to apply.',
    cardBorderColor: 'hover:ring-primary',
    avatarTextColor: 'text-primary',
    avatarBgColor: 'bg-primary/10'
  },
  {
    icon: <FlaskConicalIcon />,
    title: 'A public benchmark',
    description:
      'Recall, precision, false positives per clean PR, cost and latency for every model and setting we ship.',
    cardBorderColor: 'hover:ring-primary',
    avatarTextColor: 'text-primary',
    avatarBgColor: 'bg-primary/10'
  },
  {
    icon: <ShieldCheckIcon />,
    title: 'Self-check before it comments',
    description:
      'A second, cheaper model has to quote the offending line for each finding. Most false positives never reach you.',
    cardBorderColor: 'hover:ring-primary',
    avatarTextColor: 'text-primary',
    avatarBgColor: 'bg-primary/10'
  },
  {
    icon: <SlidersHorizontalIcon />,
    title: 'Tuned per repository',
    description:
      'Set a confidence threshold and ignore paths for each repo. 👍 and 👎 on findings show you where to set it.',
    cardBorderColor: 'hover:ring-primary',
    avatarTextColor: 'text-primary',
    avatarBgColor: 'bg-primary/10'
  },
  {
    icon: <BadgeDollarSignIcon />,
    title: 'Cost you can see',
    description:
      'Tokens and dollars are tracked for every review, with a monthly cap per installation. No surprise bills.',
    cardBorderColor: 'hover:ring-primary',
    avatarTextColor: 'text-primary',
    avatarBgColor: 'bg-primary/10'
  },
  {
    icon: <GitPullRequestIcon />,
    title: 'Safe by design',
    description:
      'Signed webhooks, idempotent jobs, secrets never sent to the model, and code comments treated as data, not instructions.',
    cardBorderColor: 'hover:ring-primary',
    avatarTextColor: 'text-primary',
    avatarBgColor: 'bg-primary/10'
  }
]

const FAQS = [
  {
    question: 'How is the benchmark built?',
    answer:
      'We take real bug-fix commits from well-known open-source repos and reverse each fix, so the pull request introduces the bug. 100 of those plus 50 clean PRs make the dataset. Recall is the share of bugs caught; false positives are counted on the clean PRs.'
  },
  {
    question: 'Which models does it use?',
    answer:
      'Claude Sonnet 5.5 writes the review and Claude Haiku 5.5 runs the self-check. Every model and setting is scored on the same benchmark before it ships.'
  },
  {
    question: 'Does my code leave GitHub?',
    answer:
      'Only the diff and a little surrounding context go to the model for the review. Files that look like secrets are skipped, and nothing is used to train models.'
  },
  {
    question: 'What does a review cost?',
    answer:
      'About five cents for a typical pull request. Every review shows its token count and cost, and each installation has a monthly cap.'
  },
  {
    question: 'Can I use it outside GitHub?',
    answer:
      'Yes. The same review engine runs as a command-line tool and as an MCP server, so you can ask Claude to review a local diff.'
  }
]

const latest = [...benchRuns].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]

type Readout = {
  code: string
  title: string
  value: string
  /** 0..1 position on the gauge */
  gauge: number
  /** 0..1 position of the target tick, if any */
  target?: number
  targetLabel?: string
  verdict: 'pass' | 'warn' | 'fail' | 'info'
  note: string
}

const VERDICT = {
  pass: { symbol: '✓', label: 'On target', className: 'text-pass' },
  warn: { symbol: '△', label: 'Below target', className: 'text-warn' },
  fail: { symbol: '✕', label: 'Over limit', className: 'text-fail' },
  info: { symbol: '·', label: 'Tracked', className: 'text-muted-foreground' }
} as const

const READOUTS: Readout[] = [
  {
    code: 'R-01',
    title: 'Bugs caught · recall',
    value: `${Math.round(latest.recall * 100)}%`,
    gauge: latest.recall,
    target: 0.7,
    targetLabel: '70%',
    verdict: latest.recall >= 0.7 ? 'pass' : 'warn',
    note: 'of 100 real, reverse-applied bug fixes'
  },
  {
    code: 'R-02',
    title: 'Precision',
    value: `${Math.round(latest.precision * 100)}%`,
    gauge: latest.precision,
    target: 0.75,
    targetLabel: '75%',
    verdict: latest.precision >= 0.75 ? 'pass' : 'warn',
    note: 'of findings were real bugs'
  },
  {
    code: 'R-03',
    title: 'False positives / clean PR',
    value: latest.fpPerCleanPr.toFixed(2),
    gauge: Math.min(latest.fpPerCleanPr, 1),
    target: 0.5,
    targetLabel: '≤ 0.5',
    verdict: latest.fpPerCleanPr <= 0.5 ? 'pass' : 'fail',
    note: 'averaged over 50 clean controls'
  },
  {
    code: 'R-04',
    title: 'Cost per review',
    value: formatUsd(latest.avgCostUsd),
    gauge: Math.min(latest.avgCostUsd / 0.1, 1),
    verdict: 'info',
    note: `median time ${formatLatency(latest.p50LatencyMs)}`
  }
]

const BAR = { pass: 'bg-primary', warn: 'bg-warn', fail: 'bg-fail', info: 'bg-primary' } as const

const Ruler = ({ gauge, target, targetLabel, verdict }: Pick<Readout, 'gauge' | 'target' | 'targetLabel' | 'verdict'>) => (
  <div className='relative mt-6 h-6' aria-hidden>
    {/* ticks */}
    <div className='absolute inset-x-0 bottom-0 flex h-2 justify-between'>
      {Array.from({ length: 11 }, (_, i) => (
        <span key={i} className={`bg-border w-px ${i % 5 === 0 ? 'h-2' : 'h-1'} self-end`} />
      ))}
    </div>
    <div className='bg-border absolute inset-x-0 bottom-0 h-px' />
    <div className={`absolute bottom-0 left-0 h-1 ${BAR[verdict]}`} style={{ width: `${gauge * 100}%` }} />
    {target !== undefined && (
      <div className='absolute bottom-0 flex -translate-x-1/2 flex-col items-center' style={{ left: `${target * 100}%` }}>
        <span className='text-muted-foreground mb-0.5 font-mono text-[10px]'>{targetLabel}</span>
        <span className='bg-foreground h-3 w-0.5' />
      </div>
    )}
  </div>
)

const LandingPage = () => {
  return (
    <>
      <HeroSection />

      <LogoCloud brandLogos={STACK} />

      <section id='benchmark' className='bg-muted/50 scroll-mt-16 border-y py-8 sm:py-16 lg:py-24'>
        <div className='mx-auto max-w-7xl px-4 sm:px-6 lg:px-8'>
          <div className='mb-12 flex flex-col gap-6 sm:mb-16 lg:flex-row lg:items-end lg:justify-between'>
            <div className='max-w-2xl space-y-4'>
              <h2 className='text-2xl font-semibold md:text-3xl lg:text-4xl'>Numbers, not vibes</h2>
              <p className='text-muted-foreground text-xl'>
                Latest run: {formatModel(latest.model)}
                {latest.selfCheck ? ' with self-check' : ''}, dataset {latest.datasetVersion}. Every run is public,
                misses included.
              </p>
            </div>
            <Button variant='outline' size='lg' asChild>
              <a href='/benchmark'>See every run</a>
            </Button>
          </div>
          <div className='registration-marks relative'>
            <div className='bg-border grid gap-px overflow-hidden rounded-md border sm:grid-cols-2 xl:grid-cols-4'>
              {READOUTS.map(r => {
                const v = VERDICT[r.verdict]
                return (
                  <div key={r.code} className='bg-card flex flex-col p-6'>
                    <div className='text-muted-foreground flex items-center justify-between font-mono text-[11px] tracking-wide uppercase'>
                      <span>{r.title}</span>
                      <span>{r.code}</span>
                    </div>
                    <div className='mt-4 font-mono text-5xl font-medium tracking-tight tabular-nums'>{r.value}</div>
                    <Ruler gauge={r.gauge} target={r.target} targetLabel={r.targetLabel} verdict={r.verdict} />
                    <div className='mt-4 flex items-center justify-between gap-2 text-sm'>
                      <span className='text-muted-foreground'>{r.note}</span>
                      <span className={`shrink-0 font-mono text-xs font-semibold ${v.className}`}>
                        {v.symbol} {v.label}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
            <p className='text-muted-foreground mt-3 font-mono text-[11px] tracking-wide uppercase'>
              {latest.id.replace('_', ' ')} · {new Date(latest.createdAt).toISOString().slice(0, 10)} · demo data
            </p>
          </div>
        </div>
      </section>

      <Features
        id='features'
        title='Built like a tool you would trust in CI'
        description='The GitHub App, the benchmark and the MCP server share one review engine, so the numbers you see describe the reviewer you get.'
        cta={{ label: 'Try the live demo', href: '/dashboard' }}
        featuresList={FEATURES}
      />

      <FAQ
        id='faq'
        title='Questions engineers ask first'
        description='How it is measured, what it costs, and where your code goes.'
        faqItems={FAQS}
      />

      <CTASection />
    </>
  )
}

export default LandingPage
