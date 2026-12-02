/**
 * The words we look for, and the words that make us doubt what we found.
 *
 * EVENT_PATTERNS catches the obvious cases cheaply — someone writing "we just
 * had a baby" is easy to spot. That alone throws away most of what we collect
 * before any model is involved.
 *
 * These are not meant to be clever, and they are not. They are beaten by
 * negation, by past tense, by jokes, and by people talking about somebody
 * else's life. CAUTIONS is the list of phrases hinting that one of those is
 * happening. The rules do not try to settle it; they raise a hand, and the
 * model decides.
 *
 * PROMOTIONAL catches accounts marketing at a topic rather than living it —
 * business coaches posting about starting a business, and so on.
 *
 * All of it is plain data, so you can change what we look for without reading
 * any of the code that does the looking.
 */

import type { LifeEvent } from '../types'

export interface EventPattern {
  event: LifeEvent
  patterns: RegExp[]
}

export interface Caution {
  label: string
  pattern: RegExp
}

export const EVENT_PATTERNS: EventPattern[] = [
  {
    event: 'new_baby',
    patterns: [
      /\b(just |we |i )?(had|having|expecting) (a|our|my) (baby|son|daughter|girl|boy|child)\b/i,
      /\b(gave|giving) birth\b/i,
      /\bnewborn\b/i,
      /\bbaby (girl|boy)\b/i,
      /\bit'?s a (boy|girl)\b/i,
      /\bdue (date|in \w+)\b/i,
      /\bpregnan(t|cy)\b/i,
      /\b(maternity|paternity) leave\b/i,
      /\bfirst[- ]time (dad|mum|mom|parent|father|mother)\b/i,
      /\bwelcomed? (our|my) (first|second|third|new)?\s?(baby|son|daughter|child)\b/i,
    ],
  },
  {
    event: 'buying_house',
    patterns: [
      /\b(bought|buying|purchas(ed|ing)) (a|our|my|their) (house|home|flat|apartment|place)\b/i,
      /\bclosing on (a|our|the|my) (house|home|place)\b/i,
      /\bgot the keys\b/i,
      /\bfirst[- ]time (home ?)?buyers?\b/i,
      /\bmortgage (approved|offer|application|accepted)\b/i,
      /\bunder offer\b/i,
      /\bexchanged contracts\b/i,
      /\bcompletion day\b/i,
      /\bnew home ?owners?\b/i,
      /\bmoving into (our|my) (new|first)\b/i,
    ],
  },
  {
    event: 'losing_parent',
    patterns: [
      /\b(my|our) (dad|mum|mom|father|mother|parent)\b[^.!?]{0,40}\b(died|passed away|passed on|passed)\b/i,
      /\blost (my|our) (dad|mum|mom|father|mother)\b/i,
      /\b(dad|mum|mom|father|mother)'?s funeral\b/i,
      /\bbereave(d|ment)\b/i,
      /\bgrieving (my|our) (dad|mum|mom|father|mother)\b/i,
    ],
  },
  {
    event: 'starting_business',
    patterns: [
      /\b(started|starting|launched|launching|founded) (a|my|our) (business|company|startup|shop|studio|agency|practice)\b/i,
      /\bwent full[- ]time on\b/i,
      /\bquit my job to\b/i,
      /\bsole trader\b/i,
      /\bregistered (my|our|the) (company|business|llc|ltd)\b/i,
      /\bfirst (paying )?customer\b/i,
      /\bgoing self[- ]employed\b/i,
      /\bnew venture\b/i,
    ],
  },
]

export const CAUTIONS: Caution[] = [
  {
    label: 'negation',
    pattern: /\b(not|never|no longer|isn'?t|aren'?t|don'?t|won'?t|didn'?t|can'?t)\b/i,
  },
  {
    label: 'someone else',
    pattern:
      /\b(my (friend|sister|brother|cousin|colleague|co-?worker|mate|neighbou?r)|a friend|someone i know|his|her|their)\b/i,
  },
  {
    label: 'hypothetical',
    pattern:
      /\b(if|when i|someday|some day|one day|hoping to|planning to|thinking about|considering|would like to|want to)\b/i,
  },
  {
    label: 'past',
    pattern: /\b(years? ago|months? ago|back in (19|20)\d{2}|in (19|20)\d{2}|last year)\b/i,
  },
]

export const PROMOTIONAL: RegExp[] = [
  /\b(buy now|sign ?up|subscribe|dm me|link in bio|check out (my|our)|discount|free trial|webinar|my course|coaching|e-?book|limited time|shop now)\b/i,
  /\b(we help|we work with|our clients|book a call|get started today)\b/i,
]

export const FIRST_PERSON = /\b(i|i'?m|i'?ve|i'?ll|my|we|we'?re|we'?ve|our|us)\b/i
