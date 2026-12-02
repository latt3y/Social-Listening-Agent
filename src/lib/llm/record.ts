/**
 * Wraps a live provider and saves every prompt and response to the fixture
 * file, so a real run can be replayed later for free.
 *
 * Only runs when LLM_RECORD=1, and only works locally: Vercel's filesystem
 * is read-only. Use scripts/record.mts rather than calling this directly.
 */

import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { key } from './fixtures'
import type { Completion, Provider } from './types'

const FILE = join(process.cwd(), 'src', 'fixtures', 'llm.json')

type RecordedResponses = Record<string, string>

function read(): RecordedResponses {
  try {
    return JSON.parse(readFileSync(FILE, 'utf8')) as RecordedResponses
  } catch {
    return {}
  }
}

export function recordingProvider(inner: Provider): Provider {
  return {
    ...inner,
    label: `${inner.label} (recording)`,

    async complete(request: Completion) {
      const response = await inner.complete(request)
      const store = read()
      store[key(request.system, request.user)] = response
      writeFileSync(FILE, `${JSON.stringify(store, null, 2)}\n`)
      return response
    },
  }
}
