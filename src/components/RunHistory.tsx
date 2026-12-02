/**
 * The side list of earlier searches.
 *
 * Opening one brings back the whole queue without touching an API or a
 * model. That matters because running a search again costs real API usage
 * and a couple of minutes of waiting, and because a reviewer who got halfway
 * through a queue usually wants to carry on rather than start over.
 *
 * It stays on screen even with nothing in it, saying so, rather than
 * vanishing. An empty list that explains itself is more use than a feature
 * nobody can tell exists.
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
  return (
    <div className="panel space-y-2" data-animate="sidebar">
      <h2 className="text-sm font-medium">
        Previous runs
        <span className="block text-xs font-normal text-muted">saved in this browser</span>
      </h2>

      {runs.length === 0 ? (
        <p className="text-xs text-muted">
          Nothing yet. Finished searches appear here so you can reopen one without running it again.
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {runs.map((run) => (
            <li key={run.id} className="space-y-1.5 py-2 text-xs" data-animate="run">
              <span className="block truncate font-medium" title={run.keywords.join(', ')}>
                {describeRun(run)}
              </span>
              <span className="block text-muted">
                {getMarket(run.market).label}
                <br />
                {run.stats.candidates} candidates · {run.outcomes.filter((o) => o.draft).length}{' '}
                drafted
                <br />
                {timeAgo(run.at)}
                {run.replay ? ' · replay' : ''}
              </span>

              <span className="flex flex-wrap gap-1.5 pt-0.5">
                {run.id === activeId ? (
                  <span className="tag bg-accent-soft text-accent">showing</span>
                ) : (
                  <button type="button" onClick={() => onRestore(run)} className="btn-outline">
                    Open
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onRemove(run.id)}
                  className="btn-quiet px-2.5"
                  aria-label={`Delete the run from ${timeAgo(run.at)}`}
                >
                  Delete
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
