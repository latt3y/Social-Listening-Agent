/**
 * A button that appears once you have scrolled, and takes you back up.
 *
 * The review queue gets long, and the search controls live at the top, so
 * getting back there should not mean a lot of scrolling.
 *
 * Scroll position is read with useSyncExternalStore rather than kept in
 * state. It belongs to the browser, not to React, and this hook is the one
 * meant for reading things that live outside it.
 */

'use client'

import { useSyncExternalStore } from 'react'

const SHOW_AFTER = 400

function subscribe(onChange: () => void): () => void {
  window.addEventListener('scroll', onChange, { passive: true })
  return () => window.removeEventListener('scroll', onChange)
}

function isScrolled(): boolean {
  return window.scrollY > SHOW_AFTER
}

function notScrolledOnServer(): boolean {
  return false
}

export function ScrollToTop() {
  const scrolled = useSyncExternalStore(subscribe, isScrolled, notScrolledOnServer)
  if (!scrolled) return null

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      className="to-top"
      aria-label="Back to the top"
      title="Back to the top"
    >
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
        <path d="M12 19V5M5 12l7-7 7 7" />
      </svg>
    </button>
  )
}
