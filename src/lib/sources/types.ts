/**
 * The interface every platform adapter implements.
 *
 * Adapters only fetch and normalise. They do no filtering and make no
 * judgements, which keeps them small and easy to test against fixtures.
 * Adding a fifth platform means writing one file and listing it in index.ts.
 */

import type { Platform, RawPost } from '../types'

export interface Query {
  keywords: string[]
  limit: number
  maxAgeDays: number
}

export interface Source {
  id: Platform
  label: string
  needsAuth: boolean
  configured(): boolean
  search(q: Query): Promise<RawPost[]>
}
