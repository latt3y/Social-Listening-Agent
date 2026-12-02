/**
 * The search form: what to look for, where, and under whose rules.
 *
 * The country dropdown is not decoration. Changing it changes which life
 * events we will write messages for, whether a message may mention insurance
 * at all, and how far back we search — so the chosen country's rules are
 * spelled out underneath it rather than hidden.
 *
 * The row of buttons above the box fills in a ready-made set of keywords, one
 * per life event, so each category can be demonstrated in a click. Those
 * phrases are ones that actually return something; they came out of real
 * searches rather than being invented.
 *
 * The greyed-out example text in the box shows the format: one keyword or
 * phrase per line. It uses its own colour, lighter than the muted text
 * elsewhere, so nobody mistakes it for something they typed.
 */

'use client'

import { MARKETS, getMarket } from '@/lib/markets'
import { EVENT_LABELS, PLATFORMS, type Platform } from '@/lib/types'

interface Props {
  keywords: string
  platforms: Platform[]
  market: string
  running: boolean
  onKeywords: (value: string) => void
  onPlatforms: (value: Platform[]) => void
  onMarket: (value: string) => void
  onRun: () => void
}

interface Suggestion {
  label: string
  keywords: string[]
}

const SUGGESTIONS: Suggestion[] = [
  {
    label: 'A new baby',
    keywords: ['just had a baby', 'we welcomed our', 'gave birth'],
  },
  {
    label: 'Buying a house',
    keywords: ['got the keys', 'closing on our house', 'first time buyer'],
  },
  {
    label: 'Losing a parent',
    keywords: ['my dad passed away', 'my mum passed away'],
  },
  {
    label: 'Starting a business',
    keywords: ['first paying customer', 'started my own business', 'launched my business'],
  },
]

const PLATFORM_LABELS: Record<Platform, string> = {
  reddit: 'Reddit',
  bluesky: 'Bluesky',
  hackernews: 'Hacker News',
  mastodon: 'Mastodon',
}

export function SearchPanel({
  keywords,
  platforms,
  market,
  running,
  onKeywords,
  onPlatforms,
  onMarket,
  onRun,
}: Props) {
  const selected = getMarket(market)

  function toggle(platform: Platform) {
    onPlatforms(
      platforms.includes(platform)
        ? platforms.filter((p) => p !== platform)
        : [...platforms, platform],
    )
  }

  return (
    <section className="rounded-xl border border-border bg-surface p-4 space-y-4">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-1.5 pb-0.5">
          <span className="text-xs text-muted">Try</span>
          {SUGGESTIONS.map((suggestion) => (
            <button
              key={suggestion.label}
              type="button"
              onClick={() => onKeywords(suggestion.keywords.join('\n'))}
              className="rounded-full border border-border px-2.5 py-0.5 text-xs text-muted
                         transition hover:border-accent hover:text-accent"
            >
              {suggestion.label}
            </button>
          ))}
        </div>

        <label htmlFor="keywords" className="block text-sm font-medium">
          Keywords or hashtags
        </label>
        <textarea
          id="keywords"
          value={keywords}
          onChange={(e) => onKeywords(e.target.value)}
          rows={3}
          placeholder={'e.g just had a baby\nclosing on our house\nstarting a business'}
          className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm
                     placeholder:text-placeholder
                     focus:outline-none focus:ring-2 focus:ring-accent/40"
        />
        <p className="text-xs text-muted">One per line. Multi-word lines are matched as a phrase.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-[1fr_1.35fr]">
        <fieldset className="space-y-1.5">
          <legend className="text-sm font-medium">Platforms</legend>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {PLATFORMS.map((platform) => {
              const on = platforms.includes(platform)
              return (
                <button
                  key={platform}
                  type="button"
                  onClick={() => toggle(platform)}
                  aria-pressed={on}
                  className={`rounded-full border px-3 py-1 text-xs transition ${
                    on
                      ? 'border-accent bg-accent-soft text-accent font-medium'
                      : 'border-border text-muted hover:text-foreground'
                  }`}
                >
                  {PLATFORM_LABELS[platform]}
                </button>
              )
            })}
          </div>
          <p className="text-xs text-muted pt-1">
            Reddit needs free API credentials. The rest need none.
          </p>
        </fieldset>

        <div className="space-y-1.5">
          <label htmlFor="market" className="block text-sm font-medium">
            Market
          </label>
          <select
            id="market"
            value={market}
            onChange={(e) => onMarket(e.target.value)}
            className="w-full rounded-lg border border-border bg-background py-2 pl-3 pr-9 text-sm
                       focus:outline-none focus:ring-2 focus:ring-accent/40"
          >
            {MARKETS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label} — {m.regulator}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="rounded-lg border border-border bg-sunken px-3 py-2.5 text-xs space-y-1.5">
        <p className="text-muted">{selected.notes}</p>
        <p>
          <span className="text-muted">Outreach allowed for: </span>
          {selected.allowedEvents.map((e) => EVENT_LABELS[e]).join(', ')}
        </p>
        <p>
          <span className="text-muted">First message may mention a product: </span>
          {selected.canMentionProduct ? 'yes, without product detail' : 'no'}
          <span className="text-muted"> · Posts within </span>
          {selected.maxAgeDays} days
        </p>
      </div>

      <button
        type="button"
        onClick={onRun}
        disabled={running || !keywords.trim() || platforms.length === 0}
        className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white
                   transition hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
      >
        {running ? 'Running…' : 'Find people'}
      </button>
    </section>
  )
}
