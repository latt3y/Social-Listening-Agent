/**
 * The first pass over every post we collect. No AI here, just plain rules.
 *
 * This is where most of the work happens, and it is free. It throws away the
 * obvious rubbish, guesses which life event a post might be about, and marks
 * the spots where a keyword match is probably lying to us. Only the posts
 * that get through this file are ever shown to the model, which keeps the
 * bill small and keeps most of the thinking in code you can read.
 *
 * We check one sentence at a time, not the whole post at once. Take "My
 * sister just had a baby, and we're buying a house" — looked at as a whole,
 * it seems like the writer had a baby. Sentence by sentence, it is clear the
 * baby belongs to the sister and the house belongs to the writer.
 *
 * About the language check: we only throw a post away when we are fairly
 * sure. The library we use needs a decent amount of text to be any good, and
 * it often mistakes casual English for Scots, so we leave short posts alone
 * and treat Scots as English.
 *
 * Two names worth explaining:
 *   analysePost  looks at one post and reports what it found
 *   filterPosts  runs that over a whole batch and decides what to keep
 */

import { franc } from 'franc'
import type { Candidate, LifeEvent, RawPost, RuleResult } from '../types'
import { CAUTIONS, EVENT_PATTERNS, FIRST_PERSON, PROMOTIONAL } from './patterns'

const MIN_LENGTH = 40
const MAX_HASHTAGS = 4
const LANGUAGE_MIN_LENGTH = 80
const ENGLISH = ['eng', 'sco']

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

export function analysePost(post: RawPost): RuleResult {
  const text = [post.title, post.body].filter(Boolean).join('\n')

  const matched: LifeEvent[] = []
  const cautions: string[] = []
  let firstPerson = false

  for (const sentence of sentences(text)) {
    const hits = EVENT_PATTERNS.filter(({ patterns }) =>
      patterns.some((pattern) => pattern.test(sentence)),
    )
    if (!hits.length) continue

    for (const hit of hits) {
      if (!matched.includes(hit.event)) matched.push(hit.event)
    }
    if (FIRST_PERSON.test(sentence)) firstPerson = true
    for (const caution of CAUTIONS) {
      if (caution.pattern.test(sentence) && !cautions.includes(caution.label)) {
        cautions.push(caution.label)
      }
    }
  }

  const language = text.length >= LANGUAGE_MIN_LENGTH ? franc(text) : null

  return {
    matched,
    firstPerson,
    cautions,
    language: language === 'und' ? null : language,
  }
}

export function filterPosts(posts: RawPost[], options: FilterOptions): FilterOutcome {
  const doNotContact = (options.suppressed ?? []).map((name) => name.toLowerCase())
  const oldestAllowed = Date.now() - options.maxAgeDays * 24 * 60 * 60 * 1000

  const candidates: Candidate[] = []
  const dropped: DroppedPost[] = []

  // A squashed copy of each post we have already kept, so we can spot the
  // same text turning up twice under different ids.
  const seenFingerprints: string[] = []

  for (const post of posts) {
    const text = [post.title, post.body].filter(Boolean).join('\n')

    if (doNotContact.includes(post.author.toLowerCase())) {
      dropped.push({ post, reason: 'author is on the do-not-contact list' })
      continue
    }
    if (post.createdAt.getTime() < oldestAllowed) {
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
    if (seenFingerprints.includes(fingerprint)) {
      dropped.push({ post, reason: 'duplicate of another post' })
      continue
    }
    seenFingerprints.push(fingerprint)

    const rules = analysePost(post)

    if (rules.language && !ENGLISH.includes(rules.language)) {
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
