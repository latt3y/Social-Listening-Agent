/**
 * The deterministic filter pass. Free, fast, and runs on every post.
 *
 * This is most of the pipeline. It drops the obvious rubbish, works out which
 * categories a post might belong to, and flags the places where a keyword
 * match is likely to be misleading. Only what survives reaches the model, so
 * the model bill stays small and most of the logic stays inspectable.
 *
 * Matching happens per sentence, not per post. "My sister just had a baby,
 * and we're buying a house" should not mark the baby as the author's.
 *
 * Language detection only drops a post when it is confident. franc needs a
 * fair amount of text to be reliable and routinely reads short, informal
 * English as Scots, so short posts are left alone and Scots counts as English.
 */

import { franc } from 'franc'
import type { Candidate, LifeEvent, RawPost, RuleResult } from '../types'
import { CAUTIONS, EVENT_PATTERNS, FIRST_PERSON, PROMOTIONAL } from './patterns'

const MIN_LENGTH = 40
const MAX_HASHTAGS = 4
const LANGUAGE_MIN_LENGTH = 80
const ENGLISH = new Set(['eng', 'sco'])

export interface FilterOptions {
  maxAgeDays: number
  suppressed?: string[]
}

export interface DroppedPost {
  post: RawPost
  reason: string
}

export interface FilterOutcome {
  candidates: Candidate[]
  dropped: DroppedPost[]
}

function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?\n])\s+/)
    .map((s) => s.trim())
    .filter(Boolean)
}

function isPromotional(text: string): boolean {
  if ((text.match(/#\w+/g) ?? []).length > MAX_HASHTAGS) return true
  return PROMOTIONAL.some((p) => p.test(text))
}

export function analyse(post: RawPost): RuleResult {
  const text = [post.title, post.body].filter(Boolean).join('\n')
  const parts = sentences(text)

  const matched = new Set<LifeEvent>()
  const cautions = new Set<string>()
  let firstPerson = false

  for (const sentence of parts) {
    const hits = EVENT_PATTERNS.filter(({ patterns }) => patterns.some((p) => p.test(sentence)))
    if (!hits.length) continue

    for (const hit of hits) matched.add(hit.event)
    if (FIRST_PERSON.test(sentence)) firstPerson = true
    for (const caution of CAUTIONS) {
      if (caution.pattern.test(sentence)) cautions.add(caution.label)
    }
  }

  const language = text.length >= LANGUAGE_MIN_LENGTH ? franc(text) : null

  return {
    matched: [...matched],
    firstPerson,
    cautions: [...cautions],
    language: language === 'und' ? null : language,
  }
}

export function filter(posts: RawPost[], options: FilterOptions): FilterOutcome {
  const suppressed = new Set((options.suppressed ?? []).map((s) => s.toLowerCase()))
  const oldest = Date.now() - options.maxAgeDays * 24 * 60 * 60 * 1000

  const candidates: Candidate[] = []
  const dropped: DroppedPost[] = []
  const seen = new Set<string>()

  for (const post of posts) {
    const text = [post.title, post.body].filter(Boolean).join('\n')

    if (suppressed.has(post.author.toLowerCase())) {
      dropped.push({ post, reason: 'author is on the do-not-contact list' })
      continue
    }
    if (post.createdAt.getTime() < oldest) {
      dropped.push({ post, reason: `older than ${options.maxAgeDays} days` })
      continue
    }
    if (text.length < MIN_LENGTH) {
      dropped.push({ post, reason: 'too short to judge' })
      continue
    }
    if (isPromotional(text)) {
      dropped.push({ post, reason: 'reads as marketing, not a personal post' })
      continue
    }

    const fingerprint = text.toLowerCase().replace(/\W+/g, ' ').trim().slice(0, 200)
    if (seen.has(fingerprint)) {
      dropped.push({ post, reason: 'duplicate of another post' })
      continue
    }
    seen.add(fingerprint)

    const rules = analyse(post)

    if (rules.language && !ENGLISH.has(rules.language)) {
      dropped.push({ post, reason: `not English (${rules.language})` })
      continue
    }
    if (!rules.matched.length) {
      dropped.push({ post, reason: 'no life event keywords matched' })
      continue
    }
    if (!rules.firstPerson) {
      dropped.push({ post, reason: 'author does not appear to be talking about themselves' })
      continue
    }

    candidates.push({ ...post, rules })
  }

  return { candidates, dropped }
}
