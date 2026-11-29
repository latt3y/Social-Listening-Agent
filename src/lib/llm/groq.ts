/**
 * Groq provider.
 *
 * Free tier, no card, fast. Get a key at https://console.groq.com/keys.
 * Models are set by env so they can be changed without touching code.
 */

import Groq from 'groq-sdk'
import type { Completion, Provider } from './types'
import { ProviderError } from './types'

const DEFAULT_MODEL = 'llama-3.3-70b-versatile'

let client: Groq | null = null

function getClient(): Groq {
  if (!client) {
    const apiKey = process.env.GROQ_API_KEY
    if (!apiKey) throw new ProviderError('groq', 'GROQ_API_KEY is not set')
    client = new Groq({ apiKey })
  }
  return client
}

export function groqProvider(model = process.env.GROQ_TRIAGE_MODEL ?? DEFAULT_MODEL): Provider {
  return {
    id: 'groq',
    label: 'Groq',
    model,

    available() {
      return Boolean(process.env.GROQ_API_KEY)
    },

    async complete({ system, user, json, maxTokens, temperature }: Completion) {
      try {
        const response = await getClient().chat.completions.create({
          model,
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: user },
          ],
          max_tokens: maxTokens,
          temperature,
          ...(json ? { response_format: { type: 'json_object' as const } } : {}),
        })

        const text = response.choices[0]?.message?.content
        if (!text) throw new ProviderError('groq', 'empty response')
        return text
      } catch (err) {
        if (err instanceof ProviderError) throw err
        throw new ProviderError('groq', err instanceof Error ? err.message : String(err))
      }
    },
  }
}
