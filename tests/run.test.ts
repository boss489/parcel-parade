import assert from 'node:assert/strict'
import test from 'node:test'
import { daily, levels, dailyTemplates } from '../src/levels.ts'
import { replay, solve, start, won } from '../src/puzzle.ts'
import { finish, fresh, unlocked } from '../src/progress.ts'
import { rating, resolve, today } from '../src/run.ts'

test('32 independent daily layouts are solvable at their stated minimum', () => {
  assert.equal(dailyTemplates.length, 32)
  assert.equal(new Set(dailyTemplates.map((l) => JSON.stringify(l.lanes))).size, 32)
  for (const l of dailyTemplates) {
    const answer = solve(l, start(l))
    assert.ok(answer)
    assert.equal(answer.parks, l.par)
    assert.ok(won(l, replay(l, answer.path)!))
  }
})

test('all 48 clears work without items, payments or ads, including restoration before the last tap', () => {
  const p = fresh()
  p.coins = p.gems = 0
  p.tools = { hint: 0, undo: 0, slot: 0 }
  for (const level of levels) {
    assert.equal(unlocked(p), level.id)
    const { path } = solve(level, start(level))!
    p.active = { key: level.id, path: path.slice(0, -1), extra: 0 }
    const resumed = resolve(JSON.parse(JSON.stringify(p.active)), unlocked(p))
    assert.ok(resumed)
    const state = replay(level, [...resumed.run.path, path.at(-1)!])!
    assert.ok(won(level, state))
    finish(p, level.id, rating(level, state))
    assert.equal(p.active, null)
  }
  assert.deepEqual(p.stars, Array(48).fill(3))
  assert.deepEqual(p.receipts, [])
  assert.deepEqual(p.tools, { hint: 16, undo: 16, slot: 16 })
})

test('stars track total parking, not occupied slots or number of taps', () => {
  const l = levels[0]
  for (const [sequence, score] of [
    ['123123123', 3],
    ['112323123', 2],
    ['111232323', 2],
    ['111232233', 1],
  ] as const) {
    const state = replay(
      l,
      Array.from(sequence, (d) => +d - 1),
    )!
    assert.ok(won(l, state))
    assert.equal(state.parked.length, 0)
    assert.equal(rating(l, state), score)
    assert.equal(rating(l, { ...state, extra: 1 }), Math.min(2, score))
  }
})

test('run validation rejects locked stages, bad date, impossible input and settled games', () => {
  const run = { key: 1, extra: 0, path: [0] }
  assert.ok(resolve(run, 1))
  for (const key of [0, 2, 49, '2026-02-29', '2026-2-01', null, true])
    assert.equal(resolve({ ...run, key }, 1), null)
  for (const path of [
    null,
    {},
    ['0'],
    [-1],
    [0.1],
    [3],
    Array(19).fill(0),
    [0, 0, 0, 0],
    solve(levels[0], start(levels[0]))!.path,
  ]) {
    assert.equal(resolve({ ...run, path }, 1), null)
  }
  assert.equal(resolve({ ...run, extra: 2 }, 1), null)
  assert.equal(resolve({ ...run, tip: 7 }, 1)?.run.tip, undefined)
})

test('daily keeps the original device-local date, move history and purchased hint', () => {
  const key = today(new Date(2028, 1, 29, 23, 59))
  assert.equal(key, '2028-02-29')
  const l = daily(key)
  const solution = solve(l, start(l))!
  const run = { key, extra: 0, path: solution.path.slice(0, 2), tip: solution.path[2] }
  const restored = resolve(structuredClone(run), 1)!
  assert.deepEqual(restored.run, run)
  assert.deepEqual(restored.level, l)
  assert.deepEqual(restored.state, replay(l, run.path))
})

test('bonus slot rescues level 2, persists through reload and caps the score at two', () => {
  const run = { key: 2, path: [0, 0], extra: 0 }
  const blocked = resolve(run, 2)!
  assert.equal(solve(blocked.level, blocked.state), null)
  const rescued = resolve({ ...run, extra: 1 }, 2)!
  const remaining = solve(rescued.level, rescued.state)!
  const final = replay(rescued.level, [...run.path, ...remaining.path], 1)!
  assert.ok(won(rescued.level, final))
  assert.equal(rating(rescued.level, final), 2)
})
