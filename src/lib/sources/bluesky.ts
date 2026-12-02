/**
 * Bluesky adapter, using the public AT Protocol API.
 *
 * No key, no approval, no auth header. Good for hashtags, which is half of
 * what the brief asked the input to accept.
 *
 * Bluesky search treats a multi-word query as AND, so each keyword gets its
 * own request and multi-word keywords are quoted to match as a phrase.
 *
 * Note the host: public.api.bsky.app serves most public endpoints but returns
 * 403 on searchPosts. api.bsky.app serves it without auth.
 */

import type { RawPost } from '../types'
import type { Query, Source } from './types'
import { cutoff, getJson, phrase } from './http'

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

  async search({ keywords, limit, maxAgeDays }: Query): Promise<RawPost[]> {
    const since = cutoff(maxAgeDays)
    const perKeyword = Math.max(10, Math.ceil(limit / keywords.length))
    const out = new Map<string, RawPost>()

    for (const keyword of keywords) {
      const url = new URL(API)
      url.searchParams.set('q', phrase(keyword))
      url.searchParams.set('limit', String(Math.min(perKeyword, 100)))
      url.searchParams.set('sort', 'latest')

      const data = await getJson<BlueskySearchResponse>('bluesky', url.toString())

      for (const post of data.posts) {
        const id = rkey(post.uri)
        const createdAt = new Date(post.record.createdAt)
        if (createdAt < since) continue

        out.set(id, {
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
        })
      }
    }

    return [...out.values()]
  },
}
