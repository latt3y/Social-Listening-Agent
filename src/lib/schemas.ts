/**
 * Request validation for the API routes.
 *
 * The pipeline runs in three steps so no single request gets near Vercel's
 * function timeout, which means candidates and leads travel back through the
 * client between steps. Dates arrive as strings over JSON, so they are coerced
 * back here rather than being trusted.
 *
 * Optional strings are nullish rather than nullable. JSON.stringify drops a
 * key whose value is undefined, so a field that left the server as null can
 * arrive back missing entirely.
 */

import { z } from 'zod'
import { EVENTS, PLATFORMS } from './types'

export const RawPostSchema = z.object({
  id: z.string(),
  platform: z.enum(PLATFORMS),
  platformId: z.string(),
  author: z.string(),
  url: z.string(),
  authorUrl: z.string(),
  title: z.string().nullish().transform((v) => v ?? null),
  body: z.string(),
  createdAt: z.coerce.date(),
  context: z.string().nullish().transform((v) => v ?? null),
})

export const RuleResultSchema = z.object({
  matched: z.array(z.enum(EVENTS)),
  firstPerson: z.boolean(),
  cautions: z.array(z.string()),
  language: z.string().nullish().transform((v) => v ?? null),
})

export const CandidateSchema = RawPostSchema.extend({ rules: RuleResultSchema })

export const TriageSchema = z.object({
  event: z.enum(EVENTS),
  score: z.number(),
  aboutAuthor: z.boolean(),
  sensitive: z.boolean(),
  reasoning: z.string(),
  model: z.string(),
})

export const LeadSchema = CandidateSchema.extend({ triage: TriageSchema })

export const CollectRequest = z.object({
  keywords: z.array(z.string().trim().min(2)).min(1).max(10),
  platforms: z.array(z.enum(PLATFORMS)).min(1),
  market: z.string(),
  limit: z.number().int().min(1).max(100).default(60),
})

export const TriageRequest = z.object({
  candidates: z.array(CandidateSchema).max(60),
})

export const DraftRequest = z.object({
  leads: z.array(LeadSchema).max(40),
  market: z.string(),
})
