import assert from 'node:assert/strict'
import { test } from 'node:test'
import { daily, levels } from '../src/levels.ts'
import { blocked, front, move, replay, solve, start, won, type Level } from '../src/puzzle.ts'
import { audit } from '../scripts/audit.ts'

function clear(level: Level) {
  const parcels = level.lanes.flat()
  assert.equal(level.locks.length, level.lanes.length)
  assert.ok(level.lanes.length >= 3 && level.lanes.length <= 4)
  assert.ok(level.lanes.every((lane) => lane.length > 0 && lane.length <= 5))
  assert.ok(level.locks.every((k) => k >= 0 && k < level.order.length))
  assert.ok(level.capacity >= 1 && level.capacity <= 3)
  assert.ok(level.order.every((kind) => Number.isInteger(kind) && kind >= 0 && kind <= 4))
  assert.deepEqual(parcels.map((p) => p.kind).sort(), level.order.flatMap((k) => [k, k, k]).sort())
  const answer = solve(level, start(level))
  assert.ok(answer)
  assert.equal(answer.parks, level.par)
  assert.equal(answer.path.length, parcels.length)
  const end = replay(level, answer.path)
  assert.ok(end && won(level, end))
  assert.equal(end.extra, 0)
  assert.equal(end.parks, level.par)
  assert.equal(end.loaded, 0)
  assert.deepEqual(end.parked, [])
  assert.deepEqual(
    end.cursor,
    level.lanes.map((lane) => lane.length),
  )
  assert.equal(move(level, end, 0), null)
  return answer
}

test('48 campaign boards clear at par without boosters, including every restored prefix', () => {
  assert.equal(levels.length, 48)
  let moves = 0
  let parks = 0
  for (const [index, level] of levels.entries()) {
    assert.equal(level.id, index + 1)
    const answer = clear(level)
    moves += answer.path.length
    parks += answer.parks
    let state = start(level)
    for (const [step, lane] of answer.path.entries()) {
      assert.deepEqual(replay(level, answer.path.slice(0, step)), state)
      const hint = solve(level, state)
      assert.ok(hint)
      assert.equal(hint.parks + state.parks, level.par)
      assert.equal(hint.path[0], lane)
      state = move(level, state, lane)!
    }
  }
  assert.equal(moves, 711)
  assert.equal(parks, 178)
})

test('365 dated boards are reproducible, varied and clearable at par', () => {
  const boards = new Set<string>()
  for (let i = 0; i < 365; i++) {
    const date = new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10)
    const level = daily(date)
    assert.equal(level.id, 0)
    assert.deepEqual(level, daily(date))
    clear(level)
    boards.add(JSON.stringify(level))
  }
  assert.ok(boards.size >= 360)
})

test('a doomed choice is detectable before the last possible tap and can be undone or rescued', () => {
  const level = levels[1]
  const before = replay(level, [0])!
  const bad = move(level, before, 0)!
  assert.deepEqual(before.parked, [])
  assert.deepEqual(bad.parked, [2])
  assert.equal(blocked(level, bad, 1), 'full')
  assert.equal(move(level, bad, 1), null)
  assert.equal(blocked(level, bad, 2), null)
  assert.equal(solve(level, bad), null)
  assert.ok(solve(level, before))
  assert.ok(solve(level, { ...bad, extra: 1 }))
  assert.equal(replay(level, [0, 0, 1]), null)
  assert.ok(replay(level, [0, 0, 1], 1))
  assert.equal(replay(level, [], 2), null)
  for (const lane of [-1, 3, 1.5, NaN]) assert.equal(move(level, before, lane), null)
})

test('a gate opens with the correct truck and a fragile head must ship directly', () => {
  const gate = levels[8]
  assert.equal(blocked(gate, start(gate), 2), 'locked')
  assert.equal(move(gate, start(gate), 2), null)
  assert.equal(blocked(gate, replay(gate, [3, 3, 0, 1, 1])!, 2), null)
  const fragile = levels[16]
  assert.equal(blocked(fragile, start(fragile), 3), 'fragile')
  assert.equal(move(fragile, { ...start(fragile), extra: 1 }, 3), null)
  const ready = replay(fragile, [0, 1, 0, 0, 1, 2, 2])!
  assert.equal(front(fragile, ready, 3)?.kind, fragile.order[ready.truck])
  assert.equal(move(fragile, ready, 3)?.parks, ready.parks)
})

test('three parked parcels can fill and dispatch the next truck in one tap', () => {
  const lanes = [0, 1, 2].map((kind) => [0, 1, 2].map(() => ({ kind, fragile: false })))
  const level = { ...levels[0], lanes, capacity: 3 }
  const state = replay(level, [1, 1, 1, 0, 0, 0])!
  assert.equal(state.truck, 2)
  assert.equal(state.loaded, 0)
  assert.deepEqual(state.parked, [])
})

test('solver agrees with full-state search, and always taking a matching head can lose', () => {
  for (const level of levels) {
    const result = audit(level)
    assert.equal(result.cost, level.par)
    assert.equal(result.greedy, level.id !== 40 && level.id < 43)
    if (level.id >= 43) {
      assert.ok(result.traps > 0)
      assert.equal(result.greedy, false)
    }
  }
})
