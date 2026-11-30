/**
 * Step 1: collect and filter.
 *
 * The pipeline is split across three routes so no single request approaches
 * Vercel's function timeout, and so the UI can show the funnel narrowing
 * instead of a spinner. This step involves no model and costs nothing.
 */

import { NextResponse } from 'next/server'
import { getMarket } from '@/lib/markets'
import { filter } from '@/lib/rules'
import { CollectRequest } from '@/lib/schemas'
import { collect } from '@/lib/sources'

export const maxDuration = 60

export async function POST(request: Request) {
  const parsed = CollectRequest.safeParse(await request.json())
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })
  }

  const { keywords, platforms, limit } = parsed.data
  const market = getMarket(parsed.data.market)

  const collected = await collect(platforms, {
    keywords,
    limit,
    maxAgeDays: market.maxAgeDays,
  })

  const { candidates, dropped } = filter(collected.posts, { maxAgeDays: market.maxAgeDays })

  const reasons: Record<string, number> = {}
  for (const item of dropped) reasons[item.reason] = (reasons[item.reason] ?? 0) + 1

  return NextResponse.json({
    candidates,
    stats: {
      collected: collected.posts.length,
      dropped: dropped.length,
      candidates: candidates.length,
      reasons,
    },
    errors: collected.errors,
    skipped: collected.skipped,
    replay: collected.replay,
  })
}
