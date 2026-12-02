# Social Listening Agent

Finds people publicly discussing a life event, and suggests a first message
for a person to review. Built for the Amanet take-home task.

**Nothing is sent by this application.** There is no send button anywhere in
it. Approving a message copies it to the clipboard so a person sends it
themselves, from their own account.

## Quick start

```bash
npm install
cp .env.example .env.local
npm run dev
```

It works immediately with no API keys at all. The model stage replays answers
recorded from a real run, and the search replays the posts that run collected,
so the whole pipeline is exercised for free.

To search the platforms live and call a model for real, add a free Groq key
from <https://console.groq.com/keys>:

```bash
LLM_PROVIDER=groq
GROQ_API_KEY=gsk_...
```

Reddit is the one platform that needs credentials. They are free and take
about two minutes from <https://www.reddit.com/prefs/apps> — create an app of
type "script". Without them Reddit reports itself as skipped and the other
three still run.

## How it works

```
keywords ──► collect ──► rules ──► triage ──► draft ──► review queue
             4 adapters  free      model      model     a person decides
             in parallel 85% cut   scores     writes    nothing is sent
```

Three API routes, one per stage, so no request approaches the serverless
timeout and the page can show the funnel narrowing instead of a spinner.

### Platforms

Reddit, Bluesky, Hacker News and Mastodon, all behind one `Source` interface.
Adding a fifth is one file plus a line in the registry. An adapter can only
return a `RawPost`, which has nowhere to record an opinion, so collecting and
judging cannot get mixed up.

X and Instagram are deliberately absent. X's API is paid, Instagram has no
compliant public search, and scraping either would break the first rule in the
brief. Worth knowing for later: Reddit's free tier is non-commercial, so an
insurer actually prospecting on it would need a paid agreement with Reddit.

### Rules before model

Most of the work is free and deterministic. The rule pass drops duplicates,
stale posts, marketing accounts, posts too short to judge and anyone on the
do-not-contact list, then matches life-event keywords **per sentence** and
flags the phrases that make a match doubtful.

Per sentence matters. "My sister just had a baby, and we're buying a house"
reads as the author having a baby when you look at the whole post, and reads
correctly when you look at one sentence at a time.

Only what survives reaches the model, so the bill stays small and most of the
logic stays inspectable.

### Markets

The brief never said which market Amanet sells in, and the answer changes what
a first message may legally say. So it is a runtime choice, and it drives real
behaviour: which life events are eligible, whether a draft may mention a
product, what must be disclosed, and how far back the search reaches.

`src/lib/markets.ts` is plain data with no logic mixed in, so a compliance
team can own it. **It is not legal advice**, and every value would need proper
sign-off before real use.

Bereavement outreach is switched off in the UK, EU, Canada and Australia.
Recent bereavement is a recognised driver of customer vulnerability and a cold
approach is hard to defend. The signal is still surfaced, with the reason it
was not drafted for, so a person can act on it in their own words.

### The interface

- **The search controls stick to the top** while you scroll the queue, so you
  can change the search without scrolling back for it. They grow a shadow once
  stuck and lose it again at rest.
- **Previous searches sit in a sidebar** on the left. Opening one restores the
  whole queue without touching an API or a model, which matters because a
  fresh run costs real API usage and a few minutes of rate-limited waiting.
- **Five leads per page.** A reviewer reading each post properly gets through
  a handful at a time. Edited drafts are held by the page, not the card, so
  paging away and back does not lose an edit.
- **Light and dark**, following the system until you pick a side, after which
  your choice wins. A script sets the theme before the first paint so there is
  no flash of the wrong one.
- **Reduced motion is respected.** With it on, nothing animates.

## What is measured

`eval/labelled.json` freezes 103 real posts that all passed the rule filter,
each labelled by hand with whether it is a genuine lead and, if not, why.

```bash
npm run eval
```

```
rules          precision 15%   recall 100%   F1 25%
rules+strict   precision 18%   recall  80%   F1 30%
model          precision 50%   recall  80%   F1 62%
```

The model more than triples precision while keeping most of the recall. Its
remaining errors are mostly past-tense posts, the same failure mode the rules
have, just less often.

Only 15 of 103 keyword matches are real leads. Three findings from labelling:

- **No genuine new-baby lead in 27 keyword matches.** Every one was an
  earthquake, a joke, a cat, a Hemingway reference, a Matrix quote, or
  somebody else's child.
- **Past tense is the biggest failure mode**, 32 of 88 false positives. People
  discuss life events from years ago constantly.
- **Ten of the fifteen real leads are bereavements** — the one category the UK
  and EU rules refuse to draft for.

That is the argument for the model stage, and the harness makes it earn its
place rather than be assumed into the design.

The set is frozen on purpose. The live APIs return different posts every day,
so a dataset that regenerated itself would make it impossible to tell whether
a prompt change helped or the data simply moved.

## Why there is no database

This is the decision most likely to look like something missing, so it is
worth setting out properly. Supabase was the original plan; it was dropped
once the app's actual lifespan was clear.

**What a database would have been for.** Two things are stored: the audit log
of what a person decided about each suggested message, and the searches
themselves so a half-finished queue can be reopened.

**What it would have cost.** An account to create. A pooled connection, since
serverless functions open one per invocation and will exhaust a direct pool. A
schema and migrations. And a keepalive job, because a free Supabase project
pauses after roughly a week of inactivity — which falls inside the window
between submitting this and somebody opening the link. A dead link at review
time is a far worse outcome than no persistence.

**What was gained instead.** Both stores sit behind async, storage-agnostic
interfaces:

```ts
export interface RunStore {
  all(): Promise<SavedRun[]>
  add(run: SavedRun): Promise<SaveResult>
  remove(id: string): Promise<void>
  clear(): Promise<void>
}
```

Nothing above them knows or cares where the data lives. `localStorage` is one
implementation of that interface; Postgres would be another file and no change
to any caller. The seam is the part worth building, and it exists.

**What was lost, honestly.** Decisions do not follow you to another browser or
another machine. There is no reviewer identity on an audit entry, which would
matter the moment more than one person reviews. And browsers cap storage at
roughly five megabytes, which saved searches reach soonest because each one
carries the posts it found — so the stores report a full quota, trim the
oldest searches, and the page says plainly that nothing further is being
saved rather than quietly forgetting the work.

**When it would change.** More than one reviewer, or any need for the record
to outlive a browser profile, and this stops being adequate immediately. For
a demo that runs for days and is then taken down, it is the right size.

## What is in here

About 4,900 lines of source. The shape follows the pipeline: collect, filter,
score, draft, review.

```
                keywords in                          a person decides
                     │                                      ▲
                     ▼                                      │
  ┌──────────┐  ┌─────────┐  ┌────────┐  ┌───────┐  ┌──────────────┐
  │ sources  │─▶│  rules  │─▶│ triage │─▶│ draft │─▶│ review queue │
  │ 4 APIs   │  │  free   │  │ model  │  │ model │  │  no sending  │
  └──────────┘  └─────────┘  └────────┘  └───────┘  └──────────────┘
       ▲             ▲            ▲          ▲              │
       │             │            │          │              ▼
   platform      patterns     prompts    markets.ts    audit log
   adapters      per event   few-shot    per market    localStorage

src/
├── app/
│   ├── page.tsx                471  drives the three steps, holds queue state
│   ├── layout.tsx               44  fonts, metadata, the no-flash theme script
│   ├── globals.css             371  theme tokens and the reusable classes
│   └── api/
│       ├── collect/route.ts     51  step 1  search and filter   (no model)
│       ├── triage/route.ts      35  step 2  score candidates
│       └── draft/route.ts       31  step 3  suggest messages
│
├── components/
│   ├── LeadCard.tsx            249  the post, the signal, the editable draft
│   ├── SearchPanel.tsx         236  keywords, platforms, market, sticky bar
│   ├── ThemeToggle.tsx         140  sun and moon, both shown
│   ├── Funnel.tsx              123  how many survive each stage, and why not
│   ├── ExportMenu.tsx           99  the audit log in three formats
│   ├── RunHistory.tsx           79  the sidebar of earlier searches
│   ├── Pager.tsx                67  five leads at a time
│   └── ScrollToTop.tsx          58  back to the controls from a long queue
│
└── lib/
    ├── types.ts                 87  RawPost → Candidate → Lead → Draft
    ├── review.ts               199  audit log, and the three export formats
    ├── markets.ts              151  jurisdiction rules as plain data
    ├── runs.ts                 110  saved searches, reopened without rerunning
    ├── schemas.ts               79  request validation for the three routes
    ├── motion.ts                43  shared durations and easings
    ├── format.ts                26
    │
    ├── sources/                      collect only, never judge
    │   ├── index.ts            115  registry; parallel, degrades per platform
    │   ├── reddit.ts           133  OAuth, the only one needing credentials
    │   ├── bluesky.ts           90  AT Protocol, no auth
    │   ├── mastodon.ts          88  public hashtag feed, no auth
    │   ├── http.ts              81  timeouts, honest User-Agent, HTML strip
    │   ├── hackernews.ts        80  Algolia, no auth
    │   └── types.ts             28  the Source interface
    │
    ├── rules/                        the free 85% of the work
    │   ├── index.ts            152  dedupe, recency, language, per sentence
    │   └── patterns.ts         115  keywords and cautions, as data
    │
    ├── pipeline/
    │   ├── triage.ts           145  batched scoring, tolerant of failures
    │   └── draft.ts            112  market gates run before the model is called
    │
    ├── llm/                          one method, three providers
    │   ├── groq.ts             129  free tier, 429 retry, model check
    │   ├── prompts.ts          118  triage few-shot, market-aware drafting
    │   ├── ollama.ts            66  a model on your own machine
    │   ├── fixtures.ts          55  replays recorded answers  (the default)
    │   ├── index.ts             54  picks a provider per stage
    │   ├── types.ts             45  the Provider interface
    │   └── record.ts            41  saves a live run for replay
    │
    └── fixtures/
        ├── posts.json              91 recorded posts
        └── llm.json                70 recorded model answers

eval/
└── labelled.json                    103 real posts, 15 hand-labelled as leads

scripts/
├── review.mts                  224  pre-push: secrets, bugs, bottlenecks
├── eval.mts                    171  scores rules vs rules+strict vs model
├── record.mts                   72  one live run, saved as fixtures
└── probe.mts                    44  are the adapters still talking to the APIs
```

Three things the layout is trying to say. Adapters cannot judge, because the
only thing they can return is a `RawPost`. The model cannot be reached without
passing the free rule filter first, because `triage` only accepts a
`Candidate`. And nothing in `components/` can send anything, because no send
path exists anywhere to call.

The weight is worth noting too: `sources/` is 615 lines, `rules/` is 267, and
the entire model layer is 508. The AI part is the smallest part of the repo.

## Configuration

| Variable | Default | What it does |
| --- | --- | --- |
| `LLM_PROVIDER` | `fixtures` | `fixtures`, `groq` or `ollama` |
| `GROQ_API_KEY` | — | Free key from console.groq.com |
| `GROQ_TRIAGE_MODEL` | `openai/gpt-oss-120b` | Model for scoring |
| `GROQ_DRAFT_MODEL` | falls back to triage model | Model for writing |
| `GROQ_REVIEW_MODEL` | falls back to triage model | Model for the push hook |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | For a local model |
| `REDDIT_CLIENT_ID` / `_SECRET` | — | Optional, enables Reddit |
| `MASTODON_INSTANCE` | `mastodon.social` | Any public server |

Scripts check that the configured model is actually served before relying on
it. A valid key against a model that does not exist reads as a broken pipeline
rather than a typo, which cost an afternoon to work out once already.

### Replay

The default provider replays model answers recorded from a real run, so a
fresh clone and the hosted demo both work with no key, no quota and no bill.
Everything around it is real — the rules, the scoring, the market logic, the
review queue. Only the model's answer is replayed.

Replay is composable: recording and replaying use one post per request, so any
mix of posts can be replayed and the saved demo answers whatever is typed. At
sixteen posts per request a saved answer would only come back if those same
sixteen turned up together again.

Record a fresh run locally:

```bash
LLM_PROVIDER=groq GROQ_API_KEY=... npm run record
```

## Review and audit

Every decision records four things together: what the model suggested, what
the person approved after editing it, which market's rules shaped it, and
which model wrote it. Keeping both versions of the message means you can later
measure how much editing each model and each market needs.

It exports three ways — JSON for another program, CSV for a spreadsheet,
Markdown for pasting into a document. The CSV escaping is not decorative:
suggested messages routinely contain commas and quote marks, and a pasted post
can contain line breaks, any of which would otherwise split a row.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Run locally |
| `npm run build` | Production build |
| `npm run check` | Typecheck and lint |
| `npm run eval` | Score triage against the labelled set |
| `npm run probe` | Check the adapters against the live APIs |
| `npm run record` | Record a live run as fixtures |
| `npm run review` | What the pre-push hook runs |

## Tooling

- **Pre-commit** runs typecheck and lint over the whole project. A type error
  in a file you did not touch is still a broken commit.
- **Pre-push** scans the diff twice. A regex pass looks for committed secrets
  and **blocks the push**, because a pushed key is leaked for good. A model
  pass looks for bugs and bottlenecks and only **warns**, because it is wrong
  often enough that blocking on it would teach everyone to use `--no-verify`.
  It works with no API key: the secret scan still runs.
- **React Compiler** is on, so components are memoised automatically. The
  `useMemo` and `useCallback` that remain hold identity for values used in
  effect dependency arrays, which is not somewhere to assume.

## Deliberately not here

- **A database.** See above — it has its own section.
- **Authentication.** One reviewer, a few days, no multi-user need. It is the
  first thing to add alongside a real database.
- **Scraping.** Public APIs only, which is the first rule in the brief.
- **Automated sending.** Which is the second.
