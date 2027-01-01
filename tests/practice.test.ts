import assert from 'node:assert/strict'
import test from 'node:test'
import { daily, levels } from '../src/levels.ts'
import { practice } from '../src/practice.ts'
import { fresh } from '../src/progress.ts'
import { move, replay, solve, start, won, type Level } from '../src/puzzle.ts'
import type { Board } from '../src/run.ts'
import { frost, island, trips } from '../src/trips.ts'
import { beginWeekly, monday } from '../src/weekly.ts'

function board(level: Level, digits = '', extra = 0): Board {
  const path = Array.from(digits, (n) => Number(n) - 1)
  return { level, state: replay(level, path, extra)!, run: { key: level.id, path, extra } }
}

test('all 60 boards preview every optimal tap without choosing a lane or changing the live position', () => {
  const fixed = [...levels, ...trips.flatMap((trip) => trip.stops.map((stop) => stop.level))]
  assert.equal(fixed.length, 60)
  let taps = 0
  for (const l of fixed) {
    const live = board(l)
    assert.equal(practice(live)?.lane, undefined)
    for (const lane of solve(l, start(l))!.path) {
      const saved = structuredClone(live)
      const preview = practice(live, lane)!
      assert.equal(preview.tone, 'open')
      assert.deepEqual(preview.after, move(l, saved.state, lane))
      assert.deepEqual(live, saved)
      live.state = preview.after!
      live.run.path.push(lane)
      taps++
    }
    assert.ok(won(l, live.state))
    assert.equal(practice(live), undefined)
    assert.equal(live.state.parks, l.par)
  }
  assert.equal(taps, 882)
})

test('a failed direct load reviews the original choice, with capacity and star costs kept separate', () => {
  const failed = board(levels[47], '1114')
  const saved = structuredClone(failed)
  const trap = practice(failed)!
  assert.equal(trap.failed, 3)
  assert.equal(trap.tone, 'danger')
  assert.deepEqual(trap.after, failed.state)
  assert.deepEqual(trap.before, board(levels[47], '111').state)
  assert.equal(practice(failed, 0)?.tone, 'open')
  assert.deepEqual(failed, saved)
  assert.equal(practice(board(levels[47], '111', 1), 3)?.tone, 'open')
  assert.equal(practice(board(levels[3]), 2)?.tone, 'caution')
  assert.match(practice(board(island.stops[1].level, '23'), 0)!.reason, /번호표/)
})

test('blocked lanes preserve the selected hint and timers, thaw and last-turn pickup disagree', () => {
  const twins = board(frost.stops[1].level, '2311')
  twins.run.tip = 0
  const hinted = structuredClone(twins)
  assert.deepEqual(practice(twins)?.after?.chill, [])
  for (const lane of [1, 3]) {
    const blocked = practice(twins, lane)!
    assert.equal(blocked.tone, 'blocked')
    assert.equal(blocked.after, undefined)
  }
  assert.deepEqual(twins, hinted)
  const thaw = board(frost.stops[0].level, '2112')
  assert.deepEqual(practice(thaw)?.after?.chill, [0, null])
  assert.deepEqual(practice(thaw, 2)?.after?.chill, [])
  assert.match(practice(board(levels[16]), 3)!.reason, /유리잔/)
})

test('daily hints can be explained but weekly runs never expose practice or alter assistance', () => {
  const live = board(daily('2027-01-02'))
  live.run.key = '2027-01-02'
  live.run.tip = solve(live.level, live.state)!.path[0]
  assert.equal(practice(live)?.lane, live.run.tip)
  const p = fresh()
  const weekly = beginWeekly(p, monday())!
  const saved = structuredClone(p)
  assert.equal(practice(weekly, 0), undefined)
  assert.deepEqual(p, saved)
})
