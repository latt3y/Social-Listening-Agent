/**
 * Mastodon adapter, using a public hashtag timeline.
 *
 * Full-text search on Mastodon needs a logged-in account, but hashtag
 * timelines are open, so this adapter treats every keyword as a hashtag.
 * That suits the "keywords or hashtags" input and keeps it auth-free.
 *
 * Any public instance works. The default is set by MASTODON_INSTANCE.
 */

import type { RawPost } from '../types'
import type { Query, Source } from './types'
import { cutoff, getJson, stripHtml } from './http'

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

  async search({ keywords, limit, maxAgeDays }: Query): Promise<RawPost[]> {
    const since = cutoff(maxAgeDays)
    const perKeyword = Math.max(10, Math.ceil(limit / keywords.length))
    const out = new Map<string, RawPost>()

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

        out.set(status.id, {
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
        })
      }
    }

    return [...out.values()]
  },
}
