/**
 * The adapter registry and the collect step.
 *
 * Searches every requested platform at once. One platform failing or being
 * unconfigured never fails the run: its error is reported alongside the posts
 * that did come back, so a demo still works when Reddit credentials are
 * missing or an instance is down.
 */

import recordedPosts from '@/fixtures/posts.json'
import type { Platform, RawPost } from '../types'
import type { Query, Source } from './types'
import { bluesky } from './bluesky'
import { hackernews } from './hackernews'
import { mastodon } from './mastodon'
import { reddit } from './reddit'

export type { Query, Source } from './types'

export const SOURCES: Record<Platform, Source> = {
  reddit,
  bluesky,
  hackernews,
  mastodon,
}

export interface SourceFailure {
  platform: Platform
  message: string
}

export interface SourceSkipped {
  platform: Platform
  reason: string
}

export interface CollectResult {
  posts: RawPost[]
  errors: SourceFailure[]
  skipped: SourceSkipped[]
  /** True when the posts came from the recorded run rather than the APIs. */
  replay: boolean
}

/**
 * Serves the recorded run, narrowed to whatever was typed.
 *
 * Used when the model provider is fixtures, so the whole pipeline replays
 * consistently. Searching live while replaying recorded model answers would
 * mean asking about posts that were never recorded.
 */
function replayRecorded(platforms: Platform[], query: Query): CollectResult {
  const terms = query.keywords.map((k) => k.toLowerCase().replace(/^#/, ''))
  const wanted = new Set(platforms)

  const posts = (recordedPosts as unknown as RawPost[])
    .map((post) => ({ ...post, createdAt: new Date(post.createdAt) }))
    .filter((post) => wanted.has(post.platform))
    .filter((post) => {
      const text = `${post.title ?? ''} ${post.body}`.toLowerCase()
      return terms.some((term) => text.includes(term))
    })
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, query.limit)

  return { posts, errors: [], skipped: [], replay: true }
}

export async function collect(platforms: Platform[], query: Query): Promise<CollectResult> {
  if ((process.env.LLM_PROVIDER ?? 'fixtures') === 'fixtures') {
    return replayRecorded(platforms, query)
  }

  const errors: SourceFailure[] = []
  const skipped: SourceSkipped[] = []
  const ready: Source[] = []

  for (const id of platforms) {
    const source = SOURCES[id]
    if (!source.configured()) {
      skipped.push({ platform: id, reason: `${source.label} is missing credentials` })
      continue
    }
    ready.push(source)
  }

  const results = await Promise.allSettled(ready.map((source) => source.search(query)))

  const posts = new Map<string, RawPost>()
  results.forEach((result, i) => {
    const source = ready[i]
    if (result.status === 'rejected') {
      errors.push({
        platform: source.id,
        message: result.reason instanceof Error ? result.reason.message : String(result.reason),
      })
      return
    }
    for (const post of result.value) posts.set(post.id, post)
  })

  return {
    posts: [...posts.values()].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
    errors,
    skipped,
    replay: false,
  }
}
