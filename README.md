# Social Listening Agent

Finds people publicly discussing a life event, and suggests a first message
for a person to review. Built for the Amanet take-home task.

**Nothing is sent by this application.** There is no send button. Approving a
message copies it to the clipboard so a person sends it themselves.

## Quick start

```bash
npm install
cp .env.example .env.local
npm run dev
```

It works immediately with no API keys. The three auth-free platforms are
searched live, and the model stage replays recorded output.

To run the model live instead, add a free Groq key from
<https://console.groq.com/keys>:

```bash
LLM_PROVIDER=groq
GROQ_API_KEY=gsk_...
```

Reddit is the one platform needing credentials. They are free and instant
from <https://www.reddit.com/prefs/apps> — create a "script" app. Without
them Reddit is reported as skipped and the other three still run.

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
Adding a fifth is one file plus a line in the registry.

X and Instagram are deliberately absent. X's API is paid, Instagram has no
compliant public search, and scraping either would break the first rule in
the brief.

### Rules before model

Most of the work is free and deterministic. The rule pass drops duplicates,
stale posts, marketing accounts, posts too short to judge and anyone on the
do-not-contact list, then matches life-event keywords per sentence and flags
phrases that make a match doubtful.

Only what survives reaches the model, so the bill stays small and most of the
logic stays inspectable.

### Markets

The brief never said which market Amanet sells in, and the answer changes
what a first message may legally say. So it is a runtime choice, and it
drives real behaviour: which life events are eligible, whether a draft may
mention a product, what must be disclosed, and how far back the search
reaches.

`src/lib/markets.ts` is plain data with no logic mixed in, so a compliance
team can own it. **It is not legal advice**, and every value would need
proper sign-off before real use.

Bereavement outreach is switched off in the UK, EU, Canada and Australia.
Recent bereavement is a recognised driver of customer vulnerability and a
cold approach is hard to defend. The signal is still surfaced, with the
reason it was not drafted for, so a person can act on it in their own words.

## What is measured

`eval/labelled.json` freezes 103 real posts that all passed the rule filter,
each labelled by hand with whether it is a genuine lead and, if not, why.

```bash
npx tsx scripts/eval.mts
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
- **Past tense is the biggest failure mode**, 32 of 88 false positives.
  People discuss life events from years ago constantly.
- **Ten of the fifteen real leads are bereavements** — the one category the
  UK and EU rules refuse to draft for.

That is the argument for the model stage, and the harness makes it earn its
place rather than be assumed into the design.

## Configuration

| Variable | Default | What it does |
| --- | --- | --- |
| `LLM_PROVIDER` | `fixtures` | `fixtures`, `groq` or `ollama` |
| `GROQ_API_KEY` | — | Free key from console.groq.com |
| `GROQ_TRIAGE_MODEL` | `openai/gpt-oss-120b` | Model for scoring |
| `GROQ_DRAFT_MODEL` | falls back to triage model | Model for writing |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | For local models |
| `REDDIT_CLIENT_ID` / `_SECRET` | — | Optional, enables Reddit |
| `MASTODON_INSTANCE` | `mastodon.social` | Any public instance |

### Fixtures

The default provider replays model output recorded from a real run, so a
fresh clone and the deployed demo both work with no key, no quota and no
bill. Everything around it is real — the rules, the scoring, the market
logic, the review queue. Only the model call is replayed.

Record a new run locally:

```bash
LLM_PROVIDER=groq GROQ_API_KEY=... npx tsx scripts/record.mts
```

## Review and audit

Every decision records the suggestion, what the reviewer actually approved
after editing, the market whose rules shaped it, and which model wrote it.
It is exportable as JSON.

It is stored in the browser. A hosted database would add an account, a
connection pool, a keepalive job and a free tier that pauses after a week
idle, for a demo that runs for days. The store is async and
storage-agnostic, so Postgres is one new file and no change to any caller.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Run locally |
| `npm run build` | Production build |
| `npx tsx scripts/probe.mts` | Check the adapters against the live APIs |
| `npx tsx scripts/eval.mts` | Score triage against the labelled set |
| `npx tsx scripts/record.mts` | Record a live run as fixtures |

## Deliberately not here

- **A database.** See above.
- **Authentication.** One reviewer, a few days, no multi-user need.
- **Scraping.** Public APIs only, which is the first rule in the brief.
- **Automated sending.** Which is the second.
