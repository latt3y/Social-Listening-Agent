# Social Listening Agent — notes

## The decisions, and why

**Public APIs only, which ruled out the obvious platforms.** Reddit, Bluesky,
Hacker News and Mastodon all have genuine public search. X's is paid,
Instagram has no compliant search path, and scraping either would break the
first rule in the brief. One thing to raise before launch: Reddit's free tier
is non-commercial, so real prospecting on it needs a paid agreement.

**Rules before the model, and I measured whether the model was needed.** I
hand-labelled 103 real posts that all passed the keyword filter. Only 15 are
genuine leads. Keyword matching alone gets 15% precision; the model takes it
to 50% at 80% recall. The free pass removes ~85% of the volume first.

Labelling turned up three things I would not have guessed:

- **No genuine new-baby lead in 27 keyword matches** — a baby earthquake, a
  mosquito, a cat, "for sale baby shoes never worn", two Matrix quotes, and a
  lot of other people's children.
- **Past tense is the dominant failure mode**, 32 of 88 false positives.
- **Ten of the fifteen real leads are bereavements** — the one category I
  decided most markets should refuse to act on. The commercially comfortable
  categories yield almost nothing; the one that yields is the one to leave
  alone. That tension is the most interesting thing I found.

**The market is a runtime choice, not an assumption.** The brief never said
which jurisdiction, and that changes what a first message may legally say. So
it is selectable and drives real behaviour: eligible events, whether a product
may be mentioned, disclosure, and how far back to search. The rules are plain
data in one file so a compliance team can own them. Not legal advice.

**No database.** The two things worth storing are the audit log and saved
searches. A hosted one meant an account, a pooled connection, migrations and a
keepalive job — and a free Supabase project pauses after about a week idle,
inside the window between submitting this and somebody opening the link. Both
stores sit behind async, storage-agnostic interfaces, so Postgres is one new
file and no change to any caller. The cost is real: decisions do not follow
you between browsers, and there is no reviewer identity on an entry. Either of
those mattering is the signal to add the database and auth together. Longer
version in the README.

**There is no send button.** Approving copies the message so a person sends it
themselves. The surest way to guarantee human review is to build no send path.

## With another month

- **Recency extraction as its own step.** Past tense is still the biggest
  remaining error for rules and model alike. It deserves a dedicated
  extraction and a hard gate, not a judgement folded into triage.
- **Reddit, properly.** The richest source for all four categories and the one
  I left unconfigured. Subreddit-targeted search beats global keyword search.
- **A draft quality eval.** I measure whether triage picks the right people,
  not whether the messages are any good — which is what decides whether anyone
  replies. The audit log already stores both the suggestion and the edited
  version, so the data to score is being collected.

## Where AI helped, and where it got things wrong

Fast for adapters, UI and scaffolding, and triage genuinely solves what regex
cannot. The failures share one shape: **it is bad at telling you when it has
not actually answered.**

**The worst bug looked like an answer.** Triage fired every batch in parallel
and blew Groq's rate limit. Ten of fifteen real leads came back scored zero,
with the HTTP 429 written into the `reasoning` field — so the output read as a
considered verdict. My eval reported 33% recall. The truth was 80%.

**Confidently wrong facts.** The model name I first wrote is not served by
Groq at all. Its own code review flagged `process.loadEnvFile` as "not a Node
API" at high severity; it has existed since Node 20.6. On a planted
sequential-fetch loop it found the bug, then advised fixing it by fetching in
parallel — the exact mistake above. That is why the pre-push hook blocks on
secrets, which are deterministic, and only warns on anything a model decided.

**Silent truncation.** The `gpt-oss` models charge reasoning to `max_tokens`.
At a 200-token cap they spent it all thinking and returned empty strings. One
draft came back as the single word "I". No error.

**And I kept checking the wrong layer.** Twice I declared a hover effect
working because the CSS compiled — it compiled fine and was invisible.
Separately, two entrance animations did nothing for several commits because
`gsap.from()` reads its argument as the *starting* state and I had spread the
finishing values over it. Compiling is not working.

Everything the model produces here is reviewed by a person before it reaches
anybody, which is the right design even if it were considerably better.
