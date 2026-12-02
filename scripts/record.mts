/**
 * Runs the whole pipeline against the live APIs and saves the result as
 * fixtures, so the demo can replay it for free afterwards.
 *
 * Needs a live provider:
 *   LLM_PROVIDER=groq GROQ_API_KEY=... npx tsx scripts/record.mts
 *
 * Writes src/fixtures/posts.json (the collected posts) and adds to
 * src/fixtures/llm.json (the model's answers).
 */

import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { collect } from '../src/lib/sources'
import { filterPosts } from '../src/lib/rules'
import { triage } from '../src/lib/pipeline/triage'
import { draftAll } from '../src/lib/pipeline/draft'
import { MARKETS } from '../src/lib/markets'
import { PLATFORMS } from '../src/lib/types'

process.env.LLM_RECORD = '1'

// Spread across all four categories on purpose. A narrow set skews heavily
// towards bereavement, which is the one category most markets block, and the
// recorded demo then shows nothing but refusals.
const KEYWORDS = [
  'we welcomed our',
  'our baby girl arrived',
  'just had a baby',
  'became a dad',
  'got the keys to our first home',
  'completed on our house',
  'first time buyer',
  'closing on our house',
  'started my own business',
  'launched my business',
  'first paying customer',
  'quit my job to start',
  'my dad passed away',
  'my mum passed away',
]

if ((process.env.LLM_PROVIDER ?? 'fixtures') === 'fixtures') {
  console.error('Set LLM_PROVIDER=groq (or ollama) and a key. Recording needs a live provider.')
  process.exit(1)
}

console.log('collecting...')
const collected = await collect([...PLATFORMS], { keywords: KEYWORDS, limit: 60, maxAgeDays: 30 })
console.log(`  ${collected.posts.length} posts`, collected.errors, collected.skipped)

const { candidates, dropped } = filterPosts(collected.posts, { maxAgeDays: 30 })
console.log(`  ${dropped.length} dropped, ${candidates.length} candidates`)

console.log('triaging...')
const leads = await triage(candidates)
const scored = leads.filter((l) => l.triage.score >= 50)
console.log(`  ${scored.length} of ${leads.length} scored 50 or above`)

console.log('drafting for every market...')
for (const market of MARKETS) {
  const outcomes = await draftAll(scored, market)
  const written = outcomes.filter((o) => o.draft).length
  console.log(`  ${market.id}: ${written} drafted, ${outcomes.length - written} blocked`)
}

writeFileSync(
  join(process.cwd(), 'src', 'fixtures', 'posts.json'),
  `${JSON.stringify(collected.posts, null, 2)}\n`,
)

console.log('\nrecorded. set LLM_PROVIDER=fixtures to replay for free.')
