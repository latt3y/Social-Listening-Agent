/**
 * Past searches, so you can reopen one instead of running it again.
 *
 * Running a search again is not free: it costs API calls, model usage, and a
 * couple of minutes of waiting around because free tiers limit how fast you
 * may go. And a reviewer who got halfway through a queue usually wants to
 * come back to it rather than start over. So a finished search is saved here
 * and can be reopened exactly as it was.
 *
 * Decisions are deliberately not saved in here. They live in the audit log,
 * and reopening a search looks them up by post id. Two copies of "what did
 * the person decide" would eventually disagree with each other, and the audit
 * log is the one that matters.
 *
 * Stored in the browser, for the same reasons as the audit log next door.
 *
 * Browsers cap how much a site may store, somewhere around five megabytes,
 * and saved runs are the biggest thing here because each one carries the
 * posts it found. When the cap is hit we drop the oldest runs and try once
 * more; if even that fails, add() says so and the page tells the person
 * rather than quietly forgetting their work.
 */

import type { Outcome } from '@/components/LeadCard'
import type { FunnelStats } from '@/components/Funnel'
import type { Platform } from './types'

const KEY = 'sla.runs.v1'
const LIMIT = 10

export interface SavedRun {
  id: string
  at: string
  keywords: string[]
  platforms: Platform[]
  market: string
  replay: boolean
  stats: FunnelStats
  triaged: number
  outcomes: Outcome[]
}

/**
 * What happened when we tried to save.
 *   saved    went in as asked
 *   trimmed  went in, but older runs had to be dropped to make room
 *   full     did not go in; there is no space and nothing left to drop
 */
export type SaveResult = 'saved' | 'trimmed' | 'full'

export interface RunStore {
  all(): Promise<SavedRun[]>
  add(run: SavedRun): Promise<SaveResult>
  remove(id: string): Promise<void>
  clear(): Promise<void>
}

export function runStore(): RunStore {
  function read(): SavedRun[] {
    if (typeof window === 'undefined') return []
    try {
      const raw = window.localStorage.getItem(KEY)
      return raw ? (JSON.parse(raw) as SavedRun[]) : []
    } catch {
      return []
    }
  }

  function write(runs: SavedRun[]): SaveResult {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(runs))
      return 'saved'
    } catch {
      // Out of space, or site data is blocked. Keep only the newest few and
      // try again, which covers the ordinary case.
    }

    for (const keep of [5, 3, 1]) {
      try {
        window.localStorage.setItem(KEY, JSON.stringify(runs.slice(0, keep)))
        return 'trimmed'
      } catch {
        // Still too big. Try keeping fewer.
      }
    }

    return 'full'
  }

  return {
    async all() {
      return read()
    },
    async add(run) {
      return write([run, ...read().filter((saved) => saved.id !== run.id)].slice(0, LIMIT))
    },
    async remove(id) {
      write(read().filter((r) => r.id !== id))
    },
    async clear() {
      write([])
    },
  }
}

export function describeRun(run: SavedRun): string {
  const shown = run.keywords.slice(0, 2).join(', ')
  const extra = run.keywords.length > 2 ? ` +${run.keywords.length - 2}` : ''
  return `${shown}${extra}`
}
