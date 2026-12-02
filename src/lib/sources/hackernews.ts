/**
 * Hacker News adapter, using the public Algolia search API.
 *
 * No key and no rate limit worth worrying about. Multi-word keywords are
 * quoted, otherwise Algolia matches loose tokens and returns mostly noise.
 * Bodies come back as HTML and are stripped to plain text. Narrow signal: it is mostly
 * useful for "starting a business", which shows up constantly in Show HN and
 * in comment threads. Included mainly to prove a third platform costs one
 * small file.
 */

import type { RawPost } from '../types'
import type { Query, Source } from './types'
import { cutoff, getJson, phrase, stripHtml } from './http'

const API = 'https://hn.algolia.com/api/v1/search_by_date'

interface HackerNewsHit {
  objectID: string
  author: string
  title: string | null
  story_text: string | null
  comment_text: string | null
  created_at_i: number
}

interface HackerNewsSearchResponse {
  hits: HackerNewsHit[]
}

export const hackernews: Source = {
  id: 'hackernews',
  label: 'Hacker News',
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
      url.searchParams.set('query', phrase(keyword))
      url.searchParams.set('tags', '(story,comment)')
      url.searchParams.set('hitsPerPage', String(Math.min(perKeyword, 100)))
      url.searchParams.set('numericFilters', `created_at_i>${Math.floor(since.getTime() / 1000)}`)

      const data = await getJson<HackerNewsSearchResponse>('hackernews', url.toString())

      for (const hit of data.hits) {
        const body = stripHtml(hit.story_text ?? hit.comment_text ?? '')
        if (!body && !hit.title) continue

        out.set(hit.objectID, {
          id: `hackernews:${hit.objectID}`,
          platform: 'hackernews',
          platformId: hit.objectID,
          author: hit.author,
          url: `https://news.ycombinator.com/item?id=${hit.objectID}`,
          authorUrl: `https://news.ycombinator.com/user?id=${hit.author}`,
          title: hit.title ?? null,
          body,
          createdAt: new Date(hit.created_at_i * 1000),
          context: null,
        })
      }
    }

    return [...out.values()]
  },
}
