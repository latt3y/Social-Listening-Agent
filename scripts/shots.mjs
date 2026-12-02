/**
 * Drives the running app and saves a screenshot of each step, for the PDF.
 *
 * Run: npm run dev, then npm run shots
 *
 * Uses replay mode on purpose. The screenshots then show the same run every
 * time instead of whatever the platforms happened to return that morning.
 */

import puppeteer from 'puppeteer-core'

const BRAVE = '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser'
const OUT = '/Users/lati/Documents/projects/assignment/docs/shots'
const KEYWORDS = 'got the keys\nfirst paying customer\njust had a baby\nmy dad passed away'

const browser = await puppeteer.launch({
  executablePath: BRAVE,
  headless: 'new',
  args: ['--no-sandbox', '--force-color-profile=srgb'],
})
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 2 })

const pause = (ms) => new Promise((r) => setTimeout(r, ms))
const shot = async (name, opts = {}) => {
  await page.screenshot({ path: `${OUT}/${name}.png`, ...opts })
  console.log('shot:', name)
}

async function setMarket(market) {
  await page.evaluate((m) => {
    const sel = document.querySelector('#market')
    if (!sel || sel.value === m) return
    const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set
    setter.call(sel, m)
    sel.dispatchEvent(new Event('change', { bubbles: true }))
  }, market)
  await pause(400)
}

async function findPeople() {
  await page.evaluate(() => {
    const go = [...document.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Find people'),
    )
    go?.click()
  })
  await pause(7000)
}

await page.goto('http://localhost:3000/', { waitUntil: 'networkidle0' })
await pause(1500)
await shot('01-start')

await page.evaluate((text) => {
  const ta = document.querySelector('#keywords')
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set
  setter.call(ta, text)
  ta.dispatchEvent(new Event('input', { bubbles: true }))
}, KEYWORDS)
await pause(500)
await shot('02-keywords')

await setMarket('uk')
await findPeople()
await shot('03-results-uk')

const sections = await page.$$('main section')
if (sections[0]) {
  await sections[0].screenshot({ path: `${OUT}/04-funnel.png` })
  console.log('shot: 04-funnel')
}

await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((x) =>
    x.textContent?.includes('were dropped'),
  )
  b?.click()
})
await pause(700)
if (sections[0]) {
  await sections[0].screenshot({ path: `${OUT}/05-why-dropped.png` })
  console.log('shot: 05-why-dropped')
}

const cards = await page.$$('article')
for (const card of cards) {
  const hasDraft = await card.evaluate((el) => Boolean(el.querySelector('textarea')))
  if (hasDraft) {
    await card.screenshot({ path: `${OUT}/06-card-drafted.png` })
    console.log('shot: 06-card-drafted')
    break
  }
}
for (const card of cards) {
  const blocked = await card.evaluate((el) =>
    Boolean(el.textContent?.includes('No message drafted')),
  )
  if (blocked) {
    await card.screenshot({ path: `${OUT}/07-card-blocked.png` })
    console.log('shot: 07-card-blocked')
    break
  }
}

await page.evaluate(() => window.scrollTo({ top: 850 }))
await pause(1000)
await shot('08-sticky')

await page.evaluate(() => window.scrollTo({ top: 0 }))
await pause(500)
await setMarket('us')
await findPeople()
await shot('09-results-us')

await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find(
    (x) => x.getAttribute('aria-label') === 'Light theme',
  )
  b?.click()
})
await pause(900)
await shot('10-light')

await browser.close()
console.log('done')
