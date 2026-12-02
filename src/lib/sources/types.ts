/**
 * The contract every platform adapter has to follow.
 *
 * An adapter has exactly one job: go and fetch posts, then reshape them into
 * the common RawPost form. It does no filtering and makes no judgements. That
 * is why each one is only seventy-odd lines and why adding a fifth platform
 * means writing one small file and adding a line to the registry.
 *
 * The one method is search, and the only thing it may return is a RawPost,
 * which has nowhere to record an opinion. Deciding what a post means happens
 * later, in the rules and the model.
 */

import type { Platform, RawPost } from '../types'

export interface SearchQuery {
  keywords: string[]
  limit: number
  maxAgeDays: number
}

export interface Source {
  id: Platform
  label: string
  needsAuth: boolean
  configured(): boolean
  search(query: SearchQuery): Promise<RawPost[]>
}
