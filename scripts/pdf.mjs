/**
 * Turns the write-up and the screenshots into the two PDFs that get sent.
 *
 * Run: npm run shots && npm run pdf   (the dev server must be running)
 *
 * There is no pandoc here and no reason to add one. The write-up uses
 * headings, bold, inline code, bullets and tables and nothing else, so a
 * small renderer covers it, and the PDFs come out of headless Chromium.
 */

import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import puppeteer from 'puppeteer-core'

const ROOT = '/Users/lati/Documents/projects/assignment'
const SHOTS = join(ROOT, 'docs/shots')
const OUT = join(ROOT, 'docs')
const BRAVE = '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser'

const CSS = `
  @page { size: A4; margin: 16mm 14mm; }
  * { box-sizing: border-box; }
  body {
    font: 10.5pt/1.55 -apple-system, "Segoe UI", Helvetica, Arial, sans-serif;
    color: #1b1b20; margin: 0; -webkit-print-color-adjust: exact;
  }
  h1 { font-size: 21pt; margin: 0 0 4pt; letter-spacing: -0.4pt; }
  h2 { font-size: 13.5pt; margin: 20pt 0 6pt; padding-bottom: 3pt;
       border-bottom: 1px solid #e0e0da; page-break-after: avoid; }
  h3 { font-size: 11pt; margin: 14pt 0 4pt; page-break-after: avoid; }
  p, li { margin: 0 0 7pt; }
  ul { margin: 0 0 8pt; padding-left: 16pt; }
  strong { font-weight: 650; }
  code { font: 9.5pt ui-monospace, SFMono-Regular, Menlo, monospace;
         background: #f1f1ed; padding: 1pt 3pt; border-radius: 3px; }
  pre { background: #f6f6f2; border: 1px solid #e4e4de; border-radius: 6px;
        padding: 9pt 11pt; font: 8.8pt/1.45 ui-monospace, Menlo, monospace;
        overflow: hidden; white-space: pre-wrap; page-break-inside: avoid; }
  .lede { color: #55555f; font-size: 11pt; margin-bottom: 14pt; }
  .meta { color: #6a6a74; font-size: 9pt; margin-bottom: 18pt;
          padding-bottom: 10pt; border-bottom: 2px solid #d81e29; }
  .meta a { color: #1b1b20; }
  figure { margin: 10pt 0 16pt; page-break-inside: avoid; }
  figure img { width: 100%; border: 1px solid #ddddd6; border-radius: 7px; display: block; }
  figcaption { font-size: 8.8pt; color: #6a6a74; margin-top: 5pt; }
  table { border-collapse: collapse; width: 100%; margin: 6pt 0 12pt; font-size: 9.5pt; }
  th, td { border: 1px solid #e0e0da; padding: 4pt 7pt; text-align: left; vertical-align: top; }
  th { background: #f6f6f2; font-weight: 650; }
  .step { page-break-inside: avoid; }
  .note { background: #fdf3f3; border-left: 3px solid #d81e29;
          padding: 8pt 11pt; margin: 10pt 0 14pt; font-size: 10pt; }
  .num { color: #d81e29; font-weight: 700; }
`

function img(file) {
  const data = readFileSync(join(SHOTS, file)).toString('base64')
  return `data:image/png;base64,${data}`
}

function figure(file, caption) {
  return `<figure><img src="${img(file)}" alt=""><figcaption>${caption}</figcaption></figure>`
}

// --- A small markdown renderer. The write-up uses headings, bold, inline
// --- code, bullet lists, tables and paragraphs, and nothing else.
function markdown(src) {
  const lines = src.split('\n')
  const out = []
  let inList = false
  let inTable = false

  const inline = (t) =>
    t
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')

  const closeList = () => { if (inList) { out.push('</ul>'); inList = false } }
  const closeTable = () => { if (inTable) { out.push('</table>'); inTable = false } }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]

    if (/^\|/.test(line)) {
      if (/^\|[\s|:-]+\|$/.test(line)) continue
      const cells = line.split('|').slice(1, -1).map((c) => c.trim())
      if (!inTable) { out.push('<table>'); inTable = true
        out.push('<tr>' + cells.map((c) => `<th>${inline(c)}</th>`).join('') + '</tr>')
        continue
      }
      out.push('<tr>' + cells.map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>')
      continue
    }
    closeTable()

    if (/^###\s/.test(line)) { closeList(); out.push(`<h3>${inline(line.slice(4))}</h3>`); continue }
    if (/^##\s/.test(line)) { closeList(); out.push(`<h2>${inline(line.slice(3))}</h2>`); continue }
    if (/^#\s/.test(line)) { closeList(); out.push(`<h1>${inline(line.slice(2))}</h1>`); continue }

    if (/^[-*]\s/.test(line)) {
      if (!inList) { out.push('<ul>'); inList = true }
      let text = line.replace(/^[-*]\s/, '')
      while (/^\s{2,}\S/.test(lines[i + 1] ?? '')) { text += ' ' + lines[++i].trim() }
      out.push(`<li>${inline(text)}</li>`)
      continue
    }

    if (!line.trim()) { closeList(); continue }

    let para = line
    while ((lines[i + 1] ?? '').trim() && !/^[-*#|]/.test(lines[i + 1])) para += ' ' + lines[++i].trim()
    closeList()
    out.push(`<p>${inline(para)}</p>`)
  }
  closeList()
  closeTable()
  return out.join('\n')
}

function page(title, body) {
  return `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>
    <style>${CSS}</style></head><body>${body}</body></html>`
}

const META = `<div class="meta">
  Live app · <a href="https://social-listening-agent-yui5.vercel.app/">social-listening-agent-yui5.vercel.app</a><br>
  Source · <a href="https://github.com/latt3y/Social-Listening-Agent">github.com/latt3y/Social-Listening-Agent</a>
</div>`

const walkthrough = page(
  'Social Listening Agent — how it works',
  `<h1>Social Listening Agent</h1>
   <p class="lede">A walkthrough of the app, with screenshots of each step.</p>
   ${META}

   <p>The tool takes a few keywords, searches four social platforms, works out
   which posts are really about someone's life event, and suggests a first
   message for a person to read and decide on.</p>

   <div class="note"><strong>Nothing is sent by the app.</strong> There is no
   send button anywhere in it. Approving a message copies it to the clipboard
   so a person sends it themselves, from their own account.</div>

   <h2><span class="num">1.</span> Type what to look for</h2>
   <p>Keywords or hashtags, one per line. The buttons above the box fill in a
   ready-made set for each of the four life events, so any category can be
   tried in one click.</p>
   ${figure('01-start.png', 'The app on first load. The search controls stay at the top of the window as you scroll.')}
   ${figure('02-keywords.png', 'Four phrases entered. Multi-word lines are matched as a whole phrase, not as loose words.')}

   <h2><span class="num">2.</span> Pick the platforms and the market</h2>
   <p>Four platforms are supported: Reddit, Bluesky, Hacker News and Mastodon.
   All four have proper public APIs. X and Instagram are deliberately left out
   — X charges for access and Instagram has no compliant way to search it, so
   including them would mean scraping.</p>
   <p>The <strong>market</strong> is not a label. It changes what the app is
   allowed to do: which life events it will write a message for, whether a
   message may mention insurance at all, and how far back it searches.</p>

   <h2><span class="num">3.</span> Watch the funnel narrow</h2>
   <p>The run happens in three steps and the numbers update as it goes.</p>
   ${figure('04-funnel.png', 'Collected, then what survived the free keyword rules, then what the model scored, then what was drafted.')}
   <p>Most of the work costs nothing. A free pass of plain rules throws away
   duplicates, old posts, marketing accounts, posts too short to judge, and
   anything not in English. Only what survives is shown to a model, which
   keeps the bill small and most of the logic readable.</p>
   ${figure('05-why-dropped.png', 'Every dropped post has a stated reason. "Author does not appear to be talking about themselves" is consistently the largest group.')}

   <h2><span class="num">4.</span> Read the queue</h2>
   <p>Each person gets a card: what they wrote, what the keyword rules noticed,
   what the model concluded and why, and the suggested message. The message can
   be edited before it is approved — the reviewer's judgement beats the
   model's.</p>
   ${figure('06-card-drafted.png', "A real lead. The post, the score, the reasoning the model gave, and a draft that refers to what the person actually said.")}

   <h2><span class="num">5.</span> See what the market refuses</h2>
   <p>Some leads never get a message. The card says so, and says why.</p>
   ${figure('07-card-blocked.png', 'Bereavement outreach is switched off in the UK, EU, Canada and Australia. The signal is still shown so a person can decide for themselves.')}
   <p>Recent bereavement is a recognised reason a customer counts as
   vulnerable, and a cold approach is hard to defend. Switching markets to the
   United States changes this: there it is allowed, but always on a gentler
   path that offers sympathy and asks for nothing.</p>
   ${figure('09-results-us.png', 'The same search under United States rules. More leads become eligible, and the rules summary updates to match.')}

   <h2><span class="num">6.</span> Decide</h2>
   <p>Approve, reject or skip. Approving copies the message so you can paste it
   into the platform yourself. Every decision is recorded with the suggestion,
   whatever you changed it to, the market whose rules shaped it, and which
   model wrote it. That record exports as JSON, CSV or Markdown.</p>

   <h2><span class="num">7.</span> Come back to it later</h2>
   <p>Finished searches are saved and listed on the left. Opening one brings the
   whole queue back without calling any API or model, which matters because a
   fresh run costs real usage and a few minutes of waiting.</p>
   ${figure('08-sticky.png', 'Scrolled down. The search controls stay pinned at the top so you can change the search without scrolling back.')}

   <h2>Light and dark</h2>
   <p>The app follows your system setting until you choose a side, after which
   your choice wins.</p>
   ${figure('10-light.png', 'The light theme.')}

   <h2>What was measured</h2>
   <p>103 real posts that all passed the keyword rules were labelled by hand.
   Only 15 are genuine leads. That is the argument for having a model stage at
   all, and it is a measurement rather than an assumption:</p>
   <pre>rules          precision 15%   recall 100%   F1 25%
rules+strict   precision 18%   recall  80%   F1 30%
model          precision 50%   recall  80%   F1 62%</pre>
   <p>The model roughly triples precision while keeping most of the recall.</p>`,
)

writeFileSync(join(OUT, 'walkthrough.html'), walkthrough)

const writeup = page(
  'Social Listening Agent — write-up',
  META + markdown(readFileSync(join(ROOT, 'WRITEUP.md'), 'utf8')),
)
writeFileSync(join(OUT, 'writeup.html'), writeup)

const browser = await puppeteer.launch({ executablePath: BRAVE, headless: 'new', args: ['--no-sandbox'] })

for (const [html, pdf] of [
  ['walkthrough.html', 'Social-Listening-Agent-walkthrough.pdf'],
  ['writeup.html', 'Social-Listening-Agent-writeup.pdf'],
]) {
  const p = await browser.newPage()
  await p.goto(`file://${join(OUT, html)}`, { waitUntil: 'networkidle0' })
  await p.pdf({ path: join(OUT, pdf), format: 'A4', printBackground: true })
  await p.close()
  console.log('wrote', pdf)
}

await browser.close()
console.log('done')
