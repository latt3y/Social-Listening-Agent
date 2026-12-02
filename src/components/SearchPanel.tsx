/**
 * The search form: what to look for, where, and under whose rules.
 *
 * The country dropdown is not decoration. Changing it changes which life
 * events we will write messages for, whether a message may mention insurance
 * at all, and how far back we search — so the chosen country's rules are
 * spelled out underneath it rather than hidden.
 *
 * The dropdown lists country names only. Adding the regulator made the
 * longest option "European Union — EIOPA and national supervisors (IDD)",
 * which forced the control wide for no gain: the regulator is already named
 * in the summary directly below it.
 *
 * The row of buttons above the box fills in a ready-made set of keywords, one
 * per life event, so each category can be demonstrated in a click. Those
 * phrases are ones that actually return something; they came out of real
 * searches rather than being invented.
 *
 * The greyed-out example text in the box shows the format: one keyword or
 * phrase per line. It uses its own colour, lighter than the muted text
 * elsewhere, so nobody mistakes it for something they typed.
 *
 * The form is in two parts. The three things you touch on every search — the
 * presets, the box, and the button — stick to the top of the window as you
 * scroll the queue, so you can change the search without scrolling back. The
 * settings you pick once and leave alone sit in a panel underneath.
 *
 * Those two parts are returned as siblings rather than wrapped in anything,
 * and that is load-bearing. A sticky element only stays stuck while its
 * containing block is still on screen, so wrapping these in a short section
 * made the bar unstick the moment you scrolled past the search area. As
 * direct children of the page column it stays put for the whole queue.
 *
 * The bar grows a shadow once it is stuck and loses it again at rest, since
 * a shadow on something sitting flush with the page claims a depth that is
 * not there. CSS cannot tell whether a sticky element is currently stuck, so
 * this measures it: the bar sticks at the very top of the window, so the
 * moment its top edge reaches zero it is stuck, and until then it is not.
 *
 * An IntersectionObserver against a viewport shortened by a pixel is the
 * clever version of this and it did not work in practice. One comparison on
 * scroll has no threshold semantics to get wrong.
 */

'use client'

import { useEffect, useRef, useState } from 'react'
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
  const bar = useRef<HTMLDivElement>(null)
  const [stuck, setStuck] = useState(false)

  useEffect(() => {
    const target = bar.current
    if (!target) return

    // Half a pixel of slack, because a scrolled page can land on a fraction.
    const update = () => setStuck(target.getBoundingClientRect().top <= 0.5)

    // Checked on the next frame rather than here, so the first paint is not
    // blocked and React is not asked to set state during the effect itself.
    const frame = requestAnimationFrame(update)
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)

    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [])

  function toggle(platform: Platform) {
    onPlatforms(
      platforms.includes(platform)
        ? platforms.filter((p) => p !== platform)
        : [...platforms, platform],
    )
  }

  return (
    <>
      <div
        ref={bar}
        data-enter
        className={`sticky-bar space-y-3 ${stuck ? 'sticky-bar-stuck' : ''}`}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted">Try</span>
          {SUGGESTIONS.map((suggestion) => (
            <button
              key={suggestion.label}
              type="button"
              onClick={() => onKeywords(suggestion.keywords.join('\n'))}
              className="chip-preset"
            >
              {suggestion.label}
            </button>
          ))}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="keywords" className="block text-sm font-medium">
            Keywords or hashtags
          </label>
          <textarea
            id="keywords"
            value={keywords}
            onChange={(e) => onKeywords(e.target.value)}
            rows={3}
            placeholder={'e.g just had a baby\nclosing on our house\nstarting a business'}
            className="field"
          />
          <p className="text-xs text-muted">
            One per line. Multi-word lines are matched as a phrase.
          </p>
        </div>

        <button
          type="button"
          onClick={onRun}
          disabled={running || !keywords.trim() || platforms.length === 0}
          className="btn-block"
        >
          {running ? 'Running…' : 'Find people'}
        </button>
      </div>

      <div data-enter className="panel space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <fieldset className="space-y-1.5">
            <legend className="text-sm font-medium">
              Platforms <span className="font-normal text-muted">· click to toggle</span>
            </legend>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {PLATFORMS.map((platform) => {
                const on = platforms.includes(platform)
                return (
                  <button
                    key={platform}
                    type="button"
                    onClick={() => toggle(platform)}
                    aria-pressed={on}
                    className={on ? 'chip-on' : 'chip-off'}
                  >
                    {PLATFORM_LABELS[platform]}
                  </button>
                )
              })}
            </div>
            <p className="text-xs text-muted pt-1">Reddit needs free credentials.</p>
          </fieldset>

          <div className="space-y-1.5 sm:ml-auto sm:w-56">
            <label htmlFor="market" className="block text-sm font-medium">
              Market
            </label>
            <select
              id="market"
              value={market}
              onChange={(e) => onMarket(e.target.value)}
              className="field-select"
            >
              {MARKETS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="note text-xs space-y-1.5">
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
      </div>
    </>
  )
}
