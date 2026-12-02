/**
 * A record of what a person decided about each suggested message.
 *
 * The brief says nothing may be sent without a person reviewing it first, so
 * the record of who decided what is the part actually worth keeping. Every
 * decision saves four things together: what the model suggested, what the
 * person approved after editing it, which country's rules shaped it, and
 * which model wrote it. Keeping both versions of the message means you can
 * later measure how much editing each model needs.
 *
 * This lives in the browser rather than a database. The app is a demo meant
 * to run for a few days, and a hosted database would mean an account, a
 * connection pool, a job to stop the free tier going to sleep, and a free
 * tier that pauses after a week unused — all for nothing we need. The
 * interface below does not care where things are stored, so moving to a real
 * database later is one new file and no change anywhere else.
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

export function auditStore(): ReviewStore {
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
