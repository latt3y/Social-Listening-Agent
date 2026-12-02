/**
 * Saves a live model's answers to disk so they can be replayed later.
 *
 * Wraps a real provider, passes every question through to it, and writes down
 * what came back. Only runs when LLM_RECORD=1, and only works on your own
 * machine, since hosting platforms do not let an app write files.
 *
 * You would not normally call this directly — npm run record does it.
 */

import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { promptKey } from './fixtures'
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
      store[promptKey(request.system, request.user)] = response
      writeFileSync(FILE, `${JSON.stringify(store, null, 2)}\n`)
      return response
    },
  }
}
