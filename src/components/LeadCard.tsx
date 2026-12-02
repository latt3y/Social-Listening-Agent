/**
 * One person in the review queue.
 *
 * Shows what they wrote, what our keyword rules noticed, what the model
 * concluded and why, and the message we are suggesting. The message is
 * editable, because the reviewer's judgement should beat the model's.
 *
 * There is no send button here, or anywhere in this app. Approving copies the
 * text to your clipboard so you send it yourself, from your own account. The
 * brief asks that a person review every message first, and the surest way to
 * guarantee that is to build no way of sending at all.
 *
 * The edited text is held by the page rather than by this card. Paging
 * through the queue removes these cards from the screen, and anything stored
 * inside one would go with it, losing an unsaved edit.
 *
 * On hover a soft light follows the pointer and the card lifts very
 * slightly. The light is drawn by CSS from two custom properties this sets
 * as the pointer moves, which keeps the work on the compositor instead of
 * re-rendering React sixty times a second.
 */

'use client'

import { useRef, useState } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { scoreTone, timeAgo, wordCount } from '@/lib/format'
import { DURATION, EASE_SOFT, prefersReducedMotion } from '@/lib/motion'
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

const SCORE_TAG = {
  strong: 'tag bg-positive-soft text-positive',
  medium: 'tag bg-caution-soft text-caution',
  weak: 'tag bg-sunken text-muted',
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
  const card = useRef<HTMLElement>(null)

  useGSAP(
    () => {
      const element = card.current
      if (!element || prefersReducedMotion()) return

      const lift = gsap.to(element, {
        scale: 1.012,
        duration: DURATION.quick,
        ease: EASE_SOFT,
        paused: true,
      })

      const enter = () => lift.play()
      const leave = () => lift.reverse()

      element.addEventListener('mouseenter', enter)
      element.addEventListener('mouseleave', leave)
      return () => {
        element.removeEventListener('mouseenter', enter)
        element.removeEventListener('mouseleave', leave)
      }
    },
    { scope: card },
  )

  function trackPointer(event: React.MouseEvent<HTMLElement>) {
    const element = card.current
    if (!element) return

    const bounds = element.getBoundingClientRect()
    element.style.setProperty('--mx', `${event.clientX - bounds.left}px`)
    element.style.setProperty('--my', `${event.clientY - bounds.top}px`)
  }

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
      ref={card}
      onMouseMove={trackPointer}
      className={`panel card-glow space-y-3 ${review ? 'opacity-60' : ''}`}
    >
      <header className="flex flex-wrap items-center gap-2 text-xs">
        <span className="tag bg-sunken">{lead.platform}</span>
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
            <span className="tag bg-caution-soft text-caution">sensitive</span>
          ) : null}
          <span className="tag bg-accent-soft text-accent">{EVENT_LABELS[lead.triage.event]}</span>
          <span className={`${SCORE_TAG[scoreTone(lead.triage.score)]} tabular-nums`}>
            {lead.triage.score}
          </span>
        </span>
      </header>

      <blockquote className="quote">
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
        <p className="note text-xs">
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
            className="field"
          />
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
            <span className="tabular-nums">{wordCount(message)} words</span>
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
            <button type="button" onClick={approve} className="btn-accent">
              Approve and copy
            </button>
            <a
              href={lead.authorUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="btn-outline"
            >
              Open their profile
            </a>
            <button
              type="button"
              onClick={() => onReview('rejected', message)}
              className="btn-outline"
            >
              Reject
            </button>
            <button
              type="button"
              onClick={() => onReview('skipped', message)}
              className="btn-quiet"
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
