/**
 * The list of platforms we can search, and the function that searches them.
 *
 * It asks every platform you picked at the same time, then puts all the
 * results together. If one platform breaks, the whole search still works:
 * the broken one reports why it failed and the others carry on. So the app
 * is still useful when Reddit has no credentials, or when a Mastodon server
 * is having a bad day.
 *
 * A note on two of the names in here, because they are easy to mix up:
 *   SOURCES  is the lookup table of all four platform adapters
 *   ready    is the shorter list of adapters that have what they need to run
 */

import recordedPosts from '@/fixtures/posts.json'
import type { Platform, RawPost } from '../types'
import type { SearchQuery, Source } from './types'
import { bluesky } from './bluesky'
import { hackernews } from './hackernews'
import { mastodon } from './mastodon'
import { reddit } from './reddit'

export type { SearchQuery, Source } from './types'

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
 * Hands back posts from the saved run instead of searching the internet.
 *
 * This is what happens when the app is set to replay mode. The whole run has
 * to be consistent: if we searched the live platforms but replayed saved
 * model answers, we would be asking the saved answers about posts they have
 * never seen, and nothing would line up.
 */
function replaySavedPosts(platforms: Platform[], query: SearchQuery): CollectResult {
  const terms = query.keywords.map((keyword) => keyword.toLowerCase().replace(/^#/, ''))

  const posts = (recordedPosts as unknown as RawPost[])
    .map((post) => ({ ...post, createdAt: new Date(post.createdAt) }))
    .filter((post) => platforms.includes(post.platform))
    .filter((post) => {
      const text = `${post.title ?? ''} ${post.body}`.toLowerCase()
      return terms.some((term) => text.includes(term))
    })
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, query.limit)

  return { posts, errors: [], skipped: [], replay: true }
}

export async function collect(platforms: Platform[], query: SearchQuery): Promise<CollectResult> {
  if ((process.env.LLM_PROVIDER ?? 'fixtures') === 'fixtures') {
    return replaySavedPosts(platforms, query)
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

  // Keyed by post id so the same post found twice only counts once.
  const byId: Record<string, RawPost> = {}

  results.forEach((result, i) => {
    const source = ready[i]
    if (result.status === 'rejected') {
      errors.push({
        platform: source.id,
        message: result.reason instanceof Error ? result.reason.message : String(result.reason),
      })
      return
    }
    for (const post of result.value) byId[post.id] = post
  })

  return {
    posts: Object.values(byId).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
    errors,
    skipped,
    replay: false,
  }
}
