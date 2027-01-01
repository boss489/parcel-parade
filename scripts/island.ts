import assert from 'node:assert/strict'
import { levels } from '../src/levels.ts'
import { solve, start } from '../src/puzzle.ts'
import { checkpoint, island } from '../src/trips.ts'
import type { Actions } from './harbor.ts'

export async function playIsland({ page, url, tap, read, screen, resize, complete }: Actions) {
  const action = (key: string) => page.locator(`[data-act="${key}"]`).last()
  const buttons = island.stops.map((s) => 'stop:' + s.key)
  const pins = island.stops.map((s) => 'pin:' + s.key)
  async function tapPin(i: number) {
    const pin = action(pins[i])
    const box = await pin.boundingBox()
    assert.ok(box && box.width >= 44 && box.height >= 44 && box.y >= 0 && box.y + box.height <= page.viewportSize()!.height)
    await tap(pins[i])
  }
  const lane = (index: number) => tap('lane:' + index)
  async function play(path: number[]) {
    for (const i of path) await lane(i)
  }
  const digits = (path: string) => Array.from(path, (n) => Number(n) - 1)
  await page.goto(url)
  assert.ok(await page.evaluate(() => navigator.maxTouchPoints > 0))
  await resize('small')
  await screen('island-title-320', ['island', 'harbor', 'daily', 'start'])
  await tap('island')
  for (const key of [...buttons, ...pins]) assert.ok(await action(key).isDisabled())
  await screen('island-locked-320', ['levels'])
  await tap('levels')
  await tap('level:1')
  for (const level of levels.slice(0, 3)) {
    await complete(level)
    if (level.id !== 3) await tap('next')
  }
  await screen('island-unlock-320', ['next', 'island', 'retry', 'home'])
  const legacy = await read()
  assert.deepEqual(legacy.stars.slice(0, 3), [3, 3, 3])
  await tap('island')
  await screen('island-map-320', [buttons[0], ...pins])
  await resize('phone')
  await screen('island-map-390', buttons)
  await resize('small')
  await tapPin(0)
  for (const [i, stop] of island.stops.entries()) {
    const { level } = stop
    const { path } = solve(level, start(level))!
    const before = await read()
    const controls = [...level.lanes.keys()].map((n) => 'lane:' + n)
    controls.push('undo', 'hint', 'help', 'sound', 'island', 'restart')
    await resize((['small', 'phone', 'large', 'phone', 'small'] as const)[i])
    await screen(stop.key, controls)
    if (i === 3) {
      const insets = await page.addStyleTag({ content: ':root{--top:47px;--bottom:34px}' })
      await screen('island-safe-area', controls)
      assert.ok((await action('hint').boundingBox())!.y + (await action('hint').boundingBox())!.height <= 810)
      await insets.evaluate((el) => el.parentNode?.removeChild(el))
    }
    assert.equal(await action('slot').count(), 0)
    if (i === 0) {
      await tap('help')
      assert.match(await page.locator('.modal').innerText(), /노란 번호표/)
      await screen('island-help-320', ['close'])
      await tap('close')
      await lane(0)
      assert.match(await page.locator('#toast').innerText(), /번호표/)
      assert.deepEqual(await read(), before)
    }
    if (i === 2 || i === 3) {
      await lane(i === 2 ? 1 : 3)
      assert.match(await page.locator('#toast').innerText(), i === 2 ? /유리잔/ : /열려요/)
      assert.deepEqual(await read(), before)
    }

    const dead = digits(['3333', '123', '3344', '222', '222412'][i])
    await play(dead)
    await page.locator('.modal').waitFor()
    const failed = await read()
    assert.deepEqual(checkpoint(failed, stop)?.run.path, dead)
    await page.reload()
    await tap('island')
    assert.match(await action(buttons[i]).innerText(), /막힌 판/)
    await tap(buttons[i])
    assert.deepEqual(await read(), failed)
    if (i > 0) assert.match(await page.locator('.modal').innerText(), /트럭이 떠났어요/)
    await screen(stop.key + '-blocked', ['undo', 'retry', 'island'])
    await tap('undo')
    assert.equal(await page.locator('.modal').count(), 0)
    await lane(dead.at(-1)!)
    await tap('retry')
    assert.deepEqual(await read(), before)
    await lane(path[0])
    await tap('restart')
    await tap('retry')
    assert.deepEqual(await read(), before)

    // Leave a non-perfect first stamp to improve after the last island.
    const first = i === 0 ? digits('222233111133') : path
    const mid = Math.floor(first.length / 2)
    await play(first.slice(0, mid))
    await tap('hint')
    const saved = await read()
    const run = checkpoint(saved, stop)!.run
    assert.deepEqual(run.path, first.slice(0, mid))
    assert.ok(run.tip !== undefined)
    await page.reload()
    await tap('island')
    assert.match(await action(buttons[i]).innerText(), /이어하기/)
    await tapPin(i)
    assert.deepEqual(await read(), saved)
    assert.ok(await action('lane:' + run.tip).evaluate((el) => el.classList.contains('lit')))
    if (i === 0) {
      assert.equal(await page.locator('.truck-no').innerText(), '3번 트럭')
      await screen('island-heart-return', controls)
    }
    if (i === 4) {
      await resize('landscape')
      assert.ok(await page.locator('#rotate').isVisible())
      await resize('small')
      await screen('island-final-resumed', controls)
    }
    await play(first.slice(mid))
    await page.locator('.stamp-prize').waitFor()
    await page.waitForTimeout(520)
    await screen(stop.key + '-win', ['retry', 'island'])
    const paid = await read()
    assert.deepEqual(paid.stops?.[stop.key], { best: i ? 3 : 1 })
    assert.equal(paid.coins - before.coins, stop.reward.coins)
    assert.equal(paid.gems - before.gems, stop.reward.gems ?? 0)
    assert.deepEqual(paid.tools, legacy.tools)
    assert.deepEqual(paid.receipts, [])
    await tap('retry')
    await play(first)
    assert.match(await page.locator('.bounty').innerText(), /이미/)
    assert.deepEqual(await read(), paid)
    if (i < 4) {
      await tap(buttons[i + 1])
      assert.equal(await page.locator('.game h2').innerText(), island.stops[i + 1].title)
    }
    await tap('island')
    await resize('phone')
    await screen('island-map-' + (i + 1), buttons)
    assert.equal(await page.locator('.port-stop .earned').count(), i + 1)
    for (const [j, key] of buttons.entries()) {
      assert.equal(await action(key).isDisabled(), j > i + 1)
      assert.equal(await action(pins[j]).isDisabled(), j > i + 1)
    }
    if (i < 4) await tap(buttons[i + 1])
    console.log(`✓ ${stop.key} ${first.map((n) => n + 1).join('')}, loss, undo, retry, restored hint, one payout`)
  }
  assert.match(await page.locator('.summary').innerText(), /13\s+\/ 15/)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await tap(buttons[0])
  const shell = island.stops[0].level
  await play(solve(shell, start(shell))!.path)
  assert.equal(await page.locator('.fly').count(), 0)
  assert.match(await page.locator('.bounty').innerText(), /이미/)
  await page.reload()
  await tap('island')
  await screen('island-rainbow', buttons)
  assert.match(await page.locator('.summary').innerText(), /15\s+\/ 15/)
  assert.match(await page.locator('.postcard').innerText(), /무지개가 떴어요/)
  const { stops, ...after } = await read()
  assert.deepEqual(Object.values(stops!), Array(5).fill({ best: 3 }))
  assert.deepEqual(after, { ...legacy, coins: legacy.coins + 250, gems: legacy.gems + 5 })
  await tap('home')
  await tap('harbor')
  assert.ok(await action('stop:harbor-rescue').isDisabled())
  await tap('home')
  await tap('start')
  assert.deepEqual((await read()).active, { key: 4, path: [], extra: 0 })
  await tap('home')
  await tap('settings')
  await tap('reset')
  await tap('confirmReset')
  await page.reload()
  await tap('island')
  for (const key of [...buttons, ...pins]) assert.ok(await action(key).isDisabled())
  assert.equal(await page.locator('.port-stop .earned').count(), 0)
  console.log('✓ Five stamps, upgraded 13 → 15 stars, 250 coins and 5 gems, unchanged tools, stage 4 resumed')
}
