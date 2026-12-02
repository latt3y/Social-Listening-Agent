/**
 * The shapes every other file agrees on.
 *
 * A post travels through four stages on its way to a person, and each stage
 * has its own type. The type tells you how far along a post is and what we
 * have worked out about it so far:
 *
 *   RawPost    just collected from a platform. Nothing judged yet.
 *   Candidate  survived the keyword rules. Carries what they noticed.
 *   Lead       the model has read it and given it a score.
 *   Draft      has a suggested message, waiting for a person to decide.
 *
 * Keeping them separate is not bookkeeping. It means a platform adapter
 * cannot accidentally decide something is a lead, because the only thing it
 * is allowed to hand back is a RawPost, and a RawPost has nowhere to put a
 * verdict.
 */

export const EVENTS = [
  'new_baby',
  'buying_house',
  'losing_parent',
  'starting_business',
  'none',
] as const

export type LifeEvent = (typeof EVENTS)[number]

export const EVENT_LABELS: Record<LifeEvent, string> = {
  new_baby: 'A new baby',
  buying_house: 'Buying a house',
  losing_parent: 'Losing a parent',
  starting_business: 'Starting a business',
  none: 'No signal',
}

export const PLATFORMS = ['reddit', 'bluesky', 'hackernews', 'mastodon'] as const

export type Platform = (typeof PLATFORMS)[number]

export interface RawPost {
  id: string
  platform: Platform
  platformId: string
  author: string
  url: string
  authorUrl: string
  title: string | null
  body: string
  createdAt: Date
  context: string | null
}

export interface RuleResult {
  matched: LifeEvent[]
  firstPerson: boolean
  cautions: string[]
  language: string | null
}

export interface Candidate extends RawPost {
  rules: RuleResult
}

export interface Triage {
  event: LifeEvent
  score: number
  aboutAuthor: boolean
  sensitive: boolean
  reasoning: string
  model: string
}

export interface Lead extends Candidate {
  triage: Triage
}

export interface Draft {
  leadId: string
  message: string
  market: string
  constraints: string[]
  model: string
  createdAt: Date
}

export type ReviewDecision = 'approved' | 'edited' | 'rejected' | 'skipped'
