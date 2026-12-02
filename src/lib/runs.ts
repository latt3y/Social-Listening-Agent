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

export interface RunStore {
  all(): Promise<SavedRun[]>
  add(run: SavedRun): Promise<void>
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

  function write(runs: SavedRun[]) {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(runs))
    } catch {
      // Quota exceeded or site data blocked. Dropping the oldest run and
      // trying once covers the common case; otherwise the run is simply not
      // saved, which never affects the run on screen.
      try {
        window.localStorage.setItem(KEY, JSON.stringify(runs.slice(0, Math.max(1, LIMIT - 5))))
      } catch {
        // Nothing more to do. History is a convenience, not the product.
      }
    }
  }

  return {
    async all() {
      return read()
    },
    async add(run) {
      write([run, ...read().filter((r) => r.id !== run.id)].slice(0, LIMIT))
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
