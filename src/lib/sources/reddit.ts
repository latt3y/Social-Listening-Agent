/**
 * Reddit adapter, using the official OAuth API.
 *
 * Reddit is the richest source for this task: people write about new babies,
 * house purchases and new businesses at length in topical subreddits. It is
 * the only adapter that needs credentials, and they are free and instant from
 * https://www.reddit.com/prefs/apps (create a "script" app).
 *
 * Uses the client_credentials grant, which reads public data only and acts as
 * no user. The token lasts an hour and is cached in module scope.
 */

import type { RawPost } from '../types'
import type { Query, Source } from './types'
import { USER_AGENT, cutoff, getJson } from './http'

interface TokenResponse {
  access_token: string
  expires_in: number
}

interface RedditPost {
  id: string
  author: string
  permalink: string
  title: string
  selftext: string
  created_utc: number
  subreddit: string
  over_18: boolean
}

interface RedditChild {
  data: RedditPost
}

interface RedditListingData {
  children: RedditChild[]
}

interface RedditListing {
  data: RedditListingData
}

interface CachedToken {
  value: string
  expiresAt: number
}

let cachedToken: CachedToken | null = null

async function getToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) {
    return cachedToken.value
  }

  const id = process.env.REDDIT_CLIENT_ID
  const secret = process.env.REDDIT_CLIENT_SECRET
  if (!id || !secret) throw new Error('Reddit credentials are not set')

  const res = await fetch('https://www.reddit.com/api/v1/access_token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': USER_AGENT,
    },
    body: 'grant_type=client_credentials',
    cache: 'no-store',
  })

  if (!res.ok) throw new Error(`Reddit auth failed: ${res.status} ${res.statusText}`)

  const token = (await res.json()) as TokenResponse
  cachedToken = {
    value: token.access_token,
    expiresAt: Date.now() + token.expires_in * 1000,
  }
  return cachedToken.value
}

export const reddit: Source = {
  id: 'reddit',
  label: 'Reddit',
  needsAuth: true,

  configured() {
    return Boolean(process.env.REDDIT_CLIENT_ID && process.env.REDDIT_CLIENT_SECRET)
  },

  async search({ keywords, limit, maxAgeDays }: Query): Promise<RawPost[]> {
    const token = await getToken()
    const since = cutoff(maxAgeDays)
    const query = keywords.map((k) => `"${k}"`).join(' OR ')

    const url = new URL('https://oauth.reddit.com/search')
    url.searchParams.set('q', query)
    url.searchParams.set('sort', 'new')
    url.searchParams.set('limit', String(Math.min(limit, 100)))
    url.searchParams.set('t', maxAgeDays <= 7 ? 'week' : 'month')
    url.searchParams.set('type', 'link')

    const listing = await getJson<RedditListing>('reddit', url.toString(), {
      headers: { Authorization: `Bearer ${token}` },
    })

    return listing.data.children
      .map((child) => child.data)
      .filter((p) => !p.over_18 && p.author !== '[deleted]')
      .map(
        (p): RawPost => ({
          id: `reddit:${p.id}`,
          platform: 'reddit',
          platformId: p.id,
          author: p.author,
          url: `https://www.reddit.com${p.permalink}`,
          authorUrl: `https://www.reddit.com/user/${p.author}`,
          title: p.title,
          body: p.selftext ?? '',
          createdAt: new Date(p.created_utc * 1000),
          context: `r/${p.subreddit}`,
        }),
      )
      .filter((p) => p.createdAt >= since)
  },
}
