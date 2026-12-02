/**
 * The whole app on one page: the search form, the funnel counts, and the
 * queue of suggested messages waiting for a person to decide on.
 *
 * The three steps of the pipeline are called from here one after another,
 * rather than from a single request on the server. Two reasons. It lets the
 * page show the numbers shrinking as it goes, instead of a spinner. And it
 * keeps each request short, since hosts cut a serverless function off after
 * about a minute.
 *
 * A few names, since several things here sound alike:
 *   postJson     sends JSON to one of our own API routes. Named so it is not
 *                confused with a "post", which in this app means something
 *                somebody wrote on social media
 *   runSearch    starts the whole pipeline
 *   auditLog     the store of decisions a person has made
 *   runHistory   the store of past searches you can reopen
 *   outcomes     one entry per lead: the post, the verdict, and either a
 *                suggested message or the reason there is not one
 */

'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Funnel, type FunnelStats } from '@/components/Funnel'
import { LeadCard, type Outcome, type Review } from '@/components/LeadCard'
import { Pager } from '@/components/Pager'
import { RunHistory } from '@/components/RunHistory'
import { SearchPanel } from '@/components/SearchPanel'
import { DEFAULT_MARKET, getMarket } from '@/lib/markets'
import { auditStore, downloadAudit, type AuditEntry, type ExportFormat } from '@/lib/review'
import { runStore, type SavedRun } from '@/lib/runs'
import type { Candidate, Lead, Platform, ReviewDecision } from '@/lib/types'

type Phase = 'idle' | 'collecting' | 'triaging' | 'drafting' | 'done'

const PAGE_SIZE = 5

const EXPORT_FORMATS: Array<{ format: ExportFormat; label: string }> = [
  { format: 'json', label: 'JSON' },
  { format: 'csv', label: 'CSV' },
  { format: 'markdown', label: 'Markdown' },
]

interface ProviderInfo {
  id: string
  label: string
  model: string
}

interface ApiFailure {
  platform: string
  message: string
}

interface ApiSkipped {
  platform: string
  reason: string
}

interface CollectResponse {
  candidates: Candidate[]
  stats: FunnelStats
  errors: ApiFailure[]
  skipped: ApiSkipped[]
  replay: boolean
}

interface TriageResponse {
  leads: Lead[]
  provider: ProviderInfo
}

interface DraftResponse {
  outcomes: Outcome[]
  provider: ProviderInfo
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error ?? `${url} failed`)
  return data as T
}

export default function Page() {
  // Starts empty so the example text in the box is actually visible. The
  // preset buttons above it are how you fill it in quickly.
  const [keywords, setKeywords] = useState('')
  const [platforms, setPlatforms] = useState<Platform[]>(['bluesky', 'hackernews', 'mastodon'])
  const [market, setMarket] = useState(DEFAULT_MARKET)

  const [phase, setPhase] = useState<Phase>('idle')
  const [error, setError] = useState<string | null>(null)
  const [notices, setNotices] = useState<string[]>([])
  const [stats, setStats] = useState<FunnelStats | null>(null)
  const [triaged, setTriaged] = useState<number | null>(null)
  const [outcomes, setOutcomes] = useState<Outcome[]>([])
  const [provider, setProvider] = useState<ProviderInfo | null>(null)
  const [replay, setReplay] = useState(false)
  const [page, setPage] = useState(0)
  const [edits, setEdits] = useState<Record<string, string>>({})
  const [reviews, setReviews] = useState<Record<string, Review>>({})
  const [auditEntries, setAuditEntries] = useState<AuditEntry[]>([])
  const [runs, setRuns] = useState<SavedRun[]>([])
  const [activeRun, setActiveRun] = useState<string | null>(null)

  const auditLog = useMemo(() => auditStore(), [])
  const runHistory = useMemo(() => runStore(), [])

  useEffect(() => {
    auditLog.all().then(setAuditEntries)
    runHistory.all().then(setRuns)
  }, [auditLog, runHistory])

  const running = phase !== 'idle' && phase !== 'done'

  const drafted = useMemo(() => outcomes.filter((o) => o.draft).length, [outcomes])
  const blocked = useMemo(() => outcomes.filter((o) => !o.draft).length, [outcomes])
  const pending = useMemo(
    () => outcomes.filter((o) => o.draft && !reviews[o.lead.id]).length,
    [outcomes, reviews],
  )

  const pageCount = Math.ceil(outcomes.length / PAGE_SIZE)
  const visible = useMemo(
    () => outcomes.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE),
    [outcomes, page],
  )

  async function runSearch() {
    setPhase('collecting')
    setError(null)
    setNotices([])
    setStats(null)
    setTriaged(null)
    setOutcomes([])
    setReviews({})
    setPage(0)
    setEdits({})
    setActiveRun(null)

    const list = keywords
      .split('\n')
      .map((k) => k.trim())
      .filter(Boolean)

    try {
      const collected = await postJson<CollectResponse>('/api/collect', {
        keywords: list,
        platforms,
        market,
      })

      setStats(collected.stats)
      setReplay(collected.replay)
      setNotices([
        ...collected.skipped.map((s) => s.reason),
        ...collected.errors.map((e) => `${e.platform}: ${e.message}`),
      ])

      if (!collected.candidates.length) {
        setPhase('done')
        return
      }

      setPhase('triaging')
      const scored = await postJson<TriageResponse>('/api/triage', {
        candidates: collected.candidates,
      })
      setTriaged(scored.leads.length)
      setProvider(scored.provider)

      setPhase('drafting')
      const result = await postJson<DraftResponse>('/api/draft', {
        leads: scored.leads.filter((lead) => lead.triage.event !== 'none').slice(0, 25),
        market,
      })
      setOutcomes(result.outcomes)
      setEdits(
        Object.fromEntries(
          result.outcomes.filter((o) => o.draft).map((o) => [o.lead.id, o.draft!.message]),
        ),
      )
      setProvider(result.provider)
      setPhase('done')

      const saved: SavedRun = {
        id: `run-${Date.now()}`,
        at: new Date().toISOString(),
        keywords: list,
        platforms,
        market,
        replay: collected.replay,
        stats: collected.stats,
        triaged: scored.leads.length,
        outcomes: result.outcomes,
      }
      await runHistory.add(saved)
      setRuns(await runHistory.all())
      setActiveRun(saved.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setPhase('done')
    }
  }

  const review = useCallback(
    async (outcome: Outcome, decision: ReviewDecision, message: string) => {
      const { lead, draft } = outcome
      setReviews((current) => ({ ...current, [lead.id]: { decision, message } }))

      await auditLog.add({
        leadId: lead.id,
        at: new Date().toISOString(),
        decision,
        market,
        platform: lead.platform,
        author: lead.author,
        url: lead.url,
        event: lead.triage.event,
        score: lead.triage.score,
        reasoning: lead.triage.reasoning,
        triageModel: lead.triage.model,
        draftModel: draft?.model ?? null,
        suggested: draft?.message ?? null,
        approved: decision === 'approved' || decision === 'edited' ? message : null,
      })

      setAuditEntries(await auditLog.all())
    },
    [market, auditLog],
  )

  const restore = useCallback(
    async (run: SavedRun) => {
      setKeywords(run.keywords.join('\n'))
      setPlatforms(run.platforms)
      setMarket(run.market)
      setStats(run.stats)
      setTriaged(run.triaged)
      setOutcomes(run.outcomes)
      setReplay(run.replay)
      setEdits(
        Object.fromEntries(
          run.outcomes.filter((o) => o.draft).map((o) => [o.lead.id, o.draft!.message]),
        ),
      )
      setPage(0)
      setError(null)
      setNotices([])
      setPhase('done')
      setActiveRun(run.id)

      const entries = await auditLog.all()
      const leadIds = run.outcomes.map((outcome) => outcome.lead.id)
      setReviews(
        Object.fromEntries(
          entries
            .filter((entry) => leadIds.includes(entry.leadId))
            .map((entry) => [
              entry.leadId,
              { decision: entry.decision, message: entry.approved ?? entry.suggested ?? '' },
            ]),
        ),
      )
    },
    [auditLog],
  )

  const removeRun = useCallback(
    async (id: string) => {
      await runHistory.remove(id)
      setRuns(await runHistory.all())
      if (activeRun === id) setActiveRun(null)
    },
    [runHistory, activeRun],
  )

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Social Listening Agent</h1>
        <p className="text-sm text-muted">
          Finds people publicly discussing a life event and suggests a first message. Every
          suggestion is reviewed by a person. This app has no send button.
        </p>
        <p className="text-xs text-muted">
          Market rules: {getMarket(market).label} · {getMarket(market).regulator}
          {provider ? ` · model: ${provider.label} (${provider.model})` : ''}
        </p>
      </header>

      <SearchPanel
        keywords={keywords}
        platforms={platforms}
        market={market}
        running={running}
        onKeywords={setKeywords}
        onPlatforms={setPlatforms}
        onMarket={setMarket}
        onRun={runSearch}
      />

      <RunHistory runs={runs} activeId={activeRun} onRestore={restore} onRemove={removeRun} />

      {replay ? (
        <p className="rounded-lg border border-border bg-sunken px-3 py-2 text-xs text-muted">
          Replaying a recorded run, so this costs nothing and needs no API key. The rules,
          scoring, market logic and review queue are all real; only the model answers are
          replayed. Add a Groq key to search the platforms live.
        </p>
      ) : null}

      {running ? (
        <p className="text-sm text-muted">
          {phase === 'collecting' && 'Searching the platforms and applying the rule filters…'}
          {phase === 'triaging' && 'Scoring what survived the rules…'}
          {phase === 'drafting' && 'Drafting messages for the leads this market allows…'}
        </p>
      ) : null}

      {error ? (
        <p className="rounded-lg border border-accent bg-accent-soft px-3 py-2 text-sm text-accent">
          {error}
        </p>
      ) : null}

      {notices.length ? (
        <ul className="rounded-lg border border-border bg-sunken px-3 py-2 text-xs text-muted space-y-0.5">
          {notices.map((n) => (
            <li key={n}>· {n}</li>
          ))}
        </ul>
      ) : null}

      <Funnel
        stats={stats}
        triaged={triaged}
        drafted={outcomes.length ? drafted : null}
        blocked={outcomes.length ? blocked : null}
      />

      {outcomes.length ? (
        <section className="space-y-3">
          <h2 className="text-sm font-medium">
            Review queue
            <span className="text-muted font-normal"> · {pending} waiting on you</span>
          </h2>
          {visible.map((outcome) => (
            <LeadCard
              key={outcome.lead.id}
              outcome={outcome}
              review={reviews[outcome.lead.id]}
              message={edits[outcome.lead.id] ?? outcome.draft?.message ?? ''}
              onMessage={(message) =>
                setEdits((current) => ({ ...current, [outcome.lead.id]: message }))
              }
              onReview={(decision, message) => review(outcome, decision, message)}
            />
          ))}

          <Pager
            page={page}
            pageCount={pageCount}
            total={outcomes.length}
            pageSize={PAGE_SIZE}
            onPage={setPage}
          />
        </section>
      ) : null}

      {auditEntries.length ? (
        <section className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3 text-xs">
          <span>
            <span className="font-medium">{auditEntries.length}</span>
            <span className="text-muted">
              {auditEntries.length === 1 ? ' decision' : ' decisions'} recorded in this browser
            </span>
          </span>
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="text-muted">Export as</span>
            {EXPORT_FORMATS.map(({ format, label }) => (
              <button
                key={format}
                type="button"
                onClick={() => downloadAudit(auditEntries, format)}
                className="rounded-lg border border-border px-3 py-1.5 hover:border-accent"
              >
                {label}
              </button>
            ))}
          </span>
          <button
            type="button"
            onClick={async () => {
              await auditLog.clear()
              setAuditEntries([])
            }}
            className="rounded-lg border border-border px-3 py-1.5 text-muted hover:border-accent"
          >
            Clear
          </button>
        </section>
      ) : null}

      {phase === 'done' && !outcomes.length && !error ? (
        <p className="text-sm text-muted">
          Nothing made it through. Try different keywords, or widen the platforms.
        </p>
      ) : null}
    </main>
  )
}
