// Browser smoke test of the production build at 1440, 390 and 360 pixels wide.
// Usage: pnpm build && pnpm smoke   (CHROMIUM_PATH may point at any Chromium or Chrome binary)
// Screenshots go to .cache/smoke/ (or SMOKE_OUT).

import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, type Browser, type Page } from 'playwright-core'
import { chromiumPath, serveDist } from './serve.ts'

const outDir = process.env.SMOKE_OUT ?? join(import.meta.dirname, '..', '.cache', 'smoke')
mkdirSync(outDir, { recursive: true })
let passed = 0

function check(cond: unknown, message: string): void {
  if (!cond) throw new Error(`smoke check failed: ${message}`)
  passed++
  console.log(`ok - ${message}`)
}

async function shot(page: Page, name: string, full = false): Promise<void> {
  await page.screenshot({ path: join(outDir, `${name}.png`), fullPage: full })
}

async function scenario(page: Page, url: string, width: number): Promise<void> {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto(url)
  await page.locator('h1').waitFor()
  check((await page.locator('h1').innerText()).includes('error bars you can defend'), `${width}px: the hero headline is shown`)
  await page.locator('.hero .bars').waitFor()
  check(await page.locator('.hero .badge-sample').isVisible(), `${width}px: the hero product is labelled as sample data`)
  await shot(page, `hero-${width}`)

  // The hero's slider, by keyboard: a hand-timed swing disagrees, a well-timed one agrees.
  await page.locator('.hero .verdict-head', { hasText: 'These two disagree.' }).waitFor()
  check(true, `${width}px: the hero opens on a period timed by hand, where the two answers disagree`)
  await page.locator('.hero input[type="range"]').focus()
  await page.keyboard.press('Home')
  await page.locator('.hero .verdict-head', { hasText: 'The two agree.' }).waitFor()
  check((await page.locator('.hero output').innerText()) === 'T = 1.97 ± 0.01 s', `${width}px: with the period timed well the two agree`)

  // The calculator: keyboard to an example, check the numbers.
  const app = page.locator('#app')
  await app.scrollIntoViewIfNeeded()
  const bucknell = app.locator('.chip', { hasText: 'Bucknell' })
  await bucknell.focus()
  await page.keyboard.press('Enter')
  await app.locator('.badge-worked').waitFor()
  const answers = await app.locator('.answer-value').allInnerTexts()
  check(answers[0]!.replace(/\s+/g, ' ').includes('9.8 ± 0.2'), `${width}px: Bucknell example gives 9.8 ± 0.2 with automatic figures`)
  await app.locator('select').first().selectOption('2')
  check((await app.locator('.answer-value').first().innerText()).replace(/\s+/g, ' ').includes('9.77 ± 0.22'), `${width}px: with two figures it matches the handout, 9.77 ± 0.22`)
  check((await app.locator('.term').count()) === 2, `${width}px: the working shows one term per input`)
  await shot(page, `app-bucknell-${width}`)
  await app.locator('.bench-working').scrollIntoViewIfNeeded()
  await shot(page, `working-${width}`)

  // The bad example fires the warning; the projectile one too.
  await app.locator('.chip', { hasText: 'One swing' }).click()
  await app.locator('.verdict-head', { hasText: 'These two disagree.' }).waitFor()
  check((await app.locator('.verdict-reasons li').count()) >= 3, `${width}px: the warning lists at least three failed checks`)
  await app.locator('.answers').scrollIntoViewIfNeeded()
  await shot(page, `app-disagree-${width}`)

  // Typing a formula error points at it; unrounded numbers on request.
  const formula = app.locator('.input-formula')
  await formula.fill('g = 4 pi^2 L / (T^2')
  check((await app.locator('.field-help .error').innerText()).includes('never closed'), `${width}px: an unclosed bracket is reported`)
  await formula.fill('g = 4 pi^2 L / T^2')
  await app.locator('.check input').check()
  check(/\d\.\d{5,}/.test(await app.locator('.answer-value').first().innerText()), `${width}px: unrounded numbers show on request`)

  // Focus is visible on the examples when reached with the keyboard.
  await bucknell.focus()
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
  const outline = await bucknell.evaluate((el) => getComputedStyle(el).outlineStyle)
  check(outline === 'solid', `${width}px: keyboard focus is outlined`)

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  check(overflow <= 0, `${width}px: no horizontal scrolling`)
  await page.evaluate(() => window.scrollTo(0, 0))
  await shot(page, `full-${width}`, true)
  check(errors.length === 0, `${width}px: no page errors (${errors.join(' | ')})`)
}

/** Holds the privacy page to what the site does: one host, nothing stored, and a calculator that works offline once loaded. */
async function privacyScenario(browser: Browser, url: string): Promise<void> {
  const context = await browser.newContext()
  const hosts = new Set<string>()
  context.on('request', (r) => {
    if (r.url().startsWith('http')) hosts.add(new URL(r.url()).host)
  })
  const page = await context.newPage()
  await page.goto(`${url}privacy/`)
  check((await page.locator('main').innerText()).includes('This site sets no cookies'), 'privacy: the page states what is stored')
  await page.goto(url, { waitUntil: 'networkidle' })
  await context.setOffline(true)
  await page.locator('#app .chip', { hasText: 'Bucknell' }).click()
  await page.locator('#app select').first().selectOption('2')
  check((await page.locator('#app .answer-value').first().innerText()).replace(/\s+/g, ' ').includes('9.77 ± 0.22'), 'privacy: the calculator works with the network off once the page has loaded')
  await context.setOffline(false)
  const stored = await page.evaluate(async () => [document.cookie, ...Object.keys(localStorage), ...Object.keys(sessionStorage), ...(await indexedDB.databases()).map((d) => d.name ?? ''), ...(await caches.keys())].filter((x) => x !== ''))
  check(stored.length === 0 && (await context.cookies()).length === 0, `privacy: no cookie and nothing in browser storage (${stored.join(', ')})`)
  check([...hosts].join() === new URL(url).host, `privacy: no other host is contacted (${[...hosts].join(', ')})`)
  await context.close()
}

const { server, url } = await serveDist()
const browser = await chromium.launch({ executablePath: chromiumPath() })
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [360, 740],
  ] as const) {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' })
    await scenario(await context.newPage(), url, width)
    await context.close()
  }
  await privacyScenario(browser, url)
  console.log(`${passed} smoke checks passed`)
} finally {
  await browser.close()
  server.close()
}
