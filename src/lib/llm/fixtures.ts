/**
 * Replays answers a model gave us earlier, instead of asking it again.
 *
 * This is the default, and it is why a fresh clone and the hosted demo both
 * work with no API key, no quota and no bill. Everything around it is real —
 * the rules, the scoring, the country rules, the review queue. The only thing
 * being replayed is the model's answer.
 *
 * Answers are filed under a fingerprint of the exact question that produced
 * them, so a saved answer is only ever reused for the identical question. The
 * model's name is deliberately left out of that fingerprint, so switching
 * models still replays.
 *
 * Save a fresh set with: npm run record
 */

import { createHash } from 'node:crypto'
import recorded from '@/fixtures/llm.json'
import type { Completion, Provider } from './types'
import { ProviderError } from './types'

type RecordedResponses = Record<string, string>

const responses = recorded as RecordedResponses

export function promptKey(system: string, user: string): string {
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
      const hit = responses[promptKey(system, user)]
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
