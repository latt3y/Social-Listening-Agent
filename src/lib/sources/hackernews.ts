/**
 * Hacker News, read through its public search API.
 *
 * No key needed and no rate limit worth worrying about.
 *
 * Two things to know. Multi-word keywords must be quoted, or the search
 * matches the words separately and hands back almost pure noise — searching
 * for "just had a baby" unquoted returned posts about money and business
 * accounts. And the text comes back as HTML, so it gets stripped to plain
 * text before anything else sees it.
 *
 * It is a narrow source. Realistically it only helps with "starting a
 * business", which comes up constantly in Show HN posts and comments. It is
 * here mostly to show that a third platform costs one small file.
 */

import type { RawPost } from '../types'
import type { SearchQuery, Source } from './types'
import { asPhrase, getJson, oldestAllowed, stripHtml } from './http'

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

  async search({ keywords, limit, maxAgeDays }: SearchQuery): Promise<RawPost[]> {
    const since = oldestAllowed(maxAgeDays)
    const perKeyword = Math.max(10, Math.ceil(limit / keywords.length))
    const byId: Record<string, RawPost> = {}

    for (const keyword of keywords) {
      const url = new URL(API)
      url.searchParams.set('query', asPhrase(keyword))
      url.searchParams.set('tags', '(story,comment)')
      url.searchParams.set('hitsPerPage', String(Math.min(perKeyword, 100)))
      url.searchParams.set('numericFilters', `created_at_i>${Math.floor(since.getTime() / 1000)}`)

      const data = await getJson<HackerNewsSearchResponse>('hackernews', url.toString())

      for (const hit of data.hits) {
        const body = stripHtml(hit.story_text ?? hit.comment_text ?? '')
        if (!body && !hit.title) continue

        byId[hit.objectID] = {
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
        }
      }
    }

    return Object.values(byId)
  },
}
