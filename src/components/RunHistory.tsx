/**
 * The list of earlier searches you can reopen.
 *
 * Opening one brings back the whole queue without touching an API or a model.
 * That matters because running a search again costs real API usage and a
 * couple of minutes of waiting, and because a reviewer who got halfway
 * through a queue usually wants to carry on rather than start over.
 */

'use client'

import { timeAgo } from '@/lib/format'
import { getMarket } from '@/lib/markets'
import { describeRun, type SavedRun } from '@/lib/runs'

interface Props {
  runs: SavedRun[]
  activeId: string | null
  onRestore: (run: SavedRun) => void
  onRemove: (id: string) => void
}

export function RunHistory({ runs, activeId, onRestore, onRemove }: Props) {
  if (!runs.length) return null

  return (
    <section className="rounded-xl border border-border bg-surface p-4 space-y-2">
      <h2 className="text-sm font-medium">
        Previous runs
        <span className="font-normal text-muted"> · saved in this browser</span>
      </h2>

      <ul className="divide-y divide-border">
        {runs.map((run) => (
          <li key={run.id} className="flex flex-wrap items-center gap-2 py-2 text-xs">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{describeRun(run)}</span>
              <span className="text-muted">
                {getMarket(run.market).label} · {run.stats.candidates} candidates ·{' '}
                {run.outcomes.filter((o) => o.draft).length} drafted · {timeAgo(run.at)}
                {run.replay ? ' · replay' : ''}
              </span>
            </span>

            {run.id === activeId ? (
              <span className="rounded bg-accent-soft px-2 py-0.5 font-medium text-accent">
                showing
              </span>
            ) : (
              <button
                type="button"
                onClick={() => onRestore(run)}
                className="rounded-lg border border-border px-3 py-1.5 hover:border-accent"
              >
                Open
              </button>
            )}

            <button
              type="button"
              onClick={() => onRemove(run.id)}
              className="rounded-lg border border-border px-2.5 py-1.5 text-muted hover:border-accent"
              aria-label={`Delete run from ${timeAgo(run.at)}`}
            >
              Delete
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
