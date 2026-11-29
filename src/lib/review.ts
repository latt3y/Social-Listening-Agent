/**
 * The audit log: what a person decided about each suggested message.
 *
 * Rule two in the brief is that nothing is sent automatically, so the record
 * of who decided what is the part worth keeping. Every decision stores the
 * suggestion, what the reviewer actually approved after editing, the market
 * whose rules shaped it, and which model wrote it.
 *
 * It is kept in the browser. This is a demo meant to run for a few days, and
 * a hosted database would add an account, a connection pool, a keepalive job
 * and a free tier that pauses after a week of inactivity, for no gain. The
 * interface is async and storage-agnostic, so swapping in Postgres later is
 * one new file and no change to any caller.
 */

import type { LifeEvent, ReviewDecision } from './types'

const KEY = 'sla.audit.v1'

export interface AuditEntry {
  leadId: string
  at: string
  decision: ReviewDecision
  market: string
  platform: string
  author: string
  url: string
  event: LifeEvent
  score: number
  reasoning: string
  triageModel: string
  draftModel: string | null
  suggested: string | null
  approved: string | null
}

export interface ReviewStore {
  all(): Promise<AuditEntry[]>
  add(entry: AuditEntry): Promise<void>
  clear(): Promise<void>
}

export function localStore(): ReviewStore {
  function read(): AuditEntry[] {
    if (typeof window === 'undefined') return []
    try {
      const raw = window.localStorage.getItem(KEY)
      return raw ? (JSON.parse(raw) as AuditEntry[]) : []
    } catch {
      return []
    }
  }

  function write(entries: AuditEntry[]) {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(entries))
    } catch {
      // Private browsing and blocked site data both throw. The decision still
      // applies for this session; only the history is lost.
    }
  }

  return {
    async all() {
      return read()
    },
    async add(entry) {
      write([...read().filter((e) => e.leadId !== entry.leadId), entry])
    },
    async clear() {
      write([])
    },
  }
}

export function downloadAudit(entries: AuditEntry[]) {
  const blob = new Blob([JSON.stringify(entries, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `audit-${new Date().toISOString().slice(0, 10)}.json`
  link.click()
  URL.revokeObjectURL(url)
}
