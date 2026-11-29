/**
 * Shared types for the pipeline.
 *
 * Posts move through four stages, each with its own type:
 * RawPost (collected) -> Candidate (passed the rules) -> Lead (scored by the
 * model) -> Draft (has a message waiting for review).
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
