/**
 * The adapter registry and the collect step.
 *
 * Searches every requested platform at once. One platform failing or being
 * unconfigured never fails the run: its error is reported alongside the posts
 * that did come back, so a demo still works when Reddit credentials are
 * missing or an instance is down.
 */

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

export interface CollectResult {
  posts: RawPost[]
  errors: Array<{ platform: Platform; message: string }>
  skipped: Array<{ platform: Platform; reason: string }>
}

export async function collect(platforms: Platform[], query: Query): Promise<CollectResult> {
  const errors: CollectResult['errors'] = []
  const skipped: CollectResult['skipped'] = []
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
  }
}
