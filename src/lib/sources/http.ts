/**
 * Shared fetch helpers for the adapters.
 *
 * Every outbound call gets a timeout and an honest User-Agent naming the
 * project, which is what the platforms ask for in their terms.
 */

export const USER_AGENT =
  process.env.REDDIT_USER_AGENT ?? 'social-listening-agent/0.1 (take-home project)'

export class SourceError extends Error {
  constructor(
    public platform: string,
    message: string,
  ) {
    super(`[${platform}] ${message}`)
  }
}

export async function getJson<T>(
  platform: string,
  url: string,
  init: RequestInit = {},
  timeoutMs = 10_000,
): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json', ...init.headers },
      cache: 'no-store',
    })

    if (!res.ok) {
      throw new SourceError(platform, `${res.status} ${res.statusText} for ${url}`)
    }
    return (await res.json()) as T
  } catch (err) {
    if (err instanceof SourceError) throw err
    if (err instanceof Error && err.name === 'AbortError') {
      throw new SourceError(platform, `timed out after ${timeoutMs}ms`)
    }
    throw new SourceError(platform, err instanceof Error ? err.message : String(err))
  } finally {
    clearTimeout(timer)
  }
}

export function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function phrase(keyword: string): string {
  return keyword.includes(' ') ? `"${keyword}"` : keyword
}

export function cutoff(maxAgeDays: number): Date {
  return new Date(Date.now() - maxAgeDays * 24 * 60 * 60 * 1000)
}
