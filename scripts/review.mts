/**
 * Pre-push review: scans what is about to be pushed.
 *
 * Two passes with deliberately different authority.
 *
 * The secret scan is plain regex. It is deterministic, has no false
 * negatives worth worrying about for the patterns it knows, and a leaked key
 * is unrecoverable once pushed, so it blocks the push.
 *
 * The model pass asks Groq's free tier about bugs, leaks and performance. It
 * is useful and it is also wrong a fair amount, so it only ever warns.
 * Blocking a push on a hallucinated bug would teach everyone to reach for
 * --no-verify, which costs more than the review is worth.
 *
 * Runs with no key, no network and no cost. The model is checked before it
 * is used, and anything that makes it unusable — no key, a model Groq does
 * not serve, an unreachable API — skips that pass and says why. The secret
 * scan always runs, and the push is never blocked by a missing model.
 *
 * The two passes read different diffs. Secrets are scanned across
 * everything, because a key can be committed into any file. The model only
 * sees code: lockfiles, recorded fixtures and the labelled eval set are
 * thousands of lines of data that would eat the whole budget and push the
 * actual changes out of the prompt.
 *
 * Run: npm run review
 */

import { execSync } from 'node:child_process'
import { checkModel, groqProvider } from '../src/lib/llm/groq'

// Hooks run outside Next.js, which is what normally reads .env.local.
try {
  process.loadEnvFile('.env.local')
} catch {
  // No local env file. The secret scan does not need one.
}

const MAX_DIFF_CHARS = 24_000

/** Data, not logic. Excluded from the model pass only. */
const NOT_CODE = [
  ':(exclude)package-lock.json',
  ':(exclude)src/fixtures/*.json',
  ':(exclude)eval/*.json',
  ':(exclude)*.ico',
]

interface SecretPattern {
  label: string
  pattern: RegExp
}

interface Finding {
  severity: 'high' | 'medium' | 'low'
  kind: string
  file: string
  detail: string
}

interface ReviewResponse {
  findings: Finding[]
}

const SECRETS: SecretPattern[] = [
  { label: 'Groq key', pattern: /gsk_[A-Za-z0-9]{40,}/ },
  { label: 'Anthropic key', pattern: /sk-ant-[A-Za-z0-9_-]{20,}/ },
  { label: 'OpenAI key', pattern: /\bsk-[A-Za-z0-9]{32,}/ },
  { label: 'GitHub token', pattern: /\b(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})/ },
  { label: 'AWS access key', pattern: /\bAKIA[0-9A-Z]{16}\b/ },
  { label: 'Google API key', pattern: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { label: 'Slack token', pattern: /\bxox[baprs]-[A-Za-z0-9-]{10,}/ },
  { label: 'private key block', pattern: /-----BEGIN (RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----/ },
  {
    label: 'database URL with password',
    pattern: /\b(postgres(ql)?|mysql|mongodb(\+srv)?):\/\/[^\s:@/]+:[^\s@/]+@/,
  },
]

function cli(command: string): string {
  try {
    return execSync(command, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch {
    return ''
  }
}

/**
 * Works out which commits this push would actually send.
 *
 * Normally that is everything the branch has that its remote does not. If
 * the branch has never been pushed there is no remote to compare against, so
 * we fall back to the whole history.
 */
function pushRange(): string {
  const upstream = cli('git rev-parse --abbrev-ref --symbolic-full-name @{u}')
  if (upstream && cli(`git rev-parse ${upstream}`)) return `${upstream}..HEAD`

  const firstCommit = cli('git rev-list --max-parents=0 HEAD')
  return firstCommit ? `${firstCommit}..HEAD` : 'HEAD'
}

function addedLines(diff: string): string[] {
  return diff
    .split('\n')
    .filter((line) => line.startsWith('+') && !line.startsWith('+++'))
    .map((line) => line.slice(1))
}

function scanSecrets(diff: string): string[] {
  const hits: string[] = []
  for (const line of addedLines(diff)) {
    for (const secret of SECRETS) {
      if (secret.pattern.test(line)) {
        hits.push(`${secret.label}: ${line.trim().slice(0, 80)}`)
      }
    }
  }
  return hits.filter((hit, i) => hits.indexOf(hit) === i)
}

function scanEnvFiles(files: string[]): string[] {
  return files.filter((file) => /(^|\/)\.env/.test(file) && !file.endsWith('.env.example'))
}

const SYSTEM = `You review a git diff before it is pushed.

Report only things a careful reviewer would stop and mention. Look for:
- secrets, credentials or personal data committed by mistake
- bugs that would misbehave at runtime, especially unhandled errors and wrong conditions
- performance problems: work in a loop that should be batched, unbounded growth, requests fired in parallel against a rate limit
- anything that sends data somewhere it should not go

Ignore style, naming and formatting. Ignore anything you are unsure about.
An empty findings list is the correct answer for most diffs.

Return JSON: {"findings":[{"severity":"high|medium|low","kind":"short label","file":"path","detail":"one sentence"}]}`

async function modelReview(diff: string, model: string): Promise<Finding[]> {
  const provider = groqProvider(model)

  const truncated = diff.length > MAX_DIFF_CHARS
  if (truncated) {
    console.log(
      `review: diff is ${Math.round(diff.length / 1000)}k characters, ` +
        `only the first ${MAX_DIFF_CHARS / 1000}k go to the model`,
    )
  }
  const body = truncated ? `${diff.slice(0, MAX_DIFF_CHARS)}\n\n[diff truncated]` : diff

  const raw = await provider.complete({
    system: SYSTEM,
    user: body,
    json: true,
    maxTokens: 2000,
    temperature: 0,
    effort: 'low',
  })

  const parsed = JSON.parse(
    raw
      .trim()
      .replace(/^```(?:json)?/i, '')
      .replace(/```$/, ''),
  ) as ReviewResponse
  return Array.isArray(parsed.findings) ? parsed.findings : []
}

const range = pushRange()
const diff = cli(`git diff --unified=3 ${range}`)
const files = cli(`git diff --name-only ${range}`).split('\n').filter(Boolean)

if (!diff) {
  console.log('review: nothing new to push')
  process.exit(0)
}

console.log(`review: ${files.length} files in ${range}`)

const secrets = [...scanSecrets(diff), ...scanEnvFiles(files).map((f) => `env file staged: ${f}`)]

const codeDiff = cli(
  `git diff --unified=3 ${range} -- . ${NOT_CODE.map((path) => `'${path}'`).join(' ')}`,
)

if (secrets.length) {
  console.error('\n  PUSH BLOCKED — possible secret in this push\n')
  for (const hit of secrets) console.error(`   ${hit}`)
  console.error('\n  A pushed key must be treated as leaked and rotated. Remove it from history')
  console.error('  before pushing. To override: git push --no-verify\n')
  process.exit(1)
}

const model = process.env.GROQ_REVIEW_MODEL ?? 'openai/gpt-oss-120b'
const check = await checkModel(model)

if (!check.ok) {
  console.log(`review: model pass skipped — ${check.reason}`)
  if (check.available.length) {
    const usable = check.available.filter((id) => !/whisper|tts|guard|orpheus/i.test(id))
    console.log(`review: set GROQ_REVIEW_MODEL to one of: ${usable.join(', ')}`)
  }
  console.log('review: secret scan passed, push continues')
  process.exit(0)
}

try {
  const findings = await modelReview(codeDiff || diff, model)

  if (!findings.length) {
    console.log('review: no findings')
  } else {
    console.log(`\nreview: ${findings.length} thing(s) worth a look (warning only)\n`)
    for (const f of findings) {
      console.log(`   [${f.severity}] ${f.kind} — ${f.file}`)
      console.log(`     ${f.detail}`)
    }
    console.log('\n  These are suggestions from a model and are often wrong. Push continues.\n')
  }
} catch (err) {
  console.log(`review: model pass skipped (${err instanceof Error ? err.message : String(err)})`)
}

process.exit(0)
