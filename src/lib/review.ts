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

import type { SaveResult } from './runs'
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
  add(entry: AuditEntry): Promise<SaveResult>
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

  function write(entries: AuditEntry[]): SaveResult {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(entries))
      return 'saved'
    } catch {
      // Out of space, private browsing, or blocked site data. The decision
      // still stands for this session; only the written record is lost.
      return 'full'
    }
  }

  return {
    async all() {
      return read()
    },
    async add(entry) {
      return write([...read().filter((saved) => saved.leadId !== entry.leadId), entry])
    },
    async clear() {
      write([])
    },
  }
}

/**
 * The three shapes the audit log can be saved as.
 *
 * Different people want different things from it. JSON is for feeding into
 * something else. CSV is for opening in a spreadsheet, which is what anyone
 * reviewing outreach volume will actually do. Markdown is for pasting into a
 * document or a ticket when you want to show somebody a handful of decisions.
 */
export type ExportFormat = 'json' | 'csv' | 'markdown'

interface FormatSpec {
  extension: string
  mediaType: string
  render: (entries: AuditEntry[]) => string
}

const COLUMNS: Array<keyof AuditEntry> = [
  'at',
  'decision',
  'market',
  'platform',
  'author',
  'event',
  'score',
  'reasoning',
  'triageModel',
  'draftModel',
  'suggested',
  'approved',
  'url',
]

/**
 * Wraps a value in quotes when it contains something that would otherwise
 * break the row. Messages routinely contain commas and quote marks, and a
 * pasted post can contain line breaks, so this is not optional.
 */
function escapeCsv(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value)
  if (!/["\n\r,]/.test(text)) return text
  return `"${text.replace(/"/g, '""')}"`
}

function toCsv(entries: AuditEntry[]): string {
  const header = COLUMNS.join(',')
  const rows = entries.map((entry) => COLUMNS.map((column) => escapeCsv(entry[column])).join(','))
  return [header, ...rows].join('\n')
}

function toMarkdown(entries: AuditEntry[]): string {
  const lines = [
    '# Outreach review log',
    '',
    `${entries.length} ${entries.length === 1 ? 'decision' : 'decisions'}, exported ${new Date().toISOString().slice(0, 10)}.`,
    '',
    'No message in this log was sent by the application. Each one was copied',
    'by a person and sent, edited or discarded by them.',
    '',
  ]

  for (const entry of entries) {
    lines.push(
      `## @${entry.author} on ${entry.platform} — ${entry.decision}`,
      '',
      `- **Event:** ${entry.event} (score ${entry.score})`,
      `- **Market:** ${entry.market}`,
      `- **Why:** ${entry.reasoning}`,
      `- **Post:** ${entry.url}`,
      `- **Decided:** ${entry.at}`,
      '',
    )

    if (entry.suggested) {
      lines.push('**Suggested:**', '', `> ${entry.suggested.replace(/\n/g, '\n> ')}`, '')
    }
    if (entry.approved && entry.approved !== entry.suggested) {
      lines.push(
        '**Approved after editing:**',
        '',
        `> ${entry.approved.replace(/\n/g, '\n> ')}`,
        '',
      )
    }
  }

  return lines.join('\n')
}

const FORMATS: Record<ExportFormat, FormatSpec> = {
  json: {
    extension: 'json',
    mediaType: 'application/json',
    render: (entries) => `${JSON.stringify(entries, null, 2)}\n`,
  },
  csv: {
    extension: 'csv',
    mediaType: 'text/csv',
    render: toCsv,
  },
  markdown: {
    extension: 'md',
    mediaType: 'text/markdown',
    render: toMarkdown,
  },
}

export function downloadAudit(entries: AuditEntry[], format: ExportFormat = 'json') {
  const spec = FORMATS[format]
  const blob = new Blob([spec.render(entries)], { type: `${spec.mediaType};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')

  link.href = url
  link.download = `audit-${new Date().toISOString().slice(0, 10)}.${spec.extension}`
  link.click()

  URL.revokeObjectURL(url)
}
