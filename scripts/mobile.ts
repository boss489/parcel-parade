import { playMaster, playMasterExpansion, playMasterMedals, playSplitParking } from './master.ts'
import { playObservatory } from './observatory.ts'
import { playFrost } from './frost.ts'
import { playRoutes } from './routes.ts'
import { playWeekly } from './weekly.ts'
import { playIsland } from './island.ts'
import { playHarbor } from './harbor.ts'
import { checkAudio } from './audio.ts'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { levels, daily } from '../src/levels.ts'
import { replay, solve, type Level } from '../src/puzzle.ts'
import { fresh, type Progress } from '../src/progress.ts'
import type { Run } from '../src/run.ts'

// Keep the browser profile, logs and transient data inside this repository.
const tmp = resolve('.tmp')
mkdirSync(tmp, { recursive: true })
const workspace = mkdtempSync(join(tmp, 'touch-'))
const screenshots = join(workspace, 'screens')
process.env.TMPDIR = workspace
const { chromium } = await import('playwright')
const url = 'http://127.0.0.1:5201/parcel-parade/'
const sizes = {
  small: { width: 320, height: 568 },
  phone: { width: 390, height: 844 },
  large: { width: 430, height: 932 },
  landscape: { width: 844, height: 390 },
}
const context = await chromium.launchPersistentContext(join(workspace, 'profile'), {
  headless: true,
  executablePath: process.env.PARCEL_CHROMIUM,
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 2,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
  viewport: sizes.phone,
  artifactsDir: join(workspace, 'artifacts'),
  env: { HOME: workspace, TMPDIR: workspace, PATH: process.env.PATH ?? '' },
  args: ['--disable-background-networking', '--disable-sync', '--disable-component-update'],
})
const page = context.pages()[0] ?? (await context.newPage())
page.setDefaultTimeout(5000)
const errors: string[] = []
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text())
})
page.on('pageerror', (err) => errors.push(err.message))
page.on('response', (res) => {
  if (res.status() >= 400) errors.push(`${res.status()} ${res.url()}`)
})
await context.route(/^https?:/, (route) => {
  if (new URL(route.request().url()).origin === new URL(url).origin) return route.continue()
  errors.push('Blocked external URL ' + route.request().url())
  return route.abort()
})

let last = ''
let taps = 0
let laneTaps = 0
const action = (name: string) => page.locator(`[data-act="${name}"]:visible`).last()
const ready = (name: string) => action(name).waitFor({ state: 'visible' })
async function tap(name: string) {
  last = name
  await action(name).tap()
  taps++
  if (name.startsWith('lane:')) laneTaps++
}
async function resize(size: keyof typeof sizes) {
  await page.setViewportSize(sizes[size])
  await page.locator('#app .screen').waitFor()
  await page.waitForFunction(
    ([w, h]) => innerWidth === w && innerHeight === h,
    [sizes[size].width, sizes[size].height],
  )
}
async function screen(name: string, targets: string[] = []) {
  await page.screenshot({ path: join(screenshots, `${name}.png`), animations: 'disabled' })
  const { width, height } = page.viewportSize()!
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  assert.ok(overflow <= 1, `${name}: horizontal overflow ${overflow}px`)
  for (const target of targets) {
    const b = await action(target).boundingBox()
    assert.ok(
      b &&
        b.x >= -1 &&
        b.y >= -1 &&
        b.x + b.width <= width + 1 &&
        b.y + b.height <= height + 1 &&
        b.width >= 44 &&
        b.height >= 44,
      `${name}: ${target} outside viewport or too small: ${JSON.stringify(b)}`,
    )
  }
}

const homeButtons = ['weekly', 'island', 'harbor', 'start', 'daily', 'levels', 'sound', 'settings', 'shop', 'hub', 'missions']
const playButtons = ['lane:0', 'lane:1', 'lane:2', 'undo', 'hint', 'slot', 'restart', 'home', 'sound', 'help']
type Profile = Omit<Progress, 'active'> & { active: Run | null }
async function read(): Promise<Profile> {
  return page.evaluate(() => JSON.parse(localStorage.getItem('parcel-parade:save') || '{}').progress)
}
async function lane(index: number, length: number | null) {
  await tap(`lane:${index}`)
  await page.waitForFunction((expected) => {
    const { progress } = JSON.parse(localStorage.getItem('parcel-parade:save') || '{}')
    return expected === null ? progress?.active === null : progress?.active?.path.length === expected
  }, length)
}
async function complete(level: Level, key: number | string = level.id) {
  await ready('lane:0')
  const run = (await read()).active
  assert.ok(run && run.key === key && run.extra === 0, `Wrong active run for ${key}: ${JSON.stringify(run)}`)
  const state = replay(level, run.path)!
  const result = solve(level, state)!
  assert.equal(state.parks + result.parks, level.par)
  for (const [i, index] of result.path.entries()) {
    await lane(index, i === result.path.length - 1 ? null : run.path.length + i + 1)
  }
  await ready(level.id > 0 && level.id < 48 ? 'next' : 'retry')
  const p = await read()
  assert.equal(typeof key === 'number' ? p.stars[key - 1] : p.daily[key], 3)
  if (level.id === 1 || level.id === 48) {
    await page.waitForTimeout(500)
    assert.equal(await page.locator('.target b').textContent(), '3 / 3')
    await screen(`win-${String(level.id).padStart(2, '0')}`)
  }
  if (level.id <= 3 || level.id % 8 === 0) {
    console.log(`✓ ${key}: ${[...run.path, ...result.path].map((i) => i + 1).join('')} / parks ${level.par}`)
  }
}

async function tutorial() {
  await page.goto(url)
  await ready('start')
  assert.ok(await page.evaluate(() => navigator.maxTouchPoints > 0))
  for (const size of ['small', 'large', 'phone'] as const) {
    await resize(size)
    await screen(`title-${sizes[size].width}`, homeButtons)
  }
  // Simulated insets are a layout test, not a physical phone certification.
  const insets = await page.addStyleTag({ content: ':root{--top:47px;--bottom:34px}' })
  await screen('safe-area-390', homeButtons)
  assert.ok((await action('settings').boundingBox())!.y >= 47)
  await tap('start')
  await ready('lane:0')
  await screen('safe-play-390', playButtons)
  assert.ok((await action('undo').boundingBox())!.y + (await action('undo').boundingBox())!.height <= 810)
  await insets.evaluate((el) => el.parentNode?.removeChild(el))
  await screen('stage-01-390', playButtons)
  await tap('help')
  await screen('tutorial')
  await tap('close')
  await lane(0, 1)
  const saved = await read()
  assert.deepEqual(saved.active?.path, [0])
  await resize('landscape')
  await screen('landscape', playButtons)
  await resize('phone')
  const cdp = await context.newCDPSession(page)
  await cdp.send('Page.setWebLifecycleState', { state: 'frozen' })
  await cdp.send('Page.setWebLifecycleState', { state: 'active' })
  await cdp.detach()
  assert.deepEqual(await read(), saved)
  await page.reload()
  await tap('start')
  assert.deepEqual((await read()).active, saved.active)
  // Fault injection only in this test's disposable profile. Never inject progress.
  await page.evaluate(() => localStorage.setItem('parcel-parade:save', '{'))
  await page.reload()
  await tap('start')
  assert.deepEqual((await read()).active, saved.active)
  await complete(levels[0])
  await tap('next')
  await ready('lane:0')
  await resize('small')
  await screen('stage-02-320', playButtons)
  await tap('help')
  await tap('close')
  for (const recover of ['retry', 'undo']) {
    await lane(0, 1)
    await lane(0, 2)
    await ready('retry')
    if (recover === 'retry') await screen('loss-02')
    const before = await read()
    await tap(recover)
    const after = await read()
    assert.deepEqual(after.active?.path, recover === 'retry' ? [] : [0])
    assert.equal(after.tools.undo, before.tools.undo - Number(recover === 'undo'))
  }
  await complete(levels[1])
  await tap('home')
  await ready('start')
  console.log('✓ Touch, rotation, lifecycle, reload, backup recovery, retry and undo')
}

async function rescue() {
  await resize('small')
  await tap('levels')
  await tap('level:2')
  await lane(0, 1)
  await lane(0, 2)
  await tap('slot')
  await tap('addSlot')
  const recovered = (await read()).active!
  assert.equal(recovered.extra, 1)
  await page.reload()
  await tap('start')
  assert.deepEqual((await read()).active, recovered)
  const level = levels[1]
  const tail = solve(level, replay(level, recovered.path, 1)!)!.path
  for (const [i, index] of tail.entries()) await lane(index, i === tail.length - 1 ? null : i + 3)
  await ready('next')
  assert.equal((await read()).stars[1], 3, 'a two-star replay cannot lower the best score')
  assert.equal(await page.locator('.prize .stars').getAttribute('aria-label'), '별 2개')
  await screen('rescue')
  await tap('home')
}

async function storageFault() {
  await resize('small')
  await page.evaluate(() => {
    localStorage.setItem('parcel-parade:save', '{corrupt')
    localStorage.setItem('parcel-parade:backup', '{unreadable')
  })
  await page.reload()
  await ready('storage')
  await screen('storage-error', homeButtons)
  await tap('start')
  await tap('lane:0')
  await tap('home')
  await tap('storage')
  await tap('resave')
  assert.deepEqual(
    await page.evaluate(() => [
      localStorage.getItem('parcel-parade:save'),
      localStorage.getItem('parcel-parade:backup'),
    ]),
    ['{corrupt', '{unreadable'],
  )
  await tap('settings')
  await tap('reset')
  await tap('close')
  await tap('reset')
  await tap('confirmReset')
  await ready('start')
  assert.equal(await read(), undefined)
  console.log(
    '✓ Two-star rescue after reload, preserved best and both unreadable copies until explicit reset',
  )
}

async function campaign() {
  await resize('phone')
  const before = await read()
  await tap('missions')
  await screen('missions')
  await tap('claim:first')
  assert.equal((await read()).coins, before.coins + 40)
  await tap('home')
  await tap('settings')
  await screen('settings')
  await tap('motion')
  assert.equal((await read()).settings.motion, false)
  await tap('home')
  await tap('levels')
  assert.equal(await action('level:4').isDisabled(), true)
  await screen('map')
  await tap('level:3')
  for (const level of levels.slice(2)) {
    await ready('lane:0')
    if (level.id === 17 || level.id === 48) {
      if (level.id === 48) {
        await resize('small')
        await screen('stage-48-320', [...playButtons, 'lane:3'])
      }
      await resize('large')
      await screen(`stage-${level.id}-430`, [...playButtons, 'lane:3'])
    }
    if (level.id === 33) await resize('small')
    await complete(level)
    await tap(level.id === 48 ? 'home' : 'next')
  }
  const cleared = await read()
  assert.deepEqual(cleared.stars, Array(48).fill(3))
  assert.deepEqual(cleared.receipts, [])
  console.log(`✓ Campaign: 144 stars, ${laneTaps} lane taps including both failures, no purchases or ads`)
  await resize('phone')
  await tap('daily')
  await ready('lane:0')
  const key = (await read()).active?.key
  assert.ok(typeof key === 'string')
  await screen('daily', playButtons)
  await complete(daily(key), key)
  assert.equal((await read()).gems, cleared.gems + 6)
  await tap('home')
}

async function upgradesAndShop() {
  await tap('hub')
  for (const n of [2, 3, 4]) {
    await tap('upgrade')
    assert.equal((await read()).hub, n)
  }
  await page.locator('#toast:empty').waitFor({ state: 'attached' })
  await screen('hub')
  await tap('home')
  await tap('shop')
  await screen('shop')
  await tap('skins')
  await screen('skins')
  const balance = (await read()).coins
  await tap('buy:box1')
  const equipped = await read()
  assert.equal(equipped.skin.box, 1)
  assert.equal(equipped.coins, balance - 120)
  await tap('mock')
  await screen('mock')
  for (const outcome of ['fail', 'cancel', 'success']) {
    await tap('pack:pocket')
    await tap(`outcome:${outcome}`)
    await ready('close')
    if (outcome === 'success') {
      await ready('duplicate')
      const granted = await read()
      assert.equal(granted.gems, equipped.gems + 20)
      assert.equal(granted.receipts.length, 1)
      await tap('duplicate')
      assert.deepEqual(await read(), granted)
      await screen('duplicate')
    } else {
      assert.deepEqual(await read(), equipped)
    }
    await tap('close')
  }
  for (const offer of ['kit', 'trunk', 'ad']) {
    for (const outcome of ['cancel', 'fail', 'success']) {
      const old = await read()
      await tap('pack:' + offer)
      await tap('outcome:' + outcome)
      await ready('close')
      const received = await read()
      if (outcome === 'success') {
        assert.equal(received.receipts.length, old.receipts.length + 1)
        if (offer === 'ad') {
          assert.equal(received.tools.hint, old.tools.hint + 1)
          assert.equal(received.tools.undo, old.tools.undo + 1)
        } else if (offer === 'kit') {
          assert.equal(received.coins, old.coins + 400)
          assert.equal(received.tools.slot, old.tools.slot + 5)
        } else assert.equal(received.gems, old.gems + 85)
        await tap('duplicate')
        assert.deepEqual(await read(), received)
      } else assert.deepEqual(received, old)
      await tap('close')
    }
  }
  const saved = await read()
  assert.equal(saved.receipts.length, 4)
  await tap('skins')
  await tap('buy:truck2')
  await tap('buy:workshop2')
  await tap('home')
  await screen('night-390', homeButtons)
  const night = await read()
  assert.deepEqual(night.skin, { truck: 2, box: 1, workshop: 2 })
  await page.reload()
  await ready('start')
  assert.deepEqual(await read(), night)
  console.log('✓ Hub, skin equip, mock fail/cancel/success/duplicate, persistent settings and receipts')
}

async function toolsAndReset() {
  // All 48 campaign stops are complete. Home now recommends the first island.
  assert.match(await action('start').innerText(), /소라 해변/)
  await tap('levels')
  await action('level:48').scrollIntoViewIfNeeded()
  await screen('atlas-final-district', ['level:48'])
  await tap('level:48')
  const before = await read()
  await tap('hint')
  assert.equal((await read()).tools.hint, before.tools.hint - 1)
  await tap('slot')
  await tap('addSlot')
  assert.equal((await read()).tools.slot, before.tools.slot - 1)
  assert.equal((await read()).active?.extra, 1)
  await lane(0, 1)
  await tap('restart')
  await tap('retry')
  assert.deepEqual((await read()).active?.path, [])
  assert.equal((await read()).active?.extra, 0)
  await tap('home')
  await tap('settings')
  await tap('reset')
  await ready('confirmReset')
  await screen('reset')
  await tap('confirmReset')
  await ready('start')
  await page.reload()
  await tap('start')
  const clean = await read()
  assert.equal(clean.active?.key, 1)
  assert.deepEqual({ ...clean, active: null }, fresh())
  console.log('✓ Hint, temporary slot, restart and confirmed reset')
}

try {
  console.log(`Chromium ${context.browser()?.version()}, screenshots: ${screenshots}`)
  if (process.argv.includes('--split-parking')) {
    await playSplitParking({ page, url, tap, read, screen, resize, complete })
  } else if (process.argv.includes('--master-medals')) {
    await playMasterMedals({ page, url, tap, read, screen, resize, complete })
  } else if (process.argv.includes('--master-expansion')) {
    await playMasterExpansion({ page, url, tap, read, screen, resize, complete })
  } else if (process.argv.includes('--master')) {
    await playMaster({ page, url, tap, read, screen, resize, complete })
  } else if (process.argv.includes('--observatory')) {
    await playObservatory({ page, url, tap, read, screen, resize, complete })
  } else if (process.argv.includes('--frost')) {
    await playFrost({ page, url, tap, read, screen, resize, complete })
  } else if (process.argv.includes('--routes')) {
    await playRoutes({ page, url, tap, read, screen, resize, complete })
  } else if (process.argv.includes('--weekly')) {
    await playWeekly({ page, url, tap, read, screen, resize, complete })
  } else if (process.argv.includes('--island')) {
    await playIsland({ page, url, tap, read, screen, resize, complete })
  } else if (process.argv.includes('--harbor')) {
    await playHarbor({ page, url, tap, read, screen, resize, complete })
  } else {
    await tutorial()
    if (process.env.MOBILE_QUICK !== '1') {
      await campaign()
      await upgradesAndShop()
    }
    await rescue()
    if (process.env.MOBILE_QUICK !== '1') {
      await resize('phone')
      await toolsAndReset()
    }
    await storageFault()
    await checkAudio(page, tap, screen)
  }
  assert.deepEqual(errors, [])
  console.log(`✓ ${taps} touch actions, no page, console or HTTP errors`)
} catch (error) {
  const failure = join(workspace, 'failure.png')
  console.error(`Last touch: ${last}, completed taps: ${taps}, screenshot: ${failure}`, errors)
  console.error(
    await page
      .locator('body')
      .innerText()
      .catch(() => 'No document'),
  )
  await page.screenshot({ path: failure }).catch(() => {})
  throw error
} finally {
  await context.close()
}
