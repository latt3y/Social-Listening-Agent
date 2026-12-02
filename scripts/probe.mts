/**
 * Manual check that the adapters still talk to the live APIs, and a look at
 * what the rule pass does to the results.
 *
 * Run: npx tsx scripts/probe.mts ["keyword one" "keyword two"]
 */

import { collect } from '../src/lib/sources'
import { filterPosts } from '../src/lib/rules'
import { PLATFORMS } from '../src/lib/types'

const args = process.argv.slice(2)
const keywords = args.length
  ? args
  : ['just had a baby', 'closing on our house', 'starting a business', 'my dad passed away']

const result = await collect([...PLATFORMS], { keywords, limit: 60, maxAgeDays: 30 })

console.log('keywords:', keywords)
if (result.skipped.length) console.log('skipped:', result.skipped)
if (result.errors.length) console.log('errors:', result.errors)

const counts: Record<string, number> = {}
for (const post of result.posts) counts[post.platform] = (counts[post.platform] ?? 0) + 1
console.log(`\ncollected: ${result.posts.length}`, counts)

const { candidates, dropped } = filterPosts(result.posts, { maxAgeDays: 30 })

const reasons: Record<string, number> = {}
for (const d of dropped) reasons[d.reason] = (reasons[d.reason] ?? 0) + 1
console.log(`dropped:   ${dropped.length}`)
for (const [reason, n] of Object.entries(reasons).sort((a, b) => b[1] - a[1])) {
  console.log(`  ${String(n).padStart(3)}  ${reason}`)
}

console.log(`candidates: ${candidates.length}\n`)
for (const c of candidates.slice(0, 8)) {
  console.log(`[${c.platform}] @${c.author}  ${c.rules.matched.join(', ')}`)
  if (c.rules.cautions.length) console.log(`  cautions: ${c.rules.cautions.join(', ')}`)
  console.log(
    `  ${[c.title, c.body].filter(Boolean).join(' :: ').slice(0, 170).replace(/\s+/g, ' ')}`,
  )
  console.log(`  ${c.url}\n`)
}
