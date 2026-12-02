/**
 * Shared animation settings, so everything moves like one piece of software.
 *
 * Durations and easings live here rather than being typed into each
 * component, which is the difference between animation that feels designed
 * and animation that feels like five people guessed separately.
 *
 * Everything checks prefersReducedMotion first. Some people get motion sick
 * from sliding panels, and the operating system has a switch for saying so.
 * When it is on, elements are placed in their final position instantly and
 * nothing moves.
 */

export const EASE = 'power2.out'
export const EASE_SOFT = 'power1.out'

export const DURATION = {
  quick: 0.25,
  normal: 0.45,
  slow: 0.7,
} as const

export const STAGGER = 0.055

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return true
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Where things start before they animate into place. */
export const ENTER_FROM = {
  opacity: 0,
  y: 14,
} as const

export const ENTER_TO = {
  opacity: 1,
  y: 0,
  duration: DURATION.normal,
  ease: EASE,
} as const
