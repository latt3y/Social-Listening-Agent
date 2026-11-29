/**
 * Quick manual check that the adapters still talk to the live APIs.
 *
 * Run: npx tsx scripts/probe.mts
 * Platforms with missing credentials are reported as skipped, not failures.
 */

import { collect } from '../src/lib/sources'
import { PLATFORMS } from '../src/lib/types'

const keywords = process.argv.slice(2)
const query = keywords.length ? keywords : ['just had a baby', 'closing on our house', 'starting a business']

const result = await collect([...PLATFORMS], { keywords: query, limit: 40, maxAgeDays: 30 })

console.log('keywords:', query)
console.log('skipped:', result.skipped)
console.log('errors:', result.errors)

const counts: Record<string, number> = {}
for (const post of result.posts) counts[post.platform] = (counts[post.platform] ?? 0) + 1
console.log('posts:', result.posts.length, counts)

for (const post of result.posts.slice(0, 5)) {
  console.log(`\n[${post.platform}] @${post.author} ${post.createdAt.toISOString()}`)
  console.log((post.title ? `${post.title} :: ` : '') + post.body.slice(0, 160).replace(/\s+/g, ' '))
  console.log(post.url)
}
