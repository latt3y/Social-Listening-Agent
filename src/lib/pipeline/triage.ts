/**
 * Asks the model the questions our keyword rules cannot answer.
 *
 * Rules are good at spotting the words "had a baby". They are hopeless at
 * telling you whether the writer means a real baby, an earthquake, or their
 * sister's child. That judgement is what this file buys.
 *
 * We send several posts in one request, which costs less and means fewer
 * round trips. If a request fails, or the model sends back something we
 * cannot read, those posts still come through — scored zero, with the
 * problem written into the reasoning field. Better to show the reviewer that
 * something went wrong than to quietly lose the posts.
 *
 * Requests go one after another, never all at once. Free API tiers limit how
 * many tokens you may use per minute, and one request already comes close to
 * that limit, so firing them together just gets everything rejected. Bigger
 * batches help too, because the long instructions are resent every single
 * time and are most of what we pay for.
 *
 * When saving or replaying a run we drop to one post per request. A saved
 * answer is looked up by the exact text of the question, so a batch of
 * sixteen posts only replays if those same sixteen turn up together again.
 * One post per request means any mix of posts can be replayed, which is what
 * lets the saved demo answer whatever someone types.
 */

import { z } from 'zod'
import { getProvider } from '../llm'
import { TRIAGE_SYSTEM, triageUser } from '../llm/prompts'
import type { Candidate, Lead } from '../types'
import { EVENTS } from '../types'

const LIVE_BATCH_SIZE = 16
const REPLAY_BATCH_SIZE = 1

const TriageItemSchema = z.object({
  i: z.coerce.number().int(),
  event: z.enum(EVENTS).catch('none'),
  score: z.coerce.number().min(0).max(100).catch(0),
  aboutAuthor: z.coerce.boolean().catch(false),
  sensitive: z.coerce.boolean().catch(false),
  reasoning: z.string().catch(''),
})

// The model usually returns {"results":[...]}, but sometimes just [...].
// Accept either rather than failing a whole batch over the wrapper.
const TriageBatchSchema = z.union([
  z.object({ results: z.array(TriageItemSchema) }),
  z.array(TriageItemSchema).transform((results) => ({ results })),
])

function parseJson(raw: string): unknown {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```$/, '')
    .trim()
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

function failedBatch(batch: Candidate[], model: string, message: string): Lead[] {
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
          return failedBatch(
            batch,
            provider.model,
            err instanceof Error ? err.message : String(err),
          )
        }

        const parsed = TriageBatchSchema.safeParse(parseJson(raw))
        if (!parsed.success) {
          return failedBatch(batch, provider.model, 'the model returned an unexpected shape')
        }

        // The model is asked to echo each post's number back, so results are
        // matched up by number rather than by the order they arrive in.
        const byPostNumber: Record<number, (typeof parsed.data.results)[number]> = {}
        for (const result of parsed.data.results) byPostNumber[result.i] = result

        return batch.map((candidate, i) => {
          const result = byPostNumber[i]
          if (!result) return failedBatch([candidate], provider.model, 'no result for this post')[0]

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
