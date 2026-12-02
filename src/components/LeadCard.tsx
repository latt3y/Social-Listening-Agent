/**
 * One row of the review queue.
 *
 * Shows the post it came from, what the rules matched, what the model
 * concluded and why, and the suggested message. The message is editable,
 * because the reviewer's judgement should beat the model's.
 *
 * There is no send button anywhere in this application. Approving copies the
 * text so a person sends it themselves from their own account, which is what
 * the second rule in the brief asks for.
 *
 * The edited text is held by the page, not here. Paging through the queue
 * unmounts these cards, and local state would take any unsaved edit with it.
 */

'use client'

import { useState } from 'react'
import { scoreTone, timeAgo, words } from '@/lib/format'
import { EVENT_LABELS, type Lead, type ReviewDecision } from '@/lib/types'

export interface DraftSummary {
  message: string
  constraints: string[]
  model: string
}

export interface Outcome {
  lead: Lead
  draft: DraftSummary | null
  blocked: string | null
}

export interface Review {
  decision: ReviewDecision
  message: string
}

interface Props {
  outcome: Outcome
  review: Review | undefined
  message: string
  onMessage: (message: string) => void
  onReview: (decision: ReviewDecision, message: string) => void
}

const TONE_CLASS = {
  strong: 'bg-positive-soft text-positive',
  medium: 'bg-caution-soft text-caution',
  weak: 'bg-sunken text-muted',
} as const

const DECISION_LABEL: Record<ReviewDecision, string> = {
  approved: 'Approved and copied',
  edited: 'Edited, approved and copied',
  rejected: 'Rejected',
  skipped: 'Skipped',
}

export function LeadCard({ outcome, review, message, onMessage, onReview }: Props) {
  const { lead, draft, blocked } = outcome
  const [showConstraints, setShowConstraints] = useState(false)

  const edited = draft ? message.trim() !== draft.message.trim() : false
  const text = [lead.title, lead.body].filter(Boolean).join('\n')

  async function approve() {
    try {
      await navigator.clipboard.writeText(message)
    } catch {
      // Clipboard can be blocked; the decision still stands and the text is
      // on screen for the reviewer to copy by hand.
    }
    onReview(edited ? 'edited' : 'approved', message)
  }

  return (
    <article
      className={`rounded-xl border bg-surface p-4 space-y-3 transition ${
        review ? 'border-border opacity-60' : 'border-border'
      }`}
    >
      <header className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded bg-sunken px-1.5 py-0.5 font-medium">{lead.platform}</span>
        <a
          href={lead.authorUrl}
          target="_blank"
          rel="noreferrer noopener"
          className="font-medium hover:text-accent"
        >
          @{lead.author}
        </a>
        {lead.context ? <span className="text-muted">{lead.context}</span> : null}
        <span className="text-muted">{timeAgo(lead.createdAt)}</span>
        <span className="ml-auto flex items-center gap-2">
          {lead.triage.sensitive ? (
            <span className="rounded bg-caution-soft px-1.5 py-0.5 text-caution font-medium">
              sensitive
            </span>
          ) : null}
          <span className="rounded bg-accent-soft px-1.5 py-0.5 text-accent font-medium">
            {EVENT_LABELS[lead.triage.event]}
          </span>
          <span
            className={`rounded px-1.5 py-0.5 font-semibold tabular-nums ${
              TONE_CLASS[scoreTone(lead.triage.score)]
            }`}
          >
            {lead.triage.score}
          </span>
        </span>
      </header>

      <blockquote className="rounded-lg border-l-2 border-border bg-sunken px-3 py-2 text-sm whitespace-pre-wrap">
        {text.length > 600 ? `${text.slice(0, 600)}…` : text}
      </blockquote>

      <div className="space-y-1 text-xs text-muted">
        <p>
          <span className="font-medium text-foreground">Model: </span>
          {lead.triage.reasoning}
        </p>
        <p>
          <span className="font-medium text-foreground">Rules: </span>
          matched {lead.rules.matched.join(', ') || 'nothing'}
          {lead.rules.cautions.length ? `; flagged ${lead.rules.cautions.join(', ')}` : ''}
        </p>
        <a
          href={lead.url}
          target="_blank"
          rel="noreferrer noopener"
          className="inline-block hover:text-accent"
        >
          Read the original post →
        </a>
      </div>

      {blocked ? (
        <p className="rounded-lg border border-border bg-sunken px-3 py-2 text-xs">
          <span className="font-medium">No message drafted. </span>
          <span className="text-muted">{blocked}</span>
        </p>
      ) : null}

      {draft && !review ? (
        <div className="space-y-2">
          <textarea
            value={message}
            onChange={(e) => onMessage(e.target.value)}
            rows={3}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm
                       focus:outline-none focus:ring-2 focus:ring-accent/40"
          />
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
            <span className="tabular-nums">{words(message)} words</span>
            {edited ? <span className="text-accent">edited</span> : null}
            <button
              type="button"
              onClick={() => setShowConstraints(!showConstraints)}
              className="hover:text-foreground"
            >
              {showConstraints ? 'Hide' : 'Why it reads like this'}
            </button>
          </div>

          {showConstraints ? (
            <ul className="rounded-lg bg-sunken px-3 py-2 text-xs text-muted space-y-0.5">
              {draft.constraints.map((c) => (
                <li key={c}>· {c}</li>
              ))}
              <li>· Written by {draft.model}</li>
            </ul>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={approve}
              className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
            >
              Approve and copy
            </button>
            <a
              href={lead.authorUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="rounded-lg border border-border px-3 py-1.5 text-xs hover:border-accent"
            >
              Open their profile
            </a>
            <button
              type="button"
              onClick={() => onReview('rejected', message)}
              className="rounded-lg border border-border px-3 py-1.5 text-xs hover:border-accent"
            >
              Reject
            </button>
            <button
              type="button"
              onClick={() => onReview('skipped', message)}
              className="rounded-lg border border-border px-3 py-1.5 text-xs text-muted hover:border-accent"
            >
              Skip
            </button>
          </div>
        </div>
      ) : null}

      {review ? (
        <p className="text-xs font-medium">
          {DECISION_LABEL[review.decision]}
          <span className="text-muted"> · nothing was sent by this app</span>
        </p>
      ) : null}
    </article>
  )
}
