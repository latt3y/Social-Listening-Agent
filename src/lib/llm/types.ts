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
  /**
   * How much the model should think before answering. Reasoning models spend
   * maxTokens on reasoning first, so writing tasks want this low or there is
   * nothing left for the answer. Providers that cannot set it ignore it.
   */
  effort?: 'low' | 'medium' | 'high'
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
