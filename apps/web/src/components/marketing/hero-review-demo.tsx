'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { AnimatePresence, motion } from 'motion/react'
import { CheckIcon, PauseIcon, PlayIcon } from 'lucide-react'

import { cn } from '@/lib/utils'

/**
 * Hero figure drawn like an annotated engineering drawing, in two scenes:
 *  01 Review    — underline the bug, margin note, commit the suggestion (fixes, self-check)
 *  02 Dashboard — a frame glides over the dashboard, numbered notes explain each feature
 * One clock drives both, so the tabs show progress and can be clicked.
 */

const EASE = [0.25, 0.1, 0.25, 1] as const

/* ---------------- scene 1: review ---------------- */

const R = {
  underline: 900,
  leader: 1500,
  note: 2200,
  suggestion: 3900,
  press: 6200,
  fixed: 6500,
  end: 10500
} as const

type Line = { n: number; kind: 'ctx' | 'add'; code: string; bug?: boolean }

const LINES: Line[] = [
  { n: 13, kind: 'ctx', code: "import type { LineItem } from './types'" },
  { n: 14, kind: 'add', code: 'export function totalCents(lines: LineItem[]): number {' },
  { n: 15, kind: 'add', code: '  let total = 0' },
  { n: 16, kind: 'add', code: '', bug: true },
  { n: 17, kind: 'add', code: '    total += lines[i].qty * lines[i].unitCents' },
  { n: 18, kind: 'add', code: '  }' },
  { n: 19, kind: 'add', code: '  return total' },
  { n: 20, kind: 'add', code: '}' },
  { n: 21, kind: 'ctx', code: '' },
  { n: 22, kind: 'ctx', code: 'export const formatCents = (c: number) =>' },
  { n: 23, kind: 'ctx', code: '  (c / 100).toFixed(2)' }
]

const Code = ({ children }: { children: React.ReactNode }) => (
  <code className='bg-muted text-foreground rounded-[3px] px-1 py-px font-mono text-[0.85em]'>{children}</code>
)

const SubHeader = ({ left, right }: { left: React.ReactNode; right: React.ReactNode }) => (
  <div className='bg-muted/40 flex items-center gap-3 border-b px-5 py-2.5 font-mono text-xs'>
    {left}
    <span className='text-muted-foreground ml-auto hidden sm:inline'>{right}</span>
  </div>
)

const ReviewScene = ({ t, reduced }: { t: number; reduced: boolean }) => {
  const ref = useRef<HTMLDivElement>(null)
  const endRef = useRef<HTMLSpanElement>(null)
  const marginRef = useRef<HTMLDivElement>(null)
  const [leader, setLeader] = useState<{ x1: number; x2: number; y: number } | null>(null)
  const [noteTop, setNoteTop] = useState(0)

  const marked = t >= R.underline
  const fixed = t >= R.fixed
  const pressed = t >= R.press && t < R.fixed

  useLayoutEffect(() => {
    const measure = () => {
      const root = ref.current?.getBoundingClientRect()
      const end = endRef.current?.getBoundingClientRect()
      const margin = marginRef.current?.getBoundingClientRect()
      if (!root || !end || !margin || margin.left < end.right) {
        setNoteTop(0)
        return setLeader(null)
      }
      const y = end.top + end.height / 2 - root.top
      setNoteTop(Math.max(0, end.top + end.height / 2 - margin.top - 20))
      setLeader({ x1: end.right - root.left + 10, x2: margin.left - root.left + 14, y })
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [fixed])

  const tone = fixed ? 'text-pass' : 'text-fail'
  const stroke = fixed ? 'var(--pass)' : 'var(--fail)'

  return (
    <div ref={ref} className='relative h-full'>
      <SubHeader
        left={
          <>
            <span>src/billing/invoice.ts</span>
            <span className='text-muted-foreground'>
              <span className='text-pass'>+7</span> −0
            </span>
          </>
        }
        right='acme/payments-api · #482'
      />
      <div className='grid grid-cols-[minmax(0,1fr)] md:grid-cols-[minmax(0,1fr)_20rem]'>
        <div className='overflow-x-auto py-3 font-mono text-[12px] leading-7 [font-variant-ligatures:none] sm:text-[13px]'>
          {LINES.map(line => (
            <div
              key={line.n}
              className={cn(
                'flex transition-colors duration-700',
                line.kind === 'add' && 'bg-pass/[0.05]',
                line.bug && marked && !fixed && 'bg-fail/[0.07]'
              )}
            >
              <span className='text-muted-foreground/60 w-12 shrink-0 pr-4 text-right tabular-nums select-none'>
                {line.n}
              </span>
              <span className='text-pass/70 w-5 shrink-0 select-none'>{line.kind === 'add' ? '+' : ''}</span>
              <span className='pr-4 whitespace-pre'>
                {line.bug ? (
                  <>
                    {'  for (let i = 0; i '}
                    <span className='relative inline-flex'>
                      <span className={cn('transition-colors duration-500', marked && tone)}>&lt;</span>
                      <AnimatePresence initial={false}>
                        {!fixed && (
                          <motion.span
                            key='eq'
                            className={cn('inline-block overflow-hidden', marked && tone)}
                            exit={{ width: 0, opacity: 0 }}
                            transition={{ duration: 0.45, ease: EASE }}
                          >
                            =
                          </motion.span>
                        )}
                      </AnimatePresence>
                      <motion.span
                        aria-hidden
                        className='absolute inset-x-0 -bottom-0.5 h-px origin-left'
                        style={{ background: stroke }}
                        initial={false}
                        animate={{ scaleX: marked ? 1 : 0 }}
                        transition={{ duration: 0.4, ease: EASE }}
                      />
                    </span>
                    <span ref={endRef}>{' lines.length; i++) {'}</span>
                  </>
                ) : (
                  line.code
                )}
              </span>
            </div>
          ))}
        </div>

        <div ref={marginRef} className='border-t px-5 py-5 md:border-t-0 md:border-l md:py-3'>
          <motion.div
            style={{ marginTop: noteTop }}
            initial={false}
            animate={{ opacity: t >= R.note ? 1 : 0, y: t >= R.note ? 0 : 6 }}
            transition={{ duration: 0.5, ease: EASE }}
          >
            <div className={cn('font-mono text-[11px] tracking-wide uppercase transition-colors duration-500', tone)}>
              {fixed ? 'L16 · Resolved' : 'L16 · Bug · off-by-one'}
            </div>
            <p className='mt-2 text-sm leading-relaxed'>
              The loop reads <Code>lines[lines.length]</Code>, which is <Code>undefined</Code>. Every invoice throws.
            </p>
            <p className='text-muted-foreground mt-2 flex items-center gap-1.5 text-xs'>
              <CheckIcon className='text-pass size-3.5' />
              Self-checked: a second model quoted line 16
            </p>
          </motion.div>

          <motion.div
            initial={false}
            animate={{ opacity: t >= R.suggestion ? 1 : 0, y: t >= R.suggestion ? 0 : 6 }}
            transition={{ duration: 0.5, ease: EASE }}
            className='mt-5'
          >
            <div className='text-muted-foreground font-mono text-[11px] tracking-wide uppercase'>Suggested change</div>
            <div className='mt-2 font-mono text-[12px] leading-6 [font-variant-ligatures:none]'>
              <div className={cn('transition-opacity duration-500', fixed ? 'opacity-40' : 'text-fail')}>
                <span className={cn(fixed && 'line-through')}>− i &lt;= lines.length</span>
              </div>
              <div className='text-pass'>+ i &lt; lines.length</div>
            </div>
            <div className='mt-4 flex items-center gap-3'>
              <motion.span
                animate={{ scale: pressed ? 0.96 : 1 }}
                transition={{ duration: 0.15 }}
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors duration-300',
                  fixed
                    ? 'border-pass/30 text-pass'
                    : pressed
                      ? 'bg-foreground/90 text-background border-transparent'
                      : 'bg-foreground text-background border-transparent'
                )}
              >
                {fixed && <CheckIcon className='size-3.5' />}
                {fixed ? 'Committed' : 'Commit suggestion'}
              </motion.span>
              <span className='text-muted-foreground font-mono text-[11px]'>{fixed ? '3f2a91c · 4.1s' : 'one click'}</span>
            </div>
          </motion.div>
        </div>
      </div>

      {leader && !reduced && (
        <svg aria-hidden className='pointer-events-none absolute inset-0 size-full overflow-visible'>
          <motion.path
            d={`M ${leader.x1} ${leader.y} H ${leader.x2 - 6}`}
            fill='none'
            strokeWidth={1}
            initial={false}
            animate={{ pathLength: t >= R.leader ? 1 : 0, stroke }}
            transition={{ pathLength: { duration: 0.7, ease: EASE }, stroke: { duration: 0.5 } }}
          />
          <motion.circle
            cx={leader.x2 - 6}
            cy={leader.y}
            r={2}
            initial={false}
            animate={{ opacity: t >= R.leader + 650 ? 1 : 0, fill: stroke }}
            transition={{ duration: 0.3 }}
          />
        </svg>
      )}
    </div>
  )
}

/* ---------------- scene 2: dashboard ---------------- */

// Regions are in pixels of the 1280×720 dashboard screenshot.
const IMG = { w: 1280, h: 720 }

const NOTES = [
  {
    title: 'A public benchmark',
    body: 'Recall and precision measured on 100 real bugs and 50 clean PRs. Misses included.',
    box: { x: 280, y: 233, w: 310, h: 273 }
  },
  {
    title: 'Low noise, measured',
    body: 'False positives per clean PR, tracked against a target. Self-check keeps it under 20%.',
    box: { x: 946, y: 77, w: 311, h: 132 }
  },
  {
    title: 'Cost you can see',
    body: 'Tokens and dollars for every review, per repo, with a monthly cap.',
    box: { x: 280, y: 530, w: 310, h: 190 }
  },
  {
    title: 'Tuned per repository',
    body: 'Confidence threshold and ignored paths per repo. 👍 and 👎 show where to set them.',
    box: { x: 8, y: 290, w: 238, h: 28 }
  },
  {
    title: 'Safe by design',
    body: 'Installs as a GitHub App. Signed webhooks; secrets never reach the model.',
    box: { x: 8, y: 322, w: 238, h: 28 }
  }
]

const D = { first: 700, step: 1900, end: 700 + NOTES.length * 1900 + 1400 }

const pct = (v: number, of: number) => `${(v / of) * 100}%`

const DashboardScene = ({ t }: { t: number }) => {
  const active = Math.min(NOTES.length - 1, Math.floor((t - D.first) / D.step))
  const started = t >= D.first
  const box = NOTES[Math.max(0, active)].box

  return (
    <div className='h-full'>
      <SubHeader
        left={
          <>
            <span>pr-sentinel.dev/dashboard</span>
            <span className='text-warn'>demo data</span>
          </>
        }
        right='acme · 6 repositories'
      />
      <div className='grid grid-cols-[minmax(0,1fr)] md:grid-cols-[minmax(0,1fr)_20rem]'>
        {/* Screenshot with a frame that glides between features */}
        <div className='relative aspect-[16/9] overflow-hidden'>
          <Image
            src='/tour-dashboard-light.png'
            alt='PR Sentinel dashboard: PRs reviewed, false-positive rate, latest benchmark, AI spend and review quality'
            fill
            sizes='(min-width: 768px) 640px, 100vw'
            className='object-cover object-top dark:hidden'
            priority
          />
          <Image
            src='/tour-dashboard-dark.png'
            alt=''
            fill
            sizes='(min-width: 768px) 640px, 100vw'
            className='hidden object-cover object-top dark:block'
          />
          {started && (
            <motion.div
              aria-hidden
              className='border-foreground pointer-events-none absolute rounded-md border shadow-[0_0_0_9999px_color-mix(in_oklch,var(--background)_55%,transparent)]'
              initial={{ opacity: 0 }}
              animate={{
                opacity: 1,
                left: pct(box.x - 4, IMG.w),
                top: pct(box.y - 4, IMG.h),
                width: pct(box.w + 8, IMG.w),
                height: pct(box.h + 8, IMG.h)
              }}
              transition={{ duration: 0.8, ease: EASE }}
            >
              <span className='bg-foreground text-background absolute -top-2.5 -right-2.5 flex size-5 items-center justify-center rounded-full font-mono text-[10px] font-semibold'>
                {active + 1}
              </span>
            </motion.div>
          )}
        </div>

        {/* Numbered notes */}
        <ol className='space-y-1 border-t px-5 py-4 md:border-t-0 md:border-l'>
          {NOTES.map((note, i) => {
            const state = !started || i > active ? 'next' : i === active ? 'now' : 'done'
            return (
              <li key={note.title} className={cn('transition-opacity duration-500', state === 'next' && 'opacity-35')}>
                <div className='flex items-center gap-2.5 py-1'>
                  <span
                    className={cn(
                      'flex size-5 shrink-0 items-center justify-center rounded-full border font-mono text-[10px] font-semibold transition-colors duration-500',
                      state === 'now' && 'bg-foreground text-background border-transparent',
                      state === 'done' && 'text-muted-foreground'
                    )}
                  >
                    {i + 1}
                  </span>
                  <span className={cn('text-sm font-medium', state === 'done' && 'text-muted-foreground')}>
                    {note.title}
                  </span>
                </div>
                <motion.p
                  initial={false}
                  animate={{ height: state === 'now' ? 'auto' : 0, opacity: state === 'now' ? 1 : 0 }}
                  transition={{ duration: 0.45, ease: EASE }}
                  className='text-muted-foreground overflow-hidden pl-[1.875rem] text-[13px] leading-relaxed'
                >
                  <span className='block pb-1.5'>{note.body}</span>
                </motion.p>
              </li>
            )
          })}
        </ol>
      </div>
    </div>
  )
}

/* ---------------- figure ---------------- */

const SCENES = [
  { label: 'Review', sub: 'fix · self-check', dur: R.end },
  { label: 'Dashboard', sub: 'benchmark · cost · safety', dur: D.end }
]

const HeroReviewDemo = () => {
  const [scene, setScene] = useState(0)
  const [t, setT] = useState(0)
  const [paused, setPaused] = useState(false)
  const [reduced, setReduced] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const state = useRef({ scene: 0, t: 0, paused: false, visible: true })

  useEffect(() => {
    state.current.paused = paused
  }, [paused])

  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => (state.current.visible = e.isIntersecting), { threshold: 0.2 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setReduced(true)
      setT(R.end)
      state.current.paused = true
      setPaused(true)
      return
    }
    let raf = 0
    let last = performance.now()
    const frame = (now: number) => {
      const dt = Math.min(now - last, 100)
      last = now
      const s = state.current
      if (!s.paused && s.visible && !document.hidden) {
        s.t += dt
        if (s.t >= SCENES[s.scene].dur) {
          s.t = 0
          s.scene = (s.scene + 1) % SCENES.length
          setScene(s.scene)
        }
        setT(s.t)
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [])

  const go = (i: number) => {
    state.current.scene = i
    // reduced motion: show each scene in its finished state
    state.current.t = reduced ? SCENES[i].dur : 0
    setScene(i)
    setT(state.current.t)
  }

  return (
    <div ref={rootRef} className='bg-card relative overflow-hidden rounded-t-md border border-b-0 text-left'>
      {/* Scene tabs */}
      <div className='flex items-stretch border-b' role='tablist' aria-label='Product tour'>
        {SCENES.map((s, i) => (
          <button
            key={s.label}
            type='button'
            role='tab'
            aria-selected={scene === i}
            onClick={() => go(i)}
            className={cn(
              'relative flex items-baseline gap-2 border-r px-5 py-3 text-left transition-colors',
              scene === i ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <span className='text-muted-foreground/70 font-mono text-[11px]'>0{i + 1}</span>
            <span className='text-sm font-medium'>{s.label}</span>
            <span className='text-muted-foreground hidden font-mono text-[11px] lg:inline'>{s.sub}</span>
            <span
              aria-hidden
              className='bg-foreground absolute inset-x-0 -bottom-px h-px origin-left'
              style={{ transform: `scaleX(${scene === i ? Math.min(1, t / s.dur) : 0})` }}
            />
          </button>
        ))}
        <button
          type='button'
          onClick={() => setPaused(p => !p)}
          aria-label={paused ? 'Play demo' : 'Pause demo'}
          className='text-muted-foreground hover:text-foreground ml-auto px-4 transition-colors'
        >
          {paused ? <PlayIcon className='size-3.5' /> : <PauseIcon className='size-3.5' />}
        </button>
      </div>

      <div className='md:h-[25rem]'>
        <AnimatePresence mode='wait' initial={false}>
          <motion.div
            key={scene}
            className='h-full'
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35, ease: EASE }}
          >
            {scene === 0 ? <ReviewScene t={t} reduced={reduced} /> : <DashboardScene t={t} />}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}

export default HeroReviewDemo
