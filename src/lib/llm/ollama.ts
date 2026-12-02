/**
 * A model running on your own machine, through Ollama.
 *
 * Costs nothing and nothing leaves the computer, which makes it the nicest
 * option while building. The catch is that it cannot run on a hosting
 * platform, so the deployed app uses Groq or replays saved answers instead.
 *
 * Fair warning: a small local model scores posts acceptably but writes
 * noticeably flatter messages than a larger one.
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
