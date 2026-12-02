/**
 * The contract every model provider follows.
 *
 * One method, on purpose. Everything the app needs from a model is: here are
 * some instructions, here is the thing to look at, give me text back. Keeping
 * it to that means swapping Groq for a model on your own machine, or for
 * saved answers from an earlier run, is a one-line change and nothing else in
 * the app notices.
 *
 * The one unusual field is effort. Some models think before they answer and
 * count that thinking against the length limit you set, so a short limit can
 * be spent entirely on thinking with nothing left for the answer. Providers
 * that cannot adjust it simply ignore the field.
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
