/**
 * Mastodon, read through a public hashtag feed.
 *
 * Searching Mastodon's full text needs a logged-in account, but the feed for
 * any given hashtag is open to anyone. So this adapter treats every keyword
 * as a hashtag: "just had a baby" becomes #justhadababy. That fits the
 * "keywords or hashtags" box in the UI and means no account is needed.
 *
 * The trade-off is that it only finds posts people chose to tag, which is far
 * fewer than the other platforms turn up.
 *
 * Any public Mastodon server works. Which one is set by MASTODON_INSTANCE.
 */

import type { RawPost } from '../types'
import type { SearchQuery, Source } from './types'
import { getJson, oldestAllowed, stripHtml } from './http'

interface MastodonAccount {
  acct: string
  url: string
}

interface MastodonStatus {
  id: string
  created_at: string
  content: string
  url: string
  sensitive: boolean
  account: MastodonAccount
}

function instance(): string {
  return (process.env.MASTODON_INSTANCE ?? 'https://mastodon.social').replace(/\/$/, '')
}

function toTag(keyword: string): string {
  return keyword.replace(/^#/, '').replace(/[^\p{L}\p{N}_]/gu, '')
}

export const mastodon: Source = {
  id: 'mastodon',
  label: 'Mastodon',
  needsAuth: false,

  configured() {
    return true
  },

  async search({ keywords, limit, maxAgeDays }: SearchQuery): Promise<RawPost[]> {
    const since = oldestAllowed(maxAgeDays)
    const perKeyword = Math.max(10, Math.ceil(limit / keywords.length))
    const byId: Record<string, RawPost> = {}

    for (const keyword of keywords) {
      const tag = toTag(keyword)
      if (!tag) continue

      const url = new URL(`${instance()}/api/v1/timelines/tag/${encodeURIComponent(tag)}`)
      url.searchParams.set('limit', String(Math.min(perKeyword, 40)))

      const statuses = await getJson<MastodonStatus[]>('mastodon', url.toString())

      for (const status of statuses) {
        const createdAt = new Date(status.created_at)
        if (createdAt < since) continue

        const body = stripHtml(status.content)
        if (!body) continue

        byId[status.id] = {
          id: `mastodon:${status.id}`,
          platform: 'mastodon',
          platformId: status.id,
          author: status.account.acct,
          url: status.url,
          authorUrl: status.account.url,
          title: null,
          body,
          createdAt,
          context: `#${tag}`,
        }
      }
    }

    return Object.values(byId)
  },
}
