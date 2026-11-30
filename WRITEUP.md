# Social Listening Agent — notes

## The decisions, and why

**Public APIs only, which ruled out the obvious platforms.** Reddit, Bluesky,
Hacker News and Mastodon all have genuine public search. X's is paid,
Instagram has no compliant search path, and scraping either would break the
first rule in the brief. All four sit behind one `Source` interface, so a
fifth is one file.

**Rules before the model, and I measured whether the model was needed.** I
hand-labelled 103 real posts that all passed the keyword filter. Only 15 are
genuine leads. Keyword matching alone gets 15% precision; the model stage
takes it to 50% while keeping 80% recall. The deterministic pass is free and
removes about 85% of the volume, so the model only ever sees plausible posts.

Labelling turned up three things I would not have guessed:

- **No genuine new-baby lead in 27 keyword matches.** They were a baby
  earthquake, a baby aftershock, a mosquito, a cat, a nativity joke, "for
  sale baby shoes never worn", two Matrix quotes, and a lot of other
  people's children.
- **Past tense is the dominant failure mode**, 32 of 88 false positives.
  People discuss life events from years ago constantly.
- **Ten of the fifteen real leads are bereavements** — the one category I
  decided most markets should refuse to act on.

**The market is a runtime choice, not an assumption.** The brief never said
which jurisdiction Amanet sells in, and that changes what a first message may
legally say. Rather than guess, I made it selectable, and it drives real
behaviour: which events are eligible, whether a draft may mention a product,
required disclosure, and how far back the search reaches. The rules are plain
data in one file so a compliance team can own them. It is not legal advice.

**Bereavement outreach is switched off in the UK, EU, Canada and Australia.**
Recent bereavement is a recognised driver of customer vulnerability and a
cold approach is hard to defend. The signal is still surfaced, with the
reason it was not drafted for, so a person can act on it in their own words.
This is the decision I would most want to discuss with you.

**No database.** A hosted one adds an account, a connection pool, a keepalive
job and a free tier that pauses after a week idle, for a demo that runs for
days. Decisions are kept in the browser behind an async, storage-agnostic
interface and export as JSON, so Postgres is one new file and no change to
any caller.

**Fixtures are the default model provider.** A fresh clone and the deployed
demo both work with no key, no quota and no bill, because only the model call
is replayed. The rules, scoring, market logic and review queue are all real.

**There is no send button.** Approving copies the message so a person sends
it themselves.

## With another month

- **Recency extraction as its own step.** Past tense is still the biggest
  remaining error for both rules and model. "When did this happen" deserves a
  dedicated extraction and a hard recency gate, not a judgement folded into
  one triage call.
- **Reddit, properly.** It is the richest source for all four categories and
  the only one I left unconfigured. Subreddit-targeted search would beat
  global keyword search substantially.
- **Reviewer decisions become the eval set.** Every rejection is a labelled
  negative, for free. The hand-labelled file should be the seed, not the
  whole dataset.
- **A draft quality eval.** I measure whether triage picks the right people.
  I do not measure whether the messages are any good, which is the part that
  actually determines whether anyone replies. That needs human preference
  scoring.
- **Suppression across runs**, so the same person is never surfaced twice,
  and real auth with a server-side audit log once more than one person
  reviews.

## Where AI helped, and where it got things wrong

It was genuinely fast for the adapters, the UI and the scaffolding, and the
triage stage does solve what regex cannot. The failures were more
instructive.

**The worst bug looked like an answer.** Triage fired every batch in
parallel, which blows Groq's free-tier token-per-minute cap immediately. Ten
of fifteen real leads came back scored zero — and the HTTP 429 was written
into the `reasoning` field, so the output read like a considered verdict
unless you looked closely. My eval reported 33% recall. The real figure was
80%. A failure that formats itself as a confident judgement is far more
dangerous than a crash, and that is a property of LLM plumbing generally, not
of this one bug.

**Confident wrong model names.** The default I first wrote,
`llama-3.3-70b-versatile`, is not served by Groq at all. Model identifiers
recalled from training data are not reliable; listing them from the API took
ten seconds.

**Silent truncation.** The `gpt-oss` models charge their reasoning to
`max_tokens`. At a 200-token cap they spent it all thinking and returned
empty strings, with no error. One draft came back as the single word "I".

**It takes jokes literally.** One post read "Yes hello, insurance company? I
am starting a business and have a fun one for you…". The model scored it 80
and drafted a sincere congratulatory reply.

**I biased my own prompt.** My first triage prompt had four negative examples
and one positive, and the model duly became too eager to reject. The few-shot
set is now drawn from real posts the rules let through.

The pattern across all of these: the model is good at judgement and bad at
telling you when it has not made one. Everything it produces here is
reviewed by a person before it reaches anybody, which is the right design
even if the model were better than it is.
