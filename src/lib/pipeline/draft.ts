/**
 * Drafting: suggests the first message, shaped by the market.
 *
 * Two gates before the model is asked for anything. A lead the market does
 * not allow outreach for never gets a draft, and the reason is returned so
 * the queue can explain itself. A lead flagged sensitive gets a different
 * prompt that offers sympathy and asks for nothing.
 *
 * Every draft carries the list of constraints that shaped it, so a reviewer
 * can see why it reads the way it does instead of guessing.
 *
 * Drafts are written one at a time for the same reason triage batches are:
 * free tiers cap tokens per minute and a burst just earns 429s. The gates
 * run before the provider is touched, so a blocked lead costs nothing.
 */

import { getProvider } from '../llm'
import { draftSystem, draftUser } from '../llm/prompts'
import type { Market } from '../markets'
import { blockReason } from '../markets'
import type { Draft, Lead } from '../types'

const MIN_SCORE = 50

export interface DraftOutcome {
  lead: Lead
  draft: Draft | null
  blocked: string | null
}

function constraintsFor(market: Market, lead: Lead): string[] {
  const out = [`Market: ${market.label} (${market.regulator})`]

  if (lead.triage.sensitive) {
    out.push('Sensitive post: sympathy only, no ask, no mention of business')
  } else if (!market.canMentionProduct) {
    out.push('No product mention allowed on first contact')
  } else {
    out.push('May identify the employer, but no product or price detail')
  }

  out.push('Two sentences, 40 words maximum')
  out.push('Must refer to something specific the person wrote')
  return out
}

export async function draftFor(lead: Lead, market: Market): Promise<DraftOutcome> {
  const blocked = blockReason(market, lead.triage.event)
  if (blocked) return { lead, draft: null, blocked }

  if (!lead.triage.aboutAuthor) {
    return { lead, draft: null, blocked: 'The event happened to someone else, not this author.' }
  }
  if (lead.triage.score < MIN_SCORE) {
    return {
      lead,
      draft: null,
      blocked: `Confidence is only ${lead.triage.score}, below the ${MIN_SCORE} threshold for drafting.`,
    }
  }

  const provider = getProvider('draft')
  const constraints = constraintsFor(market, lead)

  const message = await provider.complete({
    system: draftSystem(market, lead.triage.sensitive),
    user: draftUser(lead),
    json: false,
    maxTokens: 800,
    temperature: 0.7,
    effort: 'low',
  })

  return {
    lead,
    draft: {
      leadId: lead.id,
      message: message.trim().replace(/^["']|["']$/g, ''),
      market: market.id,
      constraints,
      model: provider.model,
      createdAt: new Date(),
    },
    blocked: null,
  }
}

export async function draftAll(leads: Lead[], market: Market): Promise<DraftOutcome[]> {
  const outcomes: DraftOutcome[] = []

  for (const lead of leads) {
    try {
      outcomes.push(await draftFor(lead, market))
    } catch (err) {
      outcomes.push({
        lead,
        draft: null,
        blocked: `Drafting failed: ${err instanceof Error ? err.message : String(err)}`,
      })
    }
  }

  return outcomes
}
