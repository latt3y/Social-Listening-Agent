/**
 * Groq provider.
 *
 * Free tier, no card, fast. Get a key at https://console.groq.com/keys.
 * Models are set by env so they can be changed without touching code.
 *
 * The free tier caps tokens per minute, and a batch of posts gets close to
 * that on its own, so 429s are expected rather than exceptional. They are
 * retried using the delay Groq suggests, which it gives to a tenth of a
 * second in the error message.
 *
 * The gpt-oss models reason before answering and charge that reasoning to
 * max_tokens, so a short limit can be spent entirely on thinking and return
 * empty content. reasoning_effort controls it, and only those models accept
 * the parameter.
 *
 * checkModel asks which models are actually served before anything relies on
 * one. The default in this file was llama-3.3-70b-versatile for a while and
 * Groq does not serve it, which looked like a broken pipeline rather than a
 * bad model name. Scripts call this first and bow out cleanly instead.
 */

import Groq from 'groq-sdk'
import type { Completion, Provider } from './types'
import { ProviderError } from './types'

const DEFAULT_MODEL = 'openai/gpt-oss-120b'
const MAX_ATTEMPTS = 4

export interface ModelCheck {
  ok: boolean
  reason: string
  /** What the account can actually use, when we managed to ask. */
  available: string[]
}

/**
 * Is this model usable right now? Never throws: every failure is a reason.
 */
export async function checkModel(model: string): Promise<ModelCheck> {
  if (!process.env.GROQ_API_KEY) {
    return { ok: false, reason: 'GROQ_API_KEY is not set', available: [] }
  }

  let served: string[]
  try {
    const response = await getClient().models.list()
    served = (response.data ?? []).map((entry) => entry.id).filter(Boolean) as string[]
  } catch (err) {
    return {
      ok: false,
      reason: `could not reach Groq: ${err instanceof Error ? err.message : String(err)}`,
      available: [],
    }
  }

  if (!served.includes(model)) {
    return { ok: false, reason: `Groq does not serve "${model}"`, available: served }
  }

  return { ok: true, reason: 'ready', available: served }
}

function retryDelay(err: unknown): number | null {
  const message = err instanceof Error ? err.message : String(err)
  if (!/rate.?limit|429/i.test(message)) return null

  const suggested = message.match(/try again in ([\d.]+)s/i)
  return suggested ? Math.ceil(Number(suggested[1]) * 1000) + 500 : 20_000
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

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

    async complete({ system, user, json, maxTokens, temperature, effort }: Completion) {
      const supportsEffort = model.includes('gpt-oss')

      for (let attempt = 1; ; attempt++) {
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
            ...(effort && supportsEffort ? { reasoning_effort: effort } : {}),
          })

          const text = response.choices[0]?.message?.content
          if (!text) throw new ProviderError('groq', 'empty response')
          return text
        } catch (err) {
          if (err instanceof ProviderError) throw err

          const delay = retryDelay(err)
          if (delay === null || attempt >= MAX_ATTEMPTS) {
            throw new ProviderError('groq', err instanceof Error ? err.message : String(err))
          }
          await sleep(delay)
        }
      }
    },
  }
}
