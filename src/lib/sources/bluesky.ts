/**
 * Bluesky, read through its public API.
 *
 * No key, no sign-up, no approval to wait for. It is also good at hashtags,
 * which is half of what the brief asked the search box to accept.
 *
 * Bluesky treats several words in one query as "find all of these", so each
 * keyword gets its own request, and anything with a space in it is quoted so
 * the whole phrase is matched rather than the loose words.
 *
 * Watch the hostname. public.api.bsky.app serves most public endpoints, but
 * refuses this one with a 403. api.bsky.app serves it happily without any
 * authentication. That cost a while to work out, hence the note.
 */

import type { RawPost } from '../types'
import type { SearchQuery, Source } from './types'
import { asPhrase, getJson, oldestAllowed } from './http'

const API = 'https://api.bsky.app/xrpc/app.bsky.feed.searchPosts'

interface BlueskyAuthor {
  handle: string
  displayName?: string
}

interface BlueskyRecord {
  text: string
  createdAt: string
}

interface BlueskyPost {
  uri: string
  author: BlueskyAuthor
  record: BlueskyRecord
}

interface BlueskySearchResponse {
  posts: BlueskyPost[]
}

function rkey(uri: string): string {
  return uri.split('/').pop() ?? uri
}

export const bluesky: Source = {
  id: 'bluesky',
  label: 'Bluesky',
  needsAuth: false,

  configured() {
    return true
  },

  async search({ keywords, limit, maxAgeDays }: SearchQuery): Promise<RawPost[]> {
    const since = oldestAllowed(maxAgeDays)
    const perKeyword = Math.max(10, Math.ceil(limit / keywords.length))
    const byId: Record<string, RawPost> = {}

    for (const keyword of keywords) {
      const url = new URL(API)
      url.searchParams.set('q', asPhrase(keyword))
      url.searchParams.set('limit', String(Math.min(perKeyword, 100)))
      url.searchParams.set('sort', 'latest')

      const data = await getJson<BlueskySearchResponse>('bluesky', url.toString())

      for (const post of data.posts) {
        const id = rkey(post.uri)
        const createdAt = new Date(post.record.createdAt)
        if (createdAt < since) continue

        byId[id] = {
          id: `bluesky:${id}`,
          platform: 'bluesky',
          platformId: id,
          author: post.author.handle,
          url: `https://bsky.app/profile/${post.author.handle}/post/${id}`,
          authorUrl: `https://bsky.app/profile/${post.author.handle}`,
          title: null,
          body: post.record.text,
          createdAt,
          context: null,
        }
      }
    }

    return Object.values(byId)
  },
}
