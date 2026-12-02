/**
 * Saved runs, so a search can be reopened instead of repeated.
 *
 * Re-running costs API calls, model tokens and a few minutes of rate-limited
 * waiting, and a reviewer often wants to return to a queue they half
 * finished. A completed run is saved here and can be restored whole.
 *
 * Same storage as the audit log and the same reasoning: this is a demo that
 * runs for days, and the interface is async and storage-agnostic, so moving
 * it to Postgres later is one new file and no change to any caller.
 *
 * Decisions are not stored here. They live in the audit log, and a restored
 * run looks them up by lead id, so there is one source of truth for what a
 * person decided.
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
