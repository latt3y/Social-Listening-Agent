/**
 * Checks that what arrives at our API routes is actually the right shape.
 *
 * The pipeline runs as three separate requests so that no single one gets cut
 * off by the host's time limit. That means the posts travel out to the browser
 * and back again between steps, and anything that has been out to the browser
 * has to be checked on the way in rather than trusted.
 *
 * Two details that caused real bugs:
 *
 * Dates do not survive JSON. They leave as a Date and come back as a string,
 * so they are converted back here.
 *
 * Optional text fields are "nullish", meaning null or missing, rather than
 * just null. JSON.stringify quietly removes any key whose value is undefined,
 * so a field that left the server as null can come back absent altogether.
 * Two Hacker News posts with no title failed validation this way.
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
  title: z
    .string()
    .nullish()
    .transform((v) => v ?? null),
  body: z.string(),
  createdAt: z.coerce.date(),
  context: z
    .string()
    .nullish()
    .transform((v) => v ?? null),
})

export const RuleResultSchema = z.object({
  matched: z.array(z.enum(EVENTS)),
  firstPerson: z.boolean(),
  cautions: z.array(z.string()),
  language: z
    .string()
    .nullish()
    .transform((v) => v ?? null),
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
