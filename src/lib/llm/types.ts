/**
 * The provider interface.
 *
 * One method, deliberately. Everything the pipeline needs is a system prompt,
 * a user prompt and some text back, so swapping Groq for a local model or for
 * recorded fixtures is a one-line change and nothing downstream notices.
 */

export interface Completion {
  system: string
  user: string
  json: boolean
  maxTokens: number
  temperature: number
}

export interface Provider {
  id: string
  label: string
  model: string
  available(): boolean
  complete(request: Completion): Promise<string>
}

export class ProviderError extends Error {
  constructor(
    public provider: string,
    message: string,
  ) {
    super(`[${provider}] ${message}`)
  }
}
