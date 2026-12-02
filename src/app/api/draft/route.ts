/**
 * Step three: suggest a message for each lead the country's rules allow.
 *
 * Nothing is sent. What comes back is a suggestion for a person to read, edit
 * and decide on, which is the second rule in the brief.
 */

import { NextResponse } from 'next/server'
import { getProvider } from '@/lib/llm'
import { getMarket } from '@/lib/markets'
import { draftAll } from '@/lib/pipeline/draft'
import { DraftRequest } from '@/lib/schemas'

export const maxDuration = 60

export async function POST(request: Request) {
  const parsed = DraftRequest.safeParse(await request.json())
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })
  }

  const market = getMarket(parsed.data.market)
  const outcomes = await draftAll(parsed.data.leads, market)
  const provider = getProvider('draft')

  return NextResponse.json({
    outcomes,
    market: { id: market.id, label: market.label, regulator: market.regulator },
    provider: { id: provider.id, label: provider.label, model: provider.model },
  })
}
