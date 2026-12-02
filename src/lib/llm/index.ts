/**
 * Picks which model to use for each job.
 *
 * There are two jobs and they are not the same. Scoring runs over every post
 * that survived the rules and is fairly mechanical. Writing a message runs
 * only on the few that matter and is where quality actually shows. So each
 * can be pointed at a different model through configuration, without touching
 * any code.
 *
 * It defaults to replaying saved answers. That way someone who has just
 * cloned this, and the hosted demo, both work straight away with no API key
 * and no bill.
 *
 * With LLM_RECORD=1 a live provider gets wrapped so its answers are saved to
 * disk for replaying later.
 */

import { fixturesProvider } from './fixtures'
import { recordingProvider } from './record'
import { groqProvider } from './groq'
import { ollamaProvider } from './ollama'
import type { Provider } from './types'

export type { Completion, Provider } from './types'
export { ProviderError } from './types'
export { promptKey, recordedCount } from './fixtures'

export type Stage = 'triage' | 'draft'

export function getProvider(stage: Stage): Provider {
  const provider = selectProvider(stage)
  return process.env.LLM_RECORD === '1' && provider.id !== 'fixtures'
    ? recordingProvider(provider)
    : provider
}

function selectProvider(stage: Stage): Provider {
  const kind = process.env.LLM_PROVIDER ?? 'fixtures'

  switch (kind) {
    case 'groq':
      return groqProvider(
        stage === 'draft'
          ? (process.env.GROQ_DRAFT_MODEL ?? process.env.GROQ_TRIAGE_MODEL)
          : process.env.GROQ_TRIAGE_MODEL,
      )
    case 'ollama':
      return ollamaProvider()
    case 'fixtures':
      return fixturesProvider()
    default:
      throw new Error(`Unknown LLM_PROVIDER "${kind}". Use fixtures, groq or ollama.`)
  }
}
