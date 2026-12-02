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
 */

'use client'

import { useState } from 'react'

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
  return (
    <div className="flex-1 min-w-28 rounded-lg border border-border bg-surface px-3 py-2">
      <div className="text-xs uppercase tracking-wide text-muted">{label}</div>
      <div className="text-2xl font-semibold tabular-nums">{value ?? '—'}</div>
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
        <Step label="Passed rules" value={stats.candidates} note={`${stats.dropped} dropped, free`} />
        <Step label="Scored" value={triaged} note="by the model" />
        <Step label="Drafted" value={drafted} note={blocked ? `${blocked} blocked` : undefined} />
      </div>

      {reasons.length > 0 && (
        <div className="rounded-lg border border-border bg-sunken px-3 py-2">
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
