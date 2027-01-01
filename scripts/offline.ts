import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, resolve } from 'node:path'
import { build } from 'vite'
import type { Page } from 'playwright'
import { levels, daily } from '../src/levels.ts'
import { solve, start, type Level } from '../src/puzzle.ts'
import { trips, island, frost, checkpoint } from '../src/trips.ts'
import { series, weeklyBoard } from '../src/weekly.ts'
import { observeAudio } from './audio.ts'

// A real old bundle and a new bundle on the same origin. No route mocks,
// synthetic service workers, save injection or shared browser profile.
mkdirSync('.tmp', { recursive: true })
const dir = mkdtempSync(resolve('.tmp/offline-'))
process.env.TMPDIR = dir
const { chromium } = await import('playwright')
const first = join(dir, 'first')
await build({
  build: { outDir: first },
  logLevel: 'error',
  plugins: [
    {
      name: 'distinguish-previous-build',
      transform(code, id) {
        if (id.endsWith('/src/main.ts')) return code + '\ndocument.title += " (A)"'
        if (id.endsWith('/src/style.css')) return code + '\n:root { --previous: 1; }'
      },
    },
  ],
})

const base = '/parcel-parade/'
const types: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
  '.mp3': 'audio/mpeg',
}
function release(root: string) {
  const files = new Map<string, Buffer>()
  for (const file of readdirSync(root, { recursive: true, encoding: 'utf8' }))
    if (types[extname(file)]) files.set(file, readFileSync(join(root, file)))
  return files
}
const a = release(first)
const b = release('dist')
const previous = process.env.PARCEL_PREVIOUS_DIST ? release(process.env.PARCEL_PREVIOUS_DIST) : undefined
let served = previous ?? a
let mixed = false
const server = createServer((req, res) => {
  const path = new URL(req.url!, 'http://localhost').pathname
  if (path === '/other/game' || path === base + 'api') return res.end('network')
  const file = path.slice(base.length) || 'index.html'
  const data = served.get(file)
  if (!path.startsWith(base) || !data) return res.writeHead(404).end()
  res.writeHead(200, { 'Content-Type': types[extname(file)], 'Cache-Control': 'no-store' })
  res.end(mixed && file === 'sound/post.mp3' ? data.subarray(0, 128) : data)
})
const listen = (port: number) => new Promise<void>((done) => server.listen(port, '127.0.0.1', done))
const stop = () =>
  new Promise<void>((done) => {
    server.close(() => done())
    server.closeAllConnections()
  })
await listen(0)
const address = server.address()
assert.ok(address && typeof address !== 'string')
const url = 'http://127.0.0.1:' + address.port + base
const errors: string[] = []
const phone = { width: 390, height: 844 }
async function boot() {
  const ctx = await chromium.launchPersistentContext(join(dir, 'profile'), {
    headless: true,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    deviceScaleFactor: 2,
    viewport: phone,
    reducedMotion: 'reduce',
    executablePath: process.env.PARCEL_CHROMIUM,
    env: { HOME: dir, TMPDIR: dir, PATH: process.env.PATH ?? '' },
    args: ['--disable-background-networking', '--disable-sync', '--disable-component-update'],
  })
  ctx.setDefaultTimeout(8000)
  ctx.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  ctx.on('weberror', (e) => errors.push(String(e.error())))
  ctx.on('response', (res) => {
    if (res.status() >= 400) errors.push(res.status() + ' ' + res.url())
  })
  await ctx.addInitScript(observeAudio)
  return ctx
}
let ctx = await boot()
let page: Page = ctx.pages()[0]
const action = (name: string) => page.locator(`[data-act="${name}"]:visible`).last()
let taps = 0
const tap = async (name: string) => {
  await action(name).tap()
  taps++
}
const screen = (name: string) => page.screenshot({ path: join(dir, name + '.png') })
const copies = async () => {
  const raw = await page.evaluate(() =>
    ['save', 'backup'].map((k) => localStorage.getItem('parcel-parade:' + k)),
  )
  assert.ok(raw[0] && raw[0] === raw[1])
  return raw[0]
}
const progress = async () => JSON.parse(await copies()).progress
const path = (level: Level) => solve(level, start(level))!.path
async function play(moves: number[]) {
  for (const index of moves) await tap('lane:' + index)
}
async function panel() {
  await tap('settings')
  await tap('offline')
}
const status = (message: string) => page.locator('#offline-status').filter({ hasText: message }).waitFor()
const cacheNames = () => page.evaluate(() => caches.keys())
async function verifyCache(files: Map<string, Buffer>) {
  const { version, hashes } = JSON.parse(files.get('sw.js')!.toString().split('\n')[0].split(' = ')[1])
  const name = 'parcel-parade:' + base + version
  assert.deepEqual((await cacheNames()).sort(), ['other-app', name])
  const cached = await page.evaluate(async (name) => {
    const cache = await caches.open(name)
    const result: Record<string, string> = {}
    for (const request of await cache.keys()) {
      const bytes = await (await cache.match(request))!.arrayBuffer()
      const hash = await crypto.subtle.digest('SHA-256', bytes)
      result[request.url] = Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('')
    }
    return result
  }, name)
  assert.deepEqual(
    cached,
    Object.fromEntries(Object.entries(hashes).map(([file, hash]) => [url + file, hash])),
  )
  for (const [file, bytes] of files)
    if (file !== 'sw.js') assert.equal(hashes[file], createHash('sha256').update(bytes).digest('hex'))
  console.log('✓ Verified release', version, Object.keys(cached).length, 'files')
}
async function offline() {
  await stop()
  await ctx.setOffline(true)
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Network.emulateNetworkConditions', {
    offline: true,
    latency: 0,
    downloadThroughput: 0,
    uploadThroughput: 0,
  })
}
async function online() {
  await listen(Number(new URL(url).port))
  await ctx.setOffline(false)
}
async function resumeWithAudio() {
  await tap('start')
  await page.waitForFunction(() => window.audioProbe.bank && window.audioProbe.loops === 1)
  assert.equal(await page.locator('.lane.lit').count(), 1)
  const { active } = await progress()
  await tap('lane:' + active.tip)
  await page.waitForFunction(() => window.audioProbe.peak > 0.01 && window.audioProbe.clips.length > 0)
  console.log('✓ Offline decoded 32s loop and cue, peak', await page.evaluate(() => window.audioProbe.peak))
}
async function allStops() {
  let moves = 0
  await tap('levels')
  await tap('level:1')
  for (const level of levels) {
    const route = path(level)
    if (level.id === 48) {
      // Both heads match. Sending lane 4 here strands a later truck.
      await play(route.slice(0, 3))
      const before = await progress()
      await tap('lane:3')
      moves++
      const failed = await copies()
      await tap('practice')
      assert.match(await page.locator('.reason.danger').innerText(), /대기 칸이 하나 더/)
      await screen('practice-48-trap')
      await tap('try:0')
      assert.match(await page.locator('.reason.open').innerText(), /완주 가능/)
      assert.match(await page.locator('.reason.open').innerText(), /아래 잎사귀/)
      await screen('practice-48-recovery')
      await tap('close')
      assert.equal(await copies(), failed)
      await tap('undo')
      assert.deepEqual(await progress(), { ...before, tools: { ...before.tools, undo: before.tools.undo - 1 } })
      await play(route.slice(3))
      console.log('✓ Offline stage 48 direct-load trap, comparison, one undo tool and recovery')
    } else await play(route)
    moves += route.length
    assert.equal((await progress()).stars[level.id - 1], 3)
    if (level.id % 8 === 0) console.log('✓ Offline campaign', level.id, moves, 'lane taps')
    await tap(level.id === levels.length ? 'home' : 'next')
  }
  // The first island has already been finished after the offline relaunch.
  const nextIsland = island.stops[1]
  assert.ok((await action('start').innerText()).includes(nextIsland.title))
  await tap('start')
  assert.equal(await page.locator('.game h2').innerText(), nextIsland.title)
  await tap('island')
  await tap('home')
  for (const trip of trips) {
    if (trip.id === 'frost') await tap('levels')
    await tap(trip.id)
    for (const stop of trip.stops) {
      await tap('stop:' + stop.key)
      const route = path(stop.level)
      await play(route)
      moves += route.length
      assert.equal((await progress()).stops[stop.key].best, 3)
    }
    await screen('offline-' + trip.id)
    await tap('home')
  }
  await page.reload()
  await action('start').waitFor()
  const p = await progress()
  assert.deepEqual(p.stars, Array(48).fill(3))
  assert.equal(Object.keys(p.stops).length, 12)
  assert.deepEqual(p.receipts, [])
  await tap('levels')
  assert.match(await page.locator('.mileage').innerText(), /60 \/ 60곳/)
  assert.match(await page.locator('.mileage').innerText(), /180 \/ 180/)
  assert.equal(await action('review').count(), 0)
  await screen('offline-atlas-complete')
  await tap('recommend')
  await page.locator('.itinerary').waitFor()
  await tap('levels')
  await tap('home')
  console.log('✓ Offline 60/60 fixed puzzles, 180 stars,', moves, 'lane taps, no purchases or ads')
}

// Exercise real PWA replacements in both directions. The old client must
// preserve newer trip keys and weekly progress even when writing a revision.
async function rollback(legacy: Map<string, Buffer>) {
  async function replace(files: Map<string, Buffer>) {
    const before = await copies()
    await panel()
    await status('인터넷 없이도')
    served = files
    await tap('download')
    await status('새 버전')
    await tap('download')
    await action('start').waitFor()
    await verifyCache(files)
    assert.equal(await copies(), before)
  }
  const week = '2026-12-28'
  const enter = async () => {
    await tap('weekly')
    await tap('dispatch:' + week)
  }
  await page.clock.setFixedTime(new Date('2027-01-02T09:00:00+09:00'))
  await page.reload()
  const initial = await progress()
  await enter()
  const moves = series(week).map(({ level }) => solve(level, start(level), {})!.path)
  for (const [i, route] of moves.entries()) {
    await play(route)
    if (i < 2) await tap('continueLeg')
  }
  assert.equal((await progress()).coins, initial.coins + 45)
  await tap('again')
  await play(moves[0])
  await tap('continueLeg')
  await play(moves[1].slice(0, 1))
  await tap('hint')
  await tap('weekly')
  await tap('home')
  const twins = frost.stops[1]
  const testCold = !!initial.stops?.[twins.key]?.best
  const openTwins = async () => {
    await tap('levels')
    await tap('frost')
    await tap('stop:' + twins.key)
  }
  if (testCold) {
    await openTwins()
    await play(path(twins.level).slice(0, 4))
    await tap('hint')
    assert.deepEqual(checkpoint(await progress(), twins)?.state.chill, [1, 2])
    await tap('frost')
    await tap('levels')
    await tap('home')
  }
  const saved = await progress()
  assert.deepEqual(saved.weekly[week].best, [1000, 1000, 1000])
  assert.equal(weeklyBoard(saved, week)!.run.tip, moves[1][1])
  await replace(legacy)
  await tap('levels')
  assert.equal(await action('frost').count(), 0)
  await tap('home')
  await tap('settings')
  await tap('motion')
  await tap('home')
  const changed = await progress()
  assert.deepEqual(changed, { ...saved, settings: { ...saved.settings, motion: !saved.settings.motion } })
  await screen('rollback')
  await replace(b)
  if (testCold) {
    await openTwins()
    assert.deepEqual(await page.locator('.remaining').allTextContents(), ['1수', '2수'])
    assert.equal(await page.locator('.lane.lit').count(), 1)
    await screen('upgraded-frost')
    await play(path(twins.level).slice(4))
    await tap('frost')
    await tap('levels')
    await tap('home')
    delete changed.stops[twins.key].run
    assert.deepEqual(await progress(), changed)
    console.log('✓ Restored warehouse replay, two deadlines and hint through rollback, no repeat reward')
  }
  await enter()
  assert.equal(await page.locator('.lane.lit').count(), 1)
  await screen('upgraded-hint')
  await play(moves[1].slice(1))
  await tap('continueLeg')
  await play(moves[2])
  const result = await progress()
  assert.deepEqual(result, { ...changed, weekly: { [week]: { best: [1000, 1000, 1000], solo: true } } })
  console.log('✓ PWA rollback, old release wrote settings with weekly best and hint intact, upgrade and free retry')
}

const shell = island.stops[0]
const day = '2027-01-01'
try {
  console.log('Chromium', ctx.browser()?.version(), dir)
  await page.clock.setFixedTime(new Date(day + 'T23:59:00+09:00'))
  await page.goto(url)
  await tap('start')
  for (const level of levels.slice(0, 3)) {
    await play(path(level))
    await tap(level.id === 3 ? 'island' : 'next')
  }
  await tap('pin:' + shell.key)
  await play(path(shell.level).slice(0, 3))
  await tap('hint')
  await tap('island')
  await tap('home')
  await tap('daily')
  await play(path(daily(day)).slice(0, 2))
  await tap('hint')
  const old = await copies()
  const saved = checkpoint(await progress(), shell)!.run
  assert.equal((await progress()).active.key, day)
  assert.ok(saved.tip !== undefined)
  served = a
  await page.reload()
  await action('start').waitFor()
  assert.match(await page.title(), /\(A\)$/)
  assert.equal(await copies(), old)
  assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0)
  assert.deepEqual(await cacheNames(), [])
  await page.evaluate(async () => {
    await caches.open('other-app')
  })
  await page.setViewportSize({ width: 320, height: 568 })
  await panel()
  await screen('opt-in')
  const cdp = await ctx.newCDPSession(page)
  const origin = new URL(url).origin
  await cdp.send('Storage.overrideQuotaForOrigin', { origin, quotaSize: 190000 })
  await tap('download')
  await status('저장 공간')
  await screen('quota')
  assert.deepEqual(await cacheNames(), ['other-app'])
  assert.equal(await copies(), old)
  await cdp.send('Storage.overrideQuotaForOrigin', { origin })
  await page.keyboard.press('Escape')
  assert.ok(await action('offline').evaluate((el) => el === document.activeElement))
  await page.keyboard.press('Enter')
  console.log('✓ Quota failure cleaned partial cache, keyboard reopened panel')
  const counts = page.evaluate(
    () =>
      new Promise<string[]>((resolve) => {
        const status = document.querySelector('#offline-status')!
        const messages: string[] = []
        const observer = new MutationObserver(() => {
          messages.push(status.textContent!)
          if (status.textContent!.includes('인터넷 없이도')) {
            observer.disconnect()
            resolve(messages)
          }
        })
        observer.observe(status, { childList: true })
      }),
  )
  await action('download').press('Enter')
  await status('인터넷 없이도')
  assert.ok((await counts).some((text) => text.includes('/9)')))
  await verifyCache(a)
  const parsed = await cdp.send('Page.getAppManifest')
  assert.deepEqual(parsed.errors, [])
  assert.equal(parsed.manifest.id, url)
  assert.equal(parsed.manifest.startUrl, url)
  assert.equal(parsed.manifest.scope, url)
  assert.deepEqual((await cdp.send('Page.getInstallabilityErrors')).installabilityErrors, [])
  assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.ready).scope), url)
  for (const probe of ['/other/game', base + 'api'])
    assert.equal(await page.evaluate(async (u) => (await fetch(u)).text(), probe), 'network')
  assert.equal(await copies(), old)
  console.log('✓ Opt-in, keyboard, installability, separate daily and island hints, old v1 copies unchanged')
  await offline()
  await page.clock.setFixedTime(new Date('2027-01-02T00:02:00+09:00'))
  assert.ok((await page.goto(url + 'index.html?offline'))?.fromServiceWorker())
  assert.equal(await copies(), old)
  await screen('offline-home')
  await resumeWithAudio()
  await page.setViewportSize({ width: 844, height: 390 })
  await action('lane:0').waitFor()
  await screen('landscape')
  await page.setViewportSize(phone)
  await tap('hint')
  const offlineSave = await copies()
  assert.equal((await progress()).active.path.length, 3)
  assert.deepEqual(checkpoint(await progress(), shell)!.run, saved)
  await cdp.send('Page.setWebLifecycleState', { state: 'frozen' })
  await cdp.send('Page.setWebLifecycleState', { state: 'active' })
  assert.ok((await page.reload())?.fromServiceWorker())
  assert.equal(await copies(), offlineSave)
  await panel()
  await status('오프라인 ·')
  await screen('offline')
  console.log(
    '✓ Server stopped, offline navigation, reduced motion, rotation, interruption, reload after midnight',
  )
  await cdp.detach()
  await online()
  served = b
  mixed = true
  await tap('download')
  await status('받지 못했어요')
  await verifyCache(a)
  assert.equal(await copies(), offlineSave)
  await screen('interrupted-update')
  console.log('✓ Mixed release rejected, active release and both saves intact')
  mixed = false
  await tap('close')
  await tap('home')
  await tap('start')
  const second = await ctx.newPage()
  await second.goto(url)
  await second.evaluate(async () => (await navigator.serviceWorker.ready).update())
  await second.waitForFunction(async () => !!(await navigator.serviceWorker.ready).waiting)
  await page.bringToFront()
  assert.equal(await page.locator('.lane.lit').count(), 1)
  assert.equal(await copies(), offlineSave)
  await page.keyboard.press('Escape')
  await panel()
  await status('새 버전')
  await tap('download')
  await status('다른 탭')
  await screen('other-tab')
  await offline()
  assert.ok((await page.reload())?.fromServiceWorker())
  assert.match(await page.title(), /\(A\)$/)
  await second.close()
  await panel()
  await status('새 버전')
  await screen('waiting')
  await tap('download')
  await action('start').waitFor()
  assert.doesNotMatch(await page.title(), /\(A\)$/)
  await verifyCache(b)
  assert.equal(await copies(), offlineSave)
  console.log('✓ Waiting B while A played, second tab blocked apply, offline reload A then confirmed B')
  await ctx.close()
  ctx = await boot()
  page = ctx.pages()[0]
  await ctx.setOffline(true)
  assert.ok((await page.goto(url))?.fromServiceWorker())
  assert.equal(await copies(), offlineSave)
  await resumeWithAudio()
  const islandTab = await ctx.newPage()
  await islandTab.goto(url)
  await islandTab.locator('[data-act="island"]').tap()
  await islandTab.locator(`[data-act="stop:${shell.key}"]`).tap()
  taps += 2
  assert.deepEqual(checkpoint(await progress(), shell)!.run, saved)
  await islandTab.keyboard.press(String(saved.tip! + 1))
  await page.bringToFront()
  await page.locator('.game').waitFor()
  const nextDaily = path(daily(day)).slice(4)
  await page.keyboard.press(String(nextDaily[0] + 1))
  assert.equal((await progress()).active.path.length, 5)
  assert.equal(checkpoint(await progress(), shell)!.run.path.length, 4)
  await islandTab.locator('.game').waitFor()
  await islandTab.close()
  await play(nextDaily.slice(1))
  await tap('home')
  await tap('island')
  await tap('stop:' + shell.key)
  await screen('resumed-island')
  await play(path(shell.level).slice(4))
  await tap('island')
  await tap('home')
  await page.reload()
  const done = await progress()
  assert.equal(done.daily[day], 3)
  assert.equal(done.stops[shell.key].best, 3)
  assert.deepEqual(done.stars.slice(0, 3), [3, 3, 3])
  console.log(
    '✓ Cold Chromium reboot with server stopped, daily and island resumed independently and awarded',
  )
  if (process.argv.includes('--all')) await allStops()
  await online()
  await panel()
  await status('인터넷 없이도')
  const final = await copies()
  await page.evaluate(async () => {
    const name = (await caches.keys()).find((key) => key.startsWith('parcel-parade:'))!
    await (await caches.open(name)).delete(new URL('sound/post.mp3', location.href))
  })
  await page.reload()
  await panel()
  await status('빠진 파일')
  await tap('download')
  await status('인터넷 없이도')
  await verifyCache(b)
  console.log('✓ Repaired evicted sound file')
  await tap('removeFiles')
  await tap('confirmRemove')
  await status('지웠어요')
  assert.deepEqual(await cacheNames(), ['other-app'])
  await tap('download')
  await status('인터넷 없이도')
  await verifyCache(b)
  assert.equal(await copies(), final)
  if (process.argv.includes('--rollback')) {
    assert.ok(previous && previous.has('sw.js'), 'Set PARCEL_PREVIOUS_DIST to the previous offline release')
    await tap('close')
    await tap('home')
    await rollback(previous)
  }
  assert.deepEqual(errors, [])
  console.log('✓', taps, 'touch actions')
  console.log('✓ Removal, reinstall, other cache and save preserved. No console, page or HTTP errors.')
} finally {
  if (errors.length) console.error(errors)
  await ctx.close()
  if (server.listening) await stop()
}
