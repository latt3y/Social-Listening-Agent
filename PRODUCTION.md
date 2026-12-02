# What a real version would need

The app in this repo is a demo. It runs for a few days, one person uses it,
and then it gets taken down. Those three facts shaped almost every decision,
and most of them would be wrong for something people actually use at work.

This is what I would build if it were going into production, roughly in the
order I would build it.

## 1. A real database

Right now everything is kept in the browser. That is fine for one person for
a few days and wrong for everything else. Decisions do not follow you to
another computer, two people cannot share a queue, and the browser runs out
of room at about five megabytes.

Postgres, with roughly these tables:

| Table | What it holds |
| --- | --- |
| `users` | Who can log in, and what they are allowed to do |
| `searches` | What was searched for, when, by whom, under which market |
| `posts` | Each collected post, kept once and pointed at from everywhere |
| `leads` | A post plus its score, category and reasoning |
| `drafts` | A suggested message, which model wrote it, which prompt version |
| `reviews` | Who decided what, when, and what they changed |
| `contacts` | One row per person we have ever surfaced, across all searches |
| `suppressions` | People never to surface again, and why |

Two of those matter more than they look.

**`posts` kept separately** means the same person turning up in two searches
is recognised as the same person, which the current version cannot do.

**`contacts`** is what turns this from a search tool into an outreach tool.
Without it you will surface the same person to three different reviewers in
the same week, and they will all message them.

## 2. Accounts, and knowing who did what

Every decision should carry a name. At the moment an audit entry says what
was approved but not by whom, because there is only ever one person.

With accounts you get the things a regulated business actually needs: who
approved this message, who changed the market rules and when, who exported
the data. Role separation matters too — a reviewer approves messages, a
compliance officer edits the market rules, and those should not be the same
permission.

I would use an off-the-shelf provider rather than build it. Nobody needs
another hand-rolled login.

## 3. Tracking what happens next

This is the biggest gap, and the most valuable thing to add.

Right now the app stops at "a person copied a message". It has no idea
whether that message was sent, whether anyone replied, or whether the reply
was friendly or furious. So nothing can improve, because nothing is measured
past the point of approval.

What I would record:

- **Sent or not.** The reviewer copied it, but did they use it?
- **Reply or no reply**, and how long it took.
- **How the reply went** — positive, neutral, annoyed, asked to stop.
- **Did it lead anywhere** — a conversation, a quote, a policy.
- **Complaints**, separately and prominently. One complaint matters more than
  fifty ignored messages.

The honest way to collect most of this is to ask the reviewer, a day or two
later, in one click. Anything cleverer — tracking pixels, scraping replies —
is both harder and worse behaved.

## 4. Using that data

Once you know what happened, the whole system can start learning.

**Scoring.** Every message that got a warm reply is a labelled positive.
Every one that was ignored or got a complaint is a labelled negative. After a
few thousand, the hand-labelled file in this repo stops being the eval set
and becomes just the seed.

**Message quality.** The audit log already saves both the suggested message
and what the person actually sent. The difference between those two is a free
signal about where the model writes badly. If reviewers rewrite every opening
line, the prompt is wrong in a specific, findable way.

**Per-market and per-category reporting.** Reply rates almost certainly vary
a lot by country and by life event. You cannot see that today.

## 5. Fine-tuning a model

Worth saying plainly: **this is the last thing I would do, not the first.**

Better prompts, better examples and better filtering will get you further
than fine-tuning, for less money and less risk, and you cannot tell whether
fine-tuning helped unless you already have the measurement from section 3.

When it would be worth it:

- **Scoring**, once there are a few thousand labelled posts. This is a small,
  repetitive classification job, which is exactly what a small fine-tuned
  model is good at. It would be cheaper and faster than a general model, and
  probably more accurate on this one narrow task.
- **Writing**, only if reviewers are consistently rewriting drafts in the
  same direction. Then the examples are in the audit log already: train on
  the messages people actually sent, not the ones the model suggested.

What you would need first: a few thousand reviewed messages, a stable scoring
definition, and an eval you trust enough to tell whether the new model is
genuinely better. Without the third one you are guessing expensively.

A cheaper step that usually comes first: pick examples for the prompt based
on what is being scored right now, instead of the fixed five it uses today.

## 6. The rest of it

**Running searches on a schedule** rather than when someone clicks a button.
Life events are time-sensitive — "we just got the keys" is worth replying to
today and awkward in three weeks.

**Rate limits and costs that someone owns.** The free tiers used here will not
survive real volume. Reddit's free API is non-commercial, so a paid agreement
is required before anyone prospects on it for money.

**Watching the model.** Score distributions shift when a model is updated
underneath you. That should set off an alarm, not be discovered by a reviewer
wondering why the queue got strange.

**Compliance sign-off on the market rules.** The rules in `markets.ts` are my
reading of public guidance. They are structured so a compliance team can own
them, but nobody qualified has reviewed them, and that has to happen before
any of this touches a real person.

**Data retention actually enforced.** The market rules state a retention
period. Nothing currently deletes anything, because there is nothing to
delete from. With a database, that becomes a scheduled job and a real duty.

## What I would not change

The parts that are right for production as well as for a demo:

- **Rules before the model.** Free, inspectable, and removes about 85% of the
  volume. It gets more valuable at scale, not less.
- **Market rules as plain data in one file.** A compliance team can read and
  change it without a developer.
- **No send button.** Volume is exactly when you would be tempted to automate
  sending, and exactly when you should not.
- **The provider interface.** Swapping models, including to a fine-tuned one,
  should stay a one-line change.
