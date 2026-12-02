/**
 * Switches between the light and dark themes.
 *
 * Starts by following whatever the operating system is set to. The moment
 * somebody presses the button, their choice is written to the browser and
 * from then on it wins, because an explicit decision should outlast a
 * system setting that might change at sunset.
 *
 * The choice is applied as a data-theme attribute on the html element, which
 * is what the two blocks of dark colours in globals.css look for. A small
 * script in layout.tsx reads the same stored value before the page paints,
 * so a dark-mode visitor never sees a white flash first.
 *
 * The current theme is read with useSyncExternalStore rather than copied
 * into state. The theme lives outside React — in the browser's storage and
 * in the operating system's setting — and this is the hook meant for exactly
 * that. It also means the system switching to dark at sunset updates the
 * icon on its own, with nothing listening manually.
 */

'use client'

import { useSyncExternalStore } from 'react'

type Theme = 'light' | 'dark'

const KEY = 'sla.theme'

function systemTheme(): Theme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function storedTheme(): Theme | null {
  try {
    const value = window.localStorage.getItem(KEY)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    return null
  }
}

const CHANGED = 'sla:theme-changed'

/** Re-read whenever we change it, or when the operating system does. */
function subscribe(onChange: () => void): () => void {
  const media = window.matchMedia('(prefers-color-scheme: dark)')
  media.addEventListener('change', onChange)
  window.addEventListener(CHANGED, onChange)

  return () => {
    media.removeEventListener('change', onChange)
    window.removeEventListener(CHANGED, onChange)
  }
}

function readTheme(): Theme {
  return storedTheme() ?? systemTheme()
}

/** The server has no browser to ask, so it assumes light and corrects later. */
function serverTheme(): Theme {
  return 'light'
}

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, readTheme, serverTheme)

  function choose(next: Theme) {
    document.documentElement.dataset.theme = next
    try {
      window.localStorage.setItem(KEY, next)
    } catch {
      // Blocked site data. The page still changes; the choice just will not
      // be remembered next time.
    }
    window.dispatchEvent(new Event(CHANGED))
  }

  const next: Theme = theme === 'dark' ? 'light' : 'dark'

  return (
    <button
      type="button"
      onClick={() => choose(next)}
      className="btn-icon"
      aria-label={`Switch to the ${next} theme`}
      title={`Switch to the ${next} theme`}
    >
      {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
    </button>
  )
}

function SunIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  )
}

function MoonIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
    </svg>
  )
}
