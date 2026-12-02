/**
 * Step two: have the model read what survived and score it.
 *
 * Takes the posts step one kept and hands back the same posts with a verdict
 * attached, sorted with the most promising first.
 */

import { NextResponse } from 'next/server'
import { getProvider } from '@/lib/llm'
import { triage } from '@/lib/pipeline/triage'
import { TriageRequest } from '@/lib/schemas'

export const maxDuration = 60

export async function POST(request: Request) {
  const parsed = TriageRequest.safeParse(await request.json())
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })
  }

  try {
    const leads = await triage(parsed.data.candidates)
    const provider = getProvider('triage')

    return NextResponse.json({
      leads,
      provider: { id: provider.id, label: provider.label, model: provider.model },
    })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 502 },
    )
  }
}
