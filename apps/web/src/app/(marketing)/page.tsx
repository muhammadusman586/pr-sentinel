import {
  BadgeDollarSignIcon,
  BugIcon,
  CrosshairIcon,
  FlaskConicalIcon,
  GitPullRequestIcon,
  ScanSearchIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  TimerIcon,
  WandSparklesIcon
} from 'lucide-react'

import CTASection from '@/components/shadcn-studio/blocks/cta-section-10/cta-section-10'
import FAQ from '@/components/shadcn-studio/blocks/faq-component-01/faq-component-01'
import Features from '@/components/shadcn-studio/blocks/features-section-01/features-section-01'
import HeroSection from '@/components/shadcn-studio/blocks/hero-section-01/hero-section-01'
import LogoCloud from '@/components/shadcn-studio/blocks/logo-cloud-10/logo-cloud-10'
import StatisticsWithStatus, {
  type StatisticsCardProps
} from '@/components/shadcn-studio/blocks/statistics-with-status'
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
    cardBorderColor: 'hover:ring-amber-500',
    avatarTextColor: 'text-amber-600 dark:text-amber-400',
    avatarBgColor: 'bg-amber-500/10'
  },
  {
    icon: <BadgeDollarSignIcon />,
    title: 'Cost you can see',
    description:
      'Tokens and dollars are tracked for every review, with a monthly cap per installation. No surprise bills.',
    cardBorderColor: 'hover:ring-amber-500',
    avatarTextColor: 'text-amber-600 dark:text-amber-400',
    avatarBgColor: 'bg-amber-500/10'
  },
  {
    icon: <GitPullRequestIcon />,
    title: 'Safe by design',
    description:
      'Signed webhooks, idempotent jobs, secrets never sent to the model, and code comments treated as data, not instructions.',
    cardBorderColor: 'hover:ring-destructive',
    avatarTextColor: 'text-destructive',
    avatarBgColor: 'bg-destructive/10'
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

const STATS: StatisticsCardProps[] = [
  {
    title: 'Bugs caught (recall)',
    value: `${Math.round(latest.recall * 100)}%`,
    status: latest.recall >= 0.7 ? 'within' : 'observe',
    label: 'Out of',
    range: '100 real bugs',
    icon: <ScanSearchIcon />
  },
  {
    title: 'Precision',
    value: `${Math.round(latest.precision * 100)}%`,
    status: latest.precision >= 0.75 ? 'within' : 'observe',
    label: 'Share of',
    range: 'findings that were real',
    icon: <CrosshairIcon />
  },
  {
    title: 'False positives',
    value: latest.fpPerCleanPr.toFixed(1),
    status: latest.fpPerCleanPr <= 0.5 ? 'within' : 'exceed',
    label: 'Average',
    range: 'per clean PR (50 PRs)',
    icon: <BugIcon />
  },
  {
    title: 'Cost per review',
    value: formatUsd(latest.avgCostUsd),
    status: 'unknown',
    label: 'Median time',
    range: formatLatency(latest.p50LatencyMs),
    icon: <TimerIcon />
  }
]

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
          <div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-4'>
            {STATS.map(card => (
              <StatisticsWithStatus key={card.title} {...card} />
            ))}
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
