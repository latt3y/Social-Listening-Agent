/**
 * Triage: asks the model the questions regex cannot answer.
 *
 * Posts go in batches so one call covers several, which keeps both the cost
 * and the number of round trips down. A batch that fails or comes back
 * malformed does not sink the run: those posts come through scored zero with
 * the failure as their reasoning, so the reviewer sees something went wrong
 * rather than silently losing them.
 *
 * Batches run one after another, not in parallel. Free tiers cap tokens per
 * minute and a single batch already approaches that, so firing them together
 * just earns a wall of 429s. Larger batches help as well, since the system
 * prompt is resent with every call and is the bulk of the overhead.
 *
 * Recording and replay use a batch of one. A cached answer is keyed by the
 * prompt, so a batch of sixteen only replays if those same sixteen posts
 * appear together again. One post per call means any subset replays, which
 * is what lets the recorded demo respond to whatever is typed.
 */

import { z } from 'zod'
import { getProvider } from '../llm'
import { TRIAGE_SYSTEM, triageUser } from '../llm/prompts'
import type { Candidate, Lead } from '../types'
import { EVENTS } from '../types'

const LIVE_BATCH_SIZE = 16
const REPLAY_BATCH_SIZE = 1

const Item = z.object({
  i: z.coerce.number().int(),
  event: z.enum(EVENTS).catch('none'),
  score: z.coerce.number().min(0).max(100).catch(0),
  aboutAuthor: z.coerce.boolean().catch(false),
  sensitive: z.coerce.boolean().catch(false),
  reasoning: z.string().catch(''),
})

const Response = z.union([
  z.object({ results: z.array(Item) }),
  z.array(Item).transform((results) => ({ results })),
])

function parseJson(raw: string): unknown {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/, '').trim()
  try {
    return JSON.parse(cleaned)
  } catch {
    return null
  }
}

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}

function failed(batch: Candidate[], model: string, message: string): Lead[] {
  return batch.map((candidate) => ({
    ...candidate,
    triage: {
      event: 'none' as const,
      score: 0,
      aboutAuthor: false,
      sensitive: false,
      reasoning: `Triage failed: ${message}`,
      model,
    },
  }))
}

export async function triage(candidates: Candidate[]): Promise<Lead[]> {
  if (!candidates.length) return []

  const provider = getProvider('triage')
  const replaying = provider.id === 'fixtures' || process.env.LLM_RECORD === '1'
  const batches = chunk(candidates, replaying ? REPLAY_BATCH_SIZE : LIVE_BATCH_SIZE)

  const results: Lead[][] = []

  for (const batch of batches) {
    results.push(
      await (async (): Promise<Lead[]> => {
        let raw: string
        try {
          raw = await provider.complete({
            system: TRIAGE_SYSTEM,
            user: triageUser(batch),
            json: true,
            maxTokens: 3000,
            temperature: 0,
          })
        } catch (err) {
          return failed(batch, provider.model, err instanceof Error ? err.message : String(err))
        }

        const parsed = Response.safeParse(parseJson(raw))
        if (!parsed.success) {
          return failed(batch, provider.model, 'the model returned an unexpected shape')
        }

        const byIndex = new Map(parsed.data.results.map((r) => [r.i, r]))

        return batch.map((candidate, i) => {
          const result = byIndex.get(i)
          if (!result) return failed([candidate], provider.model, 'no result for this post')[0]

          return {
            ...candidate,
            triage: {
              event: result.event,
              score: Math.round(result.score),
              aboutAuthor: result.aboutAuthor,
              sensitive: result.sensitive,
              reasoning: result.reasoning,
              model: provider.model,
            },
          }
        })
      })(),
    )
  }

  return results.flat().sort((a, b) => b.triage.score - a.triage.score)
}
