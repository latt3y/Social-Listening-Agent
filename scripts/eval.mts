/**
 * Scores the triage stage against hand-labelled real posts.
 *
 * eval/labelled.json is a frozen snapshot of 103 posts that all passed the
 * rule filter, each labelled by hand with whether it is a genuine lead and,
 * if not, why not. Freezing it matters: the live APIs return different posts
 * every day, so a moving dataset would make the numbers meaningless.
 *
 * Three approaches are compared on the same data:
 *   rules        every post that survives the filter is treated as a lead
 *   rules+strict as above, minus anything the caution patterns flagged
 *   model        triage decides, needing a confident, first-person event
 *
 * Run: npm run eval
 *
 * The model row needs a live provider. Without one, or with a model Groq
 * does not serve, the rule baselines still print and the model row says why
 * it is missing rather than failing the run.
 */

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { checkModel } from '../src/lib/llm/groq'

// Scripts run outside Next.js, which is what normally reads .env.local.
try {
  process.loadEnvFile('.env.local')
} catch {
  // No local env file. The rule baselines do not need one.
}
import { triage } from '../src/lib/pipeline/triage'
import type { Candidate, LifeEvent, RuleResult } from '../src/lib/types'

interface Label {
  lead: boolean
  event: LifeEvent
  tag: string
}

interface Labelled {
  id: string
  platform: string
  url: string
  title: string | null
  body: string
  createdAt: string
  rules: RuleResult
  label: Label
}

const MIN_SCORE = 50

const data = JSON.parse(
  readFileSync(join(process.cwd(), 'eval', 'labelled.json'), 'utf8'),
) as Labelled[]

interface Score {
  name: string
  tp: number
  fp: number
  fn: number
  tn: number
}

function score(name: string, predictions: boolean[]): Score {
  let tp = 0
  let fp = 0
  let fn = 0
  let tn = 0

  data.forEach((item, i) => {
    const predicted = predictions[i]
    if (predicted && item.label.lead) tp++
    else if (predicted && !item.label.lead) fp++
    else if (!predicted && item.label.lead) fn++
    else tn++
  })

  return { name, tp, fp, fn, tn }
}

function report(s: Score) {
  const precision = s.tp + s.fp ? s.tp / (s.tp + s.fp) : 0
  const recall = s.tp + s.fn ? s.tp / (s.tp + s.fn) : 0
  const f1 = precision + recall ? (2 * precision * recall) / (precision + recall) : 0
  const pct = (n: number) => `${(n * 100).toFixed(0)}%`.padStart(5)

  console.log(
    `${s.name.padEnd(14)} precision ${pct(precision)}   recall ${pct(recall)}   F1 ${pct(f1)}` +
      `   (${s.tp} found, ${s.fp} false alarms, ${s.fn} missed)`,
  )
}

const leads = data.filter((d) => d.label.lead).length
console.log(`${data.length} labelled posts, ${leads} genuine leads\n`)

const rulesOnly = score(
  'rules',
  data.map(() => true),
)
const rulesStrict = score(
  'rules+strict',
  data.map((d) => d.rules.cautions.length === 0),
)

report(rulesOnly)
report(rulesStrict)

const provider = process.env.LLM_PROVIDER ?? 'fixtures'

if (provider === 'fixtures') {
  console.log('\nmodel          skipped: set LLM_PROVIDER=groq with a key to score the model')
  process.exit(0)
}

if (provider === 'groq') {
  const model = process.env.GROQ_TRIAGE_MODEL ?? 'openai/gpt-oss-120b'
  const check = await checkModel(model)
  if (!check.ok) {
    console.log(`\nmodel          skipped: ${check.reason}`)
    if (check.available.length) {
      const usable = check.available.filter((id) => !/whisper|tts|guard|orpheus/i.test(id))
      console.log(`               usable models: ${usable.join(', ')}`)
    }
    process.exit(0)
  }
}

const candidates: Candidate[] = data.map((d) => ({
  id: d.id,
  platform: d.platform as Candidate['platform'],
  platformId: d.id,
  author: 'eval',
  url: d.url,
  authorUrl: d.url,
  title: d.title,
  body: d.body,
  createdAt: new Date(d.createdAt),
  context: null,
  rules: d.rules,
}))

const scored = await triage(candidates)
const triageById: Record<string, (typeof scored)[number]['triage']> = {}
for (const lead of scored) triageById[lead.id] = lead.triage

const model = score(
  'model',
  data.map((d) => {
    const result = triageById[d.id]
    return Boolean(
      result && result.event !== 'none' && result.aboutAuthor && result.score >= MIN_SCORE,
    )
  }),
)
report(model)

console.log('\nwhere the model still gets it wrong:')
const misses: Record<string, number> = {}
data.forEach((d) => {
  const result = triageById[d.id]
  const predicted = Boolean(
    result && result.event !== 'none' && result.aboutAuthor && result.score >= MIN_SCORE,
  )
  if (predicted === d.label.lead) return
  const kind = d.label.lead ? 'missed a real lead' : `false alarm: ${d.label.tag}`
  misses[kind] = (misses[kind] ?? 0) + 1
})
for (const [kind, n] of Object.entries(misses).sort((a, b) => b[1] - a[1])) {
  console.log(`  ${String(n).padStart(3)}  ${kind}`)
}
