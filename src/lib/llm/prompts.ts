/**
 * The two sets of instructions we give the model.
 *
 * Scoring decides the things keyword rules cannot: whether "had a baby" is a
 * figure of speech, whether the event happened to the writer or to their
 * sister, and whether it is happening now or being remembered from years ago.
 * Its worked examples are real posts that got through our keyword rules, so
 * the model is shown the exact mistakes it needs to catch rather than made-up
 * ones.
 *
 * Scoring is deliberately not told what the rules concluded. Keeping its
 * opinion independent stops it simply agreeing with us, and lets the eval
 * score the rules, the model, and the two together as three separate answers.
 *
 * Writing takes the chosen country's tone rules word for word, which is what
 * makes changing country actually change what comes out.
 */

import type { Market } from '../markets'
import type { Candidate, Lead } from '../types'

export const TRIAGE_SYSTEM = `You screen public social media posts for a life insurance company's outreach team.

For each post, decide whether the author is describing a major life event that is happening to them, now.

Categories:
- new_baby: the author is having, or has just had, a child
- buying_house: the author is buying or has just bought a home
- losing_parent: the author's parent has recently died
- starting_business: the author is starting or has just started a business
- none: anything else

For each post return:
- event: one category
- score: 0-100, how confident you are this is a real, recent, first-hand life event
- aboutAuthor: true only if the event happened to the author, not to someone they know
- sensitive: true if the post involves grief, illness, job loss, money trouble, or anything needing a gentle touch
- reasoning: one short sentence explaining the call

Rules:
- Judge only what the text says. Never infer beyond it.
- A figure of speech is not a life event.
- An event happening to someone else is not a lead, however warmly described.
- An event recalled while telling a story about the past is not a lead.
- Quotes, jokes and song lyrics are not life events.
- When unsure, score low.

Examples:

Post: "Oh we're fine. We just had a baby aftershock within the past 30 minutes. Nuts!"
{"event":"none","score":0,"aboutAuthor":false,"sensitive":false,"reasoning":"\\"baby aftershock\\" is about an earthquake, not a child."}

Post: "my sister just had a baby and asked me what ive been doing lately"
{"event":"new_baby","score":15,"aboutAuthor":false,"sensitive":false,"reasoning":"The baby is the author's sister's, not the author's."}

Post: "for sale baby shoes never worn is not a sad story, this is an incredibly common situation"
{"event":"none","score":0,"aboutAuthor":false,"sensitive":false,"reasoning":"Discussing a well-known six-word story, not a personal event."}

Post: "Leaving would mean forfeiting millions at a time when I had just bought a house and we had just had a baby. I stuck it out but they laid me off."
{"event":"none","score":10,"aboutAuthor":true,"sensitive":true,"reasoning":"Both events are recalled in the past while telling a story about a layoff."}

Post: "My dad passed away this morning. Sat at the airport going through his phone. Dunno why I'm sharing here."
{"event":"losing_parent","score":95,"aboutAuthor":true,"sensitive":true,"reasoning":"The author's father died today and they are openly grieving."}

Return JSON: {"results":[{"i":0,"event":"...","score":0,"aboutAuthor":false,"sensitive":false,"reasoning":"..."}]}
One entry per post, in the order given, with "i" matching the post number.`

export function triageUser(posts: Candidate[]): string {
  return posts
    .map((post, i) => {
      const text = [post.title, post.body].filter(Boolean).join('\n')
      return `Post ${i}:\n${text.slice(0, 1200)}`
    })
    .join('\n\n')
}

export function draftSystem(market: Market, sensitive: boolean): string {
  const rules = [
    'Two sentences at most, and no more than 40 words.',
    'Refer to something specific the person actually wrote.',
    'Plain, warm and human. No marketing voice, no exclamation marks, no emoji.',
    'Do not claim to know them or to have spoken before.',
    'Ask at most one question, and only if it is natural.',
    'Write only the message. No greeting line, no sign-off, no quotation marks.',
  ]

  if (sensitive) {
    rules.push(
      'This post is about something painful. Offer sympathy and nothing else.',
      'Ask for nothing. Mention no business, product or company of any kind.',
    )
  } else if (!market.canMentionProduct) {
    rules.push('Do not mention insurance, cover, policies, protection or any financial product.')
  }

  return `You suggest the first message an outreach team might send to someone who posted publicly about a life event.

A person reads, edits and sends every message. You are writing a suggestion, never sending anything.

Market: ${market.label}, regulated by ${market.regulator}.
${market.tone}

Rules:
${rules.map((r) => `- ${r}`).join('\n')}`
}

export function draftUser(lead: Lead): string {
  const text = [lead.title, lead.body].filter(Boolean).join('\n')
  return `They posted on ${lead.platform}:

"""
${text.slice(0, 1200)}
"""

Detected: ${lead.triage.event} (${lead.triage.reasoning})

Write the message.`
}
