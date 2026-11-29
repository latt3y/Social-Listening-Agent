/**
 * Outreach rules per market.
 *
 * Not legal advice. This is a simplified model of rules a compliance team
 * would own. It is plain data in one file so they can change it without
 * touching code, and every value would need proper sign-off before real use.
 *
 * The brief never said which market Amanet sells in, and the answer changes
 * what a first message may say. So the market is picked at runtime and really
 * does change behaviour: which events are allowed, whether a draft can mention
 * a product, what must be disclosed, and how long data is kept.
 */

import type { LifeEvent } from './types'

export interface Market {
  id: string
  label: string
  regulator: string
  allowedEvents: LifeEvent[]
  canMentionProduct: boolean
  disclosure: string | null
  maxAgeDays: number
  retentionDays: number
  lawfulBasis: string
  tone: string
  notes: string
}

export const MARKETS: Market[] = [
  {
    id: 'uk',
    label: 'United Kingdom',
    regulator: 'FCA',
    allowedEvents: ['new_baby', 'buying_house', 'starting_business'],
    canMentionProduct: false,
    disclosure: null,
    maxAgeDays: 30,
    retentionDays: 30,
    lawfulBasis: 'UK GDPR Art. 6(1)(f) legitimate interests, balancing test required',
    tone: [
      'Do not mention insurance, cover, policies, protection or any financial product.',
      'A first approach that mentions a financial product is a financial promotion and needs prior approval this tool cannot give.',
      'Write a warm, genuine reply to what the person actually said.',
      'The goal is a reply, not a sale.',
    ].join(' '),
    notes:
      'Financial promotion rules keep first contact non-product. Bereavement is excluded under Consumer Duty vulnerability expectations.',
  },
  {
    id: 'eu',
    label: 'European Union',
    regulator: 'EIOPA and national supervisors (IDD)',
    allowedEvents: ['new_baby', 'buying_house', 'starting_business'],
    canMentionProduct: false,
    disclosure: null,
    maxAgeDays: 30,
    retentionDays: 30,
    lawfulBasis: 'GDPR Art. 6(1)(f) legitimate interests, documented balancing test',
    tone: [
      'Do not mention insurance, cover, policies or any financial product.',
      'Under the Insurance Distribution Directive, talking about a product triggers disclosure and demands-and-needs duties a cold message cannot meet.',
      'Write a warm, genuine reply to what the person actually said.',
    ].join(' '),
    notes:
      'IDD duties start as soon as a product comes up, so first contact stays clear of it. GDPR data minimisation drives the short retention window.',
  },
  {
    id: 'us',
    label: 'United States',
    regulator: 'State insurance departments and NAIC model rules',
    allowedEvents: ['new_baby', 'buying_house', 'starting_business', 'losing_parent'],
    canMentionProduct: true,
    disclosure:
      'I work for Amanet, a life insurance company. Happy to talk, and equally happy if now is not the time.',
    maxAgeDays: 60,
    retentionDays: 90,
    lawfulBasis: 'Public information; state UDAP and anti-rebating rules apply',
    tone: [
      'You may say briefly who you work for, but do not pitch, quote or describe a specific policy.',
      'Licensing is state by state, so never imply you can advise or sell in the reader’s state.',
      'Lead with the person, not the product. One short, specific message.',
    ].join(' '),
    notes:
      'Saying who you work for is fine; product or price talk is not, because licensing varies by state. Bereavement is allowed but always takes the sensitive path.',
  },
  {
    id: 'ca',
    label: 'Canada',
    regulator: 'CCIR and provincial regulators',
    allowedEvents: ['new_baby', 'buying_house', 'starting_business'],
    canMentionProduct: false,
    disclosure: null,
    maxAgeDays: 30,
    retentionDays: 60,
    lawfulBasis: 'PIPEDA; the public information exemption is narrow',
    tone: [
      'Do not mention insurance or any financial product.',
      'CASL treats commercial electronic messages strictly, so a first message must have no commercial purpose.',
      'Write a warm, genuine reply to what the person actually said.',
    ].join(' '),
    notes:
      'CASL is strict on commercial messages, so first contact carries none. PIPEDA’s public information exemption is narrower than people assume.',
  },
  {
    id: 'au',
    label: 'Australia',
    regulator: 'ASIC',
    allowedEvents: ['new_baby', 'buying_house', 'starting_business'],
    canMentionProduct: false,
    disclosure: null,
    maxAgeDays: 30,
    retentionDays: 60,
    lawfulBasis: 'Australian Privacy Principles; APP 3 limits collection',
    tone: [
      'Do not mention insurance or any financial product.',
      'Anything close to financial product advice triggers licensing and disclosure duties this tool cannot meet.',
      'Write a warm, genuine reply to what the person actually said.',
    ].join(' '),
    notes:
      'The line between information and financial product advice is thin under the Corporations Act, so first contact avoids the topic.',
  },
]

export const DEFAULT_MARKET = 'uk'

export function getMarket(id: string | null | undefined): Market {
  return MARKETS.find((m) => m.id === id) ?? MARKETS.find((m) => m.id === DEFAULT_MARKET)!
}

export function isAllowed(market: Market, event: LifeEvent): boolean {
  return market.allowedEvents.includes(event)
}

export function blockReason(market: Market, event: LifeEvent): string | null {
  if (isAllowed(market, event)) return null
  if (event === 'none') return 'No life event found in this post.'
  return `${market.label} (${market.regulator}) does not allow drafted outreach for this category. The signal is still shown so a person can decide.`
}
