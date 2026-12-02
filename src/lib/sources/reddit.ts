/**
 * Reddit, read through its official API.
 *
 * Reddit is the best source here by some distance. People write about new
 * babies, house purchases and new businesses at real length in the subreddits
 * for those topics, rather than in a couple of lines.
 *
 * It is the only platform here that needs credentials. They are free and take
 * about two minutes from https://www.reddit.com/prefs/apps — create an app of
 * type "script". Without them this adapter reports itself as skipped and the
 * other three carry on.
 *
 * We log in as nobody rather than as a user: the client_credentials grant
 * reads public data only and cannot act on anyone's behalf. The token it
 * gives back lasts an hour and is kept in memory so we are not asking for a
 * fresh one on every search.
 *
 * Worth knowing for later: Reddit's free tier is for non-commercial use. An
 * insurer actually prospecting on it would need a paid agreement with Reddit.
 */

import type { RawPost } from '../types'
import type { SearchQuery, Source } from './types'
import { USER_AGENT, getJson, oldestAllowed } from './http'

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

  async search({ keywords, limit, maxAgeDays }: SearchQuery): Promise<RawPost[]> {
    const token = await getToken()
    const since = oldestAllowed(maxAgeDays)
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
