/**
 * Fixtures provider: replays model output recorded earlier.
 *
 * This is the default, and it is why a fresh clone and the deployed demo both
 * work with no API key, no quota and no bill. Everything around it is real —
 * the rules, the scoring, the market logic, the review queue — only the model
 * call is replayed.
 *
 * Responses are keyed by a hash of the prompt, so a recorded answer is only
 * ever reused for the exact prompt that produced it. The model name is left
 * out of the key on purpose, so switching models still replays.
 *
 * Record with: npx tsx scripts/record.mts
 */

import { createHash } from 'node:crypto'
import recorded from '@/fixtures/llm.json'
import type { Completion, Provider } from './types'
import { ProviderError } from './types'

type RecordedResponses = Record<string, string>

const responses = recorded as RecordedResponses

export function key(system: string, user: string): string {
  return createHash('sha256').update(`${system}\n--\n${user}`).digest('hex').slice(0, 16)
}

export function fixturesProvider(): Provider {
  return {
    id: 'fixtures',
    label: 'Recorded fixtures',
    model: 'fixtures',

    available() {
      return true
    },

    async complete({ system, user }: Completion) {
      const hit = responses[key(system, user)]
      if (hit) return hit

      throw new ProviderError(
        'fixtures',
        'no recorded response for this prompt. Fixtures mode replays a recorded run; ' +
          'set LLM_PROVIDER=groq with a GROQ_API_KEY to search live.',
      )
    },
  }
}

export function recordedCount(): number {
  return Object.keys(responses).length
}
