/**
 * Ollama provider, for local models.
 *
 * Costs nothing and nothing leaves the machine, which makes it the best
 * option while building. It cannot run on Vercel, so the deployed app uses
 * Groq or fixtures instead.
 */

import type { Completion, Provider } from './types'
import { ProviderError } from './types'

const DEFAULT_MODEL = 'llama3.1:8b'

function baseUrl(): string {
  return (process.env.OLLAMA_BASE_URL ?? 'http://localhost:11434').replace(/\/$/, '')
}

interface ChatMessage {
  content?: string
}

interface ChatResponse {
  message?: ChatMessage
}

export function ollamaProvider(model = process.env.OLLAMA_MODEL ?? DEFAULT_MODEL): Provider {
  return {
    id: 'ollama',
    label: 'Ollama (local)',
    model,

    available() {
      return Boolean(process.env.OLLAMA_BASE_URL ?? process.env.OLLAMA_MODEL)
    },

    async complete({ system, user, json, temperature }: Completion) {
      const response = await fetch(`${baseUrl()}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          stream: false,
          ...(json ? { format: 'json' } : {}),
          options: { temperature },
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: user },
          ],
        }),
        cache: 'no-store',
      })

      if (!response.ok) {
        throw new ProviderError('ollama', `${response.status} ${response.statusText}`)
      }

      const data = (await response.json()) as ChatResponse
      const text = data.message?.content
      if (!text) throw new ProviderError('ollama', 'empty response')
      return text
    },
  }
}
