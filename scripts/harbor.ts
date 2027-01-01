import assert from 'node:assert/strict'
import { join } from 'node:path'
import type { Page } from 'playwright'
import { levels } from '../src/levels.ts'
import { solve, start, type Level } from '../src/puzzle.ts'
import type { Progress } from '../src/progress.ts'
import { checkpoint, harbor } from '../src/trips.ts'

export type Actions = {
  page: Page
  url: string
  tap: (name: string) => Promise<void>
  read: () => Promise<Progress>
  screen: (name: string, targets?: string[]) => Promise<void>
  resize: (size: 'small' | 'phone' | 'large' | 'landscape') => Promise<void>
  complete: (level: Level) => Promise<void>
}

// No progress injection. To exercise migration, supply a previous production
// dist directory for the first eight stages, then reload on the same origin.
export async function playHarbor({ page, url, tap, read, screen, resize, complete }: Actions) {
  const previous = process.env.PARCEL_PREVIOUS_DIST
  const buttons = harbor.stops.map((s) => 'stop:' + s.key)
  const controls = [
    'lane:0',
    'lane:1',
    'lane:2',
    'lane:3',
    'undo',
    'hint',
    'restart',
    'sound',
    'help',
    'harbor',
  ]
  const action = (key: string) => page.locator(`[data-act="${key}"]`).last()
  const copies = () =>
    page.evaluate(() => ['save', 'backup'].map((k) => localStorage.getItem('parcel-parade:' + k)))
  const lane = (index: number) => tap('lane:' + index)
  const travel = async (digits: string) => {
    for (const digit of digits) await lane(Number(digit) - 1)
  }
  const route = url + '**'
  if (previous) {
    await page.route(route, (request) => {
      const file = request.request().url().slice(url.length) || 'index.html'
      if (!/^(index\.html|(assets|sound)\/[\w.-]+)$/.test(file)) return request.abort()
      return request.fulfill({ path: join(previous, file) })
    })
  }
  await page.goto(url)
  assert.ok(await page.evaluate(() => navigator.maxTouchPoints > 0))
  if (!previous) {
    await resize('small')
    await screen('port-title-320', ['harbor', 'start', 'daily'])
    await tap('harbor')
    for (const name of buttons) assert.ok(await action(name).isDisabled())
    await screen('port-locked-320', ['levels'])
    await tap('levels')
    await tap('level:1')
  } else await tap('start')
  for (const level of levels.slice(0, 8)) {
    await complete(level)
    if (level.id !== 8) await tap('next')
  }
  if (!previous) {
    await screen('port-unlock-320', ['next', 'harbor'])
    await tap('harbor')
    await screen('port-enter-320', [buttons[0]])
  } else {
    await tap('next')
    await tap('slot')
    await tap('addSlot')
    await travel('24')
    await tap('hint')
  }
  const legacy = await read()
  assert.deepEqual(legacy.stars.slice(0, 8), Array(8).fill(3))
  assert.ok(!legacy.stops)
  if (previous) assert.deepEqual(legacy.active, { key: 9, path: [1, 3], tip: 1, extra: 1 })
  else assert.equal(legacy.active, null)
  const raw = await copies()
  assert.ok(raw[0] && raw[0] === raw[1])
  if (previous) await page.unroute(route)
  await page.reload()
  await action('harbor').waitFor()
  assert.deepEqual(await copies(), raw)
  console.log(
    `✓ ${previous ? 'Previous build stage 9, two moves, slot and hint' : 'Fresh district clear with no active run'} reloaded byte-for-byte in both v1 copies`,
  )
  await resize('phone')
  await tap('harbor')
  await screen('port-sos-390', buttons)
  await tap(buttons[0])
  await tap('help')
  assert.match(await page.locator('.modal').innerText(), /무료/)
  await tap('close')
  for (const [i, stop] of harbor.stops.entries()) {
    const { level } = stop
    const { path } = solve(level, start(level))!
    const before = await read()
    assert.equal(await page.locator('[data-act="slot"]').count(), 0)
    await resize((['small', 'phone', 'large'] as const)[i])
    await screen(stop.key, controls)
    if (i !== 2) {
      await lane(3)
      assert.match(await page.locator('#toast').innerText(), i ? /유리잔/ : /열려요/)
      assert.deepEqual(await read(), before)
    }
    await travel(['111', '2211211', '444'][i])
    await page.locator('.modal').waitFor()
    const doomed = await read()
    await page.reload()
    await tap('harbor')
    assert.match(await action(buttons[i]).innerText(), /막힌 판/)
    await tap(buttons[i])
    await screen(stop.key + '-blocked', ['undo', 'retry'])
    assert.deepEqual(await read(), doomed)
    await tap('undo')
    assert.equal(await page.locator('.modal').count(), 0)
    await lane(i === 2 ? 3 : 0)
    await tap('retry')
    assert.deepEqual(await read(), before)
    await lane(path[0])
    await tap('restart')
    await tap('retry')
    assert.deepEqual(await read(), before)
    await tap('hint')
    assert.ok(await action('lane:' + path[0]).evaluate((el) => el.classList.contains('lit')))
    await lane(path[0])
    await tap('undo')
    assert.deepEqual(await read(), before)
    for (const [j, index] of path.slice(0, -1).entries()) {
      await lane(index)
      if (i === 2 && j === 11) {
        assert.match(await page.locator('#departure').textContent() ?? '', /번개.*물방울 소포 3개.*2대.*5번 하트/)
        assert.equal(await page.locator('.transfer').innerText(), '2대 연쇄 출발')
      }
      if (i === 2 && j === 12) {
        assert.equal(await page.locator('#departure').textContent(), '')
        assert.deepEqual(checkpoint(await read(), stop)?.run.path, path.slice(0, 13))
      }
      if (i === 0 && j === 4) {
        assert.match(await page.locator('.coach').innerText(), /길이 열렸어요/)
        await screen('port-open-gate-320')
      }
      if (i === 1 && j === 12) {
        assert.match(await page.locator('.coach').innerText(), /유리 2 \/ 4개/)
        await screen('port-glass-progress')
      }
    }
    if (i === 2) {
      await resize('small')
      assert.match(await page.locator('.coach').innerText(), /별 3개 준비 완료/)
      await screen('port-chain-ready-320', controls)
      await resize('landscape')
      await screen('harbor-landscape', controls)
      await resize('phone')
    }
    const saved = await read()
    assert.deepEqual(checkpoint(saved, stop)?.run.path, path.slice(0, -1))
    await page.reload()
    await tap('harbor')
    assert.match(await action(buttons[i]).innerText(), /이어하기/)
    await tap(buttons[i])
    assert.deepEqual(await read(), saved)
    await lane(path.at(-1)!)
    if (i === 2) {
      const modal = page.getByRole('dialog')
      assert.equal(await modal.getAttribute('aria-describedby'), 'last-delivery')
      assert.match(await page.locator('#last-delivery').textContent() ?? '', /하트.*별 소포 3개.*2대.*6대/)
      assert.equal(await page.locator('#departure').textContent(), '')
      await screen('port-chain-result', ['retry', 'harbor'])
    }
    await page.locator('.stamp-prize').waitFor()
    await page.waitForTimeout(i === 2 ? 1000 : 550)
    await screen(stop.key + '-win', ['retry', 'harbor'])
    const cleared = await read()
    assert.deepEqual(cleared.stops?.[stop.key], { best: 3 })
    assert.deepEqual(cleared.active, legacy.active)
    assert.deepEqual(cleared.tools, legacy.tools)
    assert.equal(cleared.coins - before.coins, stop.reward.coins)
    assert.equal(cleared.gems - before.gems, stop.reward.gems ?? 0)
    assert.deepEqual(cleared.receipts, [])
    if (i === 2) await page.emulateMedia({ reducedMotion: 'reduce' })
    await tap('retry')
    if (i === 1) {
      await travel('112222331143444')
      assert.equal(await page.locator('.stamp-prize .stars').getAttribute('aria-label'), '별 2개')
    } else {
      for (const index of path) await lane(index)
    }
    assert.match(await page.locator('.bounty').innerText(), /이미/)
    if (i === 2) {
      assert.match(await page.locator('.delivery-chain').innerText(), /한 수에 2대!.*자동 적재 3개/s)
      assert.equal(await page.locator('.fly, .fleck').count(), 0)
      assert.equal(await page.evaluate(() => document.getAnimations().length), 0)
      await screen('port-chain-still', ['retry', 'harbor'])
      await page.emulateMedia({ reducedMotion: 'no-preference' })
    }
    assert.deepEqual(await read(), cleared)
    await tap('harbor')
    await resize('phone')
    await screen('port-map-' + (i + 1), buttons)
    assert.equal(await page.locator('.port-stop .earned').count(), i + 1)
    for (const [j, key] of buttons.entries()) assert.equal(await action(key).isDisabled(), j > i + 1)
    if (i < 2) {
      // Replay the prior stop and use its next-stop shortcut into a saved board.
      await tap(buttons[i + 1])
      const head = solve(harbor.stops[i + 1].level, start(harbor.stops[i + 1].level))!.path[0]
      await lane(head)
      const snapshot = await read()
      await tap('harbor')
      await tap(buttons[i])
      for (const index of path) await lane(index)
      await tap(buttons[i + 1])
      assert.deepEqual(await read(), snapshot)
      await tap('undo')
    }
    console.log(
      `✓ ${stop.key} ${path.map((n) => n + 1).join('')}, par ${level.par}, loss/reload/undo, retry, stamp and no duplicate rewards`,
    )
  }
  await page.reload()
  await tap('harbor')
  assert.equal(await page.locator('.port-stop .earned').count(), 3)
  await tap('home')
  const { stops, ...rest } = await read()
  assert.deepEqual(rest, { ...legacy, coins: legacy.coins + 180, gems: legacy.gems + 5 })
  assert.deepEqual(
    Object.values(stops!).map((s) => s.best),
    [3, 3, 3],
  )
  await tap('start')
  assert.equal(await page.locator('.lit').count(), previous ? 1 : 0)
  assert.deepEqual((await read()).active, legacy.active ?? { key: 9, extra: 0, path: [] })
  await screen('port-campaign-resumed')
  await tap('home')
  await tap('settings')
  await tap('reset')
  await tap('confirmReset')
  await page.reload()
  await tap('harbor')
  for (const key of buttons) assert.ok(await action(key).isDisabled())
  console.log(
    '✓ Three stamps, 9 stars, 180 coins and 5 gems. No inventory cost. Campaign restored and reset relocked harbor.',
  )
}
