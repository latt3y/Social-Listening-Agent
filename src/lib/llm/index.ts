/**
 * Picks the provider for a stage.
 *
 * Triage and drafting can run on different models: triage is high volume and
 * mostly mechanical once the rules have filtered, drafting is the part where
 * quality shows. Both are set by env, so changing either is a config change.
 *
 * Defaults to fixtures so nothing breaks without a key. With LLM_RECORD=1 a
 * live provider is wrapped so its answers are saved for later replay.
 */

import { fixturesProvider } from './fixtures'
import { recordingProvider } from './record'
import { groqProvider } from './groq'
import { ollamaProvider } from './ollama'
import type { Provider } from './types'

export type { Completion, Provider } from './types'
export { ProviderError } from './types'
export { key as fixtureKey, recordedCount } from './fixtures'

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
