/**
 * The four numbers showing how a search narrows down.
 *
 * Collected, then what survived the free keyword rules, then what the model
 * scored, then what we actually wrote a message for. It is the clearest way
 * to show that most of the work happens before any model is involved — a
 * typical search collects around sixty posts and the rules throw away about
 * fifty of them for nothing.
 *
 * The reasons for every post that got dropped are listed underneath, because
 * "why did you discard fifty posts" is a fair question and the answers are
 * genuinely interesting.
 *
 * The numbers count up to their value instead of appearing at it. It takes
 * under half a second and makes the funnel read as a thing that narrowed
 * rather than four figures that were always there.
 */

'use client'

import { useRef, useState } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { DURATION, EASE, prefersReducedMotion } from '@/lib/motion'

export interface FunnelStats {
  collected: number
  dropped: number
  candidates: number
  reasons: Record<string, number>
}

interface Props {
  stats: FunnelStats | null
  triaged: number | null
  drafted: number | null
  blocked: number | null
}

interface StepProps {
  label: string
  value: number | null
  note?: string
}

function Step({ label, value, note }: StepProps) {
  const number = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      if (value === null || !number.current) return
      if (prefersReducedMotion()) {
        number.current.textContent = String(value)
        return
      }

      const counter = { shown: 0 }
      gsap.to(counter, {
        shown: value,
        duration: DURATION.normal,
        ease: EASE,
        onUpdate: () => {
          if (number.current) number.current.textContent = String(Math.round(counter.shown))
        },
      })
    },
    { dependencies: [value] },
  )

  return (
    <div className="stat">
      <div className="text-xs uppercase tracking-wide text-muted">{label}</div>
      <div ref={number} className="text-2xl font-semibold tabular-nums">
        {value ?? '—'}
      </div>
      {note ? <div className="text-xs text-muted">{note}</div> : null}
    </div>
  )
}

export function Funnel({ stats, triaged, drafted, blocked }: Props) {
  const [open, setOpen] = useState(false)
  if (!stats) return null

  const reasons = Object.entries(stats.reasons).sort((a, b) => b[1] - a[1])

  return (
    <section className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <Step label="Collected" value={stats.collected} note="from the platforms" />
        <Step
          label="Passed rules"
          value={stats.candidates}
          note={`${stats.dropped} dropped, free`}
        />
        <Step label="Scored" value={triaged} note="by the model" />
        <Step label="Drafted" value={drafted} note={blocked ? `${blocked} blocked` : undefined} />
      </div>

      {reasons.length > 0 && (
        <div className="note">
          <button
            type="button"
            onClick={() => setOpen(!open)}
            className="text-xs text-muted hover:text-foreground"
          >
            {open ? 'Hide' : 'Show'} why {stats.dropped} posts were dropped before the model
          </button>
          {open && (
            <ul className="mt-2 space-y-1 text-xs text-muted">
              {reasons.map(([reason, count]) => (
                <li key={reason} className="flex gap-2">
                  <span className="tabular-nums font-medium text-foreground">{count}</span>
                  <span>{reason}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  )
}
