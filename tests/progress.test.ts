import test from 'node:test'
import assert from 'node:assert/strict'
import {
  adReward,
  applyReceipt,
  buy,
  claim,
  consume,
  finish,
  fresh,
  hubCost,
  isProgress,
  items,
  missions,
  MockAd,
  MockBilling,
  packs,
  unlocked,
  upgrade,
  type Progress,
  type Reward,
} from '../src/progress.ts'
import { beginWeekly, finishLeg, monday, weeklyBoard } from '../src/weekly.ts'
import { solve, start } from '../src/puzzle.ts'
import { load, reset, save, saveIssue } from '../src/save.ts'

class MemoryStorage implements Storage {
  map = new Map<string, string>()
  blocked = false
  remainingWrites = Infinity
  get length() {
    return this.map.size
  }
  clear() {
    this.map.clear()
  }
  key(i: number) {
    return [...this.map.keys()][i] ?? null
  }
  removeItem(key: string) {
    this.map.delete(key)
  }
  getItem(key: string) {
    if (this.blocked) throw Error('storage blocked')
    return this.map.get(key) ?? null
  }
  setItem(key: string, value: string) {
    if (this.remainingWrites-- <= 0) throw Error('quota')
    this.map.set(key, value)
  }
}

function balance(p: Progress) {
  return { coins: p.coins, gems: p.gems, ...p.tools }
}

function expected(p: Progress, reward: Reward) {
  const result = balance(p)
  for (const key of Object.keys(result) as (keyof Reward)[]) result[key] += reward[key] ?? 0
  return result
}

function completed() {
  const p = fresh()
  for (let n = 1; n <= 48; n++) finish(p, n, 3)
  return p
}

test('48 stages fund every hub level and all skins without ads, purchases or replays', () => {
  const p = fresh()
  assert.equal(upgrade(p), false)
  for (let n = 1; n <= 48; n++) {
    assert.equal(unlocked(p), n)
    finish(p, n, 1)
  }
  assert.equal(unlocked(p), 48)
  assert.deepEqual(p.tools, { hint: 20, undo: 22, slot: 18 })
  for (const cost of [120, 330, 720]) {
    assert.equal(hubCost(p), cost)
    assert.equal(upgrade(p), true)
  }
  assert.equal(hubCost(p), 0)
  assert.equal(upgrade(p), false)
  for (const item of items.filter((item) => item.theme)) assert.ok(buy(p, item.id))
  assert.deepEqual(balance(p), { coins: 70, gems: 41, hint: 20, undo: 22, slot: 18 })
  assert.ok(isProgress(p))
})

test('locked stages, invalid dates and invalid star counts do not grant rewards', () => {
  const p = fresh()
  for (const key of [-1, 0, 1.5, 2, 49, '2026-02-29', '20261201', '__proto__']) finish(p, key, 3)
  for (const stars of [0, 4, NaN, 2.5]) finish(p, 1, stars)
  assert.deepEqual(p, fresh())
})

test('replaying a stage retains the best stars and grants only replay coins', () => {
  const p = fresh()
  p.active = { level: 1 }
  assert.deepEqual(finish(p, 1, 2), { coins: 35, gems: 2, undo: 1 })
  assert.equal(p.active, null)
  assert.deepEqual(finish(p, 1, 1), { coins: 8 })
  assert.equal(p.stars[0], 2)
  assert.deepEqual(finish(p, 1, 3), { coins: 8 })
  assert.equal(p.stars[0], 3)
})

test('daily awards once per date even after reload, preserves the best score', () => {
  const db = new MemoryStorage()
  const p = fresh()
  const reward = { coins: 60, gems: 6, hint: 1, undo: 1, slot: 1 }
  assert.deepEqual(finish(p, '2028-02-29', 1), reward)
  assert.ok(save(p, db))
  const q = load(db).progress
  assert.deepEqual(finish(q, '2028-02-29', 3), {})
  assert.deepEqual(balance(q), balance(p))
  assert.equal(q.daily['2028-02-29'], 3)
  assert.deepEqual(finish(q, '2028-03-01', 2), reward)
  assert.equal(unlocked(q), 1)
})

test('no overdrafts for tools, coins or gems', () => {
  const p = fresh()
  for (const tool of ['undo', 'hint', 'slot'] as const) {
    for (let i = p.tools[tool]; i > 0; i--) assert.ok(consume(p, tool))
    assert.equal(consume(p, tool), false)
    assert.equal(p.tools[tool], 0)
  }
  p.coins = p.gems = 0
  const before = structuredClone(p)
  for (const id of ['truck1', 'truck2', 'hint', 'no-such-item']) assert.equal(buy(p, id), false)
  assert.deepEqual(p, before)
})

for (const item of items) {
  test('catalog / ' + item.id + ' charges and grants the exact listed contents', () => {
    const p = completed()
    const after = expected(p, item.reward ?? {})
    after[item.currency] -= item.price
    assert.ok(buy(p, item.id))
    if (item.theme) {
      assert.ok(buy(p, item.id))
      assert.equal(p.skin[item.theme], item.variant)
      assert.ok(p.owned[item.theme].includes(item.variant!))
      assert.ok(buy(p, item.theme + '0'))
      assert.equal(p.skin[item.theme], 0)
    }
    assert.deepEqual(balance(p), after)
  })
}

for (const mission of missions(fresh())) {
  test('mission / ' + mission.id + ' can be collected exactly once after meeting the goal', () => {
    assert.equal(claim(fresh(), mission.id), false)
    const p = completed()
    finish(p, '2026-12-30', 2)
    for (let i = 0; i < 3; i++) upgrade(p)
    const after = expected(p, mission.reward)
    assert.ok(claim(p, mission.id))
    assert.equal(claim(p, mission.id), false)
    assert.deepEqual(balance(p), after)
    assert.ok(missions(p).find((g) => g.id === mission.id)?.claimed)
  })
}

for (const offer of [...packs, { id: 'ad', reward: adReward }]) {
  for (const outcome of ['success', 'cancel', 'fail', 'duplicate'] as const) {
    test('mock / ' + offer.id + ' / ' + outcome, async () => {
      const p = fresh()
      const result = outcome === 'duplicate' ? 'success' : outcome
      const receipt =
        offer.id === 'ad'
          ? await new MockAd(result).watch('tx')
          : await new MockBilling(result).purchase(offer.id, 'tx')
      const after = expected(p, result === 'success' ? offer.reward : {})
      assert.equal(applyReceipt(p, receipt), result)
      if (result !== 'success') assert.deepEqual(p, fresh())
      if (outcome === 'duplicate') {
        const db = new MemoryStorage()
        assert.ok(save(p, db))
        const q = load(db).progress
        assert.equal(applyReceipt(q, receipt), 'duplicate')
        assert.deepEqual(q, p)
      }
      assert.deepEqual(balance(p), after)
    })
  }
}

test('invalid mock SKU or transaction is rejected', async () => {
  const p = fresh()
  assert.equal(applyReceipt(p, await new MockBilling('success').purchase('unknown', 'x')), 'fail')
  assert.equal(applyReceipt(p, await new MockAd('success').watch(' ')), 'fail')
  assert.deepEqual(p, fresh())
})

const primary = 'parcel-parade:save'
const backup = 'parcel-parade:backup'
test('save / profile, active run, settings, purchases, goals and tools round-trip', () => {
  const db = new MemoryStorage()
  assert.equal(load(db).status, 'new')
  const p = completed()
  p.settings = { motion: false, haptics: false }
  p.active = { level: 48, taps: [0, 1, 2, 1] }
  claim(p, 'first')
  buy(p, 'truck1')
  buy(p, 'workshop2')
  upgrade(p)
  consume(p, 'slot')
  assert.ok(save(p, db))
  assert.deepEqual(load(db), { progress: p, status: 'ok' })
})

test('save / optional symbol contrast preserves legacy v1 data and accepts booleans only', () => {
  const db = new MemoryStorage()
  const original = fresh()
  assert.ok(save(original, db))
  const { progress } = load(db)
  assert.equal(progress.settings.contrast, undefined)
  for (const contrast of [true, false]) {
    progress.settings.contrast = contrast
    assert.ok(save(progress, db))
    assert.deepEqual(load(db).progress, { ...original, settings: { ...original.settings, contrast } })
  }
  assert.equal(isProgress({ ...progress, settings: { ...progress.settings, contrast: 'off' } }), false)
})

for (const key of [primary, backup]) {
  test('save / recover latest copy after damage to ' + key, () => {
    const db = new MemoryStorage()
    const p = completed()
    save(p, db)
    buy(p, 'box2')
    save(p, db)
    db.setItem(key, key === primary ? '{' : db.getItem(key)!.replace('"coins":1760', '"coins":1'))
    const loaded = load(db)
    assert.deepEqual(loaded, { progress: p, status: 'recovered' })
    assert.ok(save(loaded.progress, db))
    assert.equal(load(db).status, 'ok')
  })
}

test('save / never overwrite unreadable data, reset only our own keys', () => {
  const db = new MemoryStorage()
  db.setItem('another-app', 'preserve')
  db.setItem(primary, 'broken')
  db.setItem(backup, '{}')
  const { progress, status } = load(db)
  assert.equal(status, 'damaged')
  assert.equal(save(progress, db), false)
  assert.equal(saveIssue(progress), 'damaged')
  assert.equal(db.getItem(primary), 'broken')
  assert.equal(db.getItem(backup), '{}')
  assert.ok(reset(db))
  assert.equal(db.length, 1)
  assert.equal(db.getItem('another-app'), 'preserve')
  assert.deepEqual(load(db), { progress: fresh(), status: 'new' })
})

test('save / ignore a stale tab after another tab saves or resets', () => {
  const db = new MemoryStorage()
  const a = load(db).progress
  const b = load(db).progress
  finish(a, 1, 3)
  assert.ok(save(a, db))
  assert.equal(save(b, db), false)
  assert.equal(saveIssue(b), 'conflict')
  assert.deepEqual(load(db).progress, a)
  reset(db)
  assert.equal(save(a, db), false)
  assert.equal(saveIssue(a), 'conflict')
  assert.equal(load(db).status, 'new')
})

test('save / blocked storage and quota failure keep the last usable state', () => {
  const db = new MemoryStorage()
  const p = fresh()
  assert.ok(save(p, db))
  db.blocked = true
  assert.equal(load(db).status, 'unavailable')
  assert.equal(reset(db), false)
  assert.equal(save(p, db), false)
  assert.equal(saveIssue(p), 'unavailable')
  db.blocked = false
  db.remainingWrites = 0
  finish(p, 1, 3)
  assert.equal(save(p, db), false)
  assert.deepEqual(load(db).progress, fresh())
  db.remainingWrites = 1
  assert.equal(save(p, db), false)
  assert.deepEqual(load(db), { progress: p, status: 'recovered' })
  db.remainingWrites = 2
  assert.ok(save(p, db))
  assert.equal(saveIssue(p), null)
  assert.deepEqual(load(db), { progress: p, status: 'ok' })
})

test('save / invalid profile and newer schema cannot replace a good copy', () => {
  const db = new MemoryStorage()
  const p = fresh()
  assert.ok(save(p, db))
  p.tools.hint = -1
  assert.equal(save(p, db), false)
  assert.deepEqual(load(db).progress, fresh())
  db.setItem(primary, '{"progress":{"version":2}}')
  const legacy = load(db)
  assert.equal(legacy.status, 'damaged')
  assert.equal(save(legacy.progress, db), false)
  assert.equal(db.getItem(primary), '{"progress":{"version":2}}')
})

test('3,000 seeded economy mutations including partial writes and readback', async () => {
  const tools = ['undo', 'hint', 'slot'] as const
  const keys = ['parcel-parade:save', 'parcel-parade:backup']
  let seed = 47649463
  const rand = (n: number) => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) % n
  const db = new MemoryStorage()
  const old = (p: Progress) => structuredClone(p)
  let p = load(db).progress,
    recoveries = 0
  for (let i = 0; i < 3000; i++) {
    const prev = old(p)
    switch (rand(11)) {
      case 0:
        finish(p, unlocked(p), 1 + rand(3))
        break
      case 1:
        finish(p, rand(48) + 1, 1 + rand(3))
        break
      case 2:
        finish(p, '2026-11-' + String(1 + rand(30)).padStart(2, '0'), 1 + rand(3))
        break
      case 3:
        buy(p, items[rand(items.length)].id)
        break
      case 4:
        consume(p, tools[rand(3)])
        break
      case 5:
        upgrade(p)
        break
      case 6:
        claim(p, missions(p)[rand(8)].id)
        break
      case 7:
        applyReceipt(p, await new MockAd('success').watch('ad' + rand(120)))
        break
      case 8:
        applyReceipt(p, await new MockBilling('success').purchase(packs[rand(3)].id, 'tx' + rand(120)))
        break
      case 9:
        p.active = {
          level: rand(48) + 1,
          moves: Array(20)
            .fill(1)
            .map(() => rand(4)),
        }
        break
      case 10:
        p.settings.motion = !p.settings.motion
        break
    }
    assert.ok(isProgress(p))
    const q = rand(15)
    db.remainingWrites = q <= 1 ? q : 2
    assert.equal(save(p, db), q > 1)
    db.remainingWrites = Infinity
    if (q > 1 && rand(4) === 0) db.setItem(keys[rand(2)], '{')
    const data = load(db)
    if (data.status === 'recovered') recoveries++
    assert.deepEqual(q === 0 ? prev : p, data.progress)
    p = data.progress
  }
  assert.equal(recoveries, 659)
})

test('weekly payout and best survive a torn double write and a stale competing finish', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2027, 0, 1) })
  const week = monday()
  const db = new MemoryStorage()
  const p = fresh()
  for (let i = 0; i < 3; i++) {
    const board = beginWeekly(p, week)!
    const path = solve(board.level, start(board.level), {})!.path
    board.run.path = i === 2 ? path.slice(0, -1) : path
    if (i < 2) assert.ok(finishLeg(p, board))
  }
  assert.ok(save(p, db))
  const other = load(db).progress
  for (const tab of [p, other]) {
    const board = weeklyBoard(tab, week)!
    board.run.path.push(solve(board.level, board.state)!.path[0])
    assert.ok(finishLeg(tab, board)?.first)
  }
  db.remainingWrites = 1
  assert.equal(save(p, db), false)
  db.remainingWrites = Infinity
  assert.equal(save(other, db), false)
  assert.equal(saveIssue(other), 'conflict')
  const recovered = load(db)
  assert.equal(recovered.status, 'recovered')
  assert.equal(recovered.progress.coins, 125)
  assert.deepEqual(recovered.progress.weekly![week], { best: [1000, 1000, 1000], solo: true })
  assert.ok(save(recovered.progress, db))
  assert.equal(load(db).status, 'ok')
  assert.deepEqual(load(db).progress, p)
})
