import assert from 'node:assert/strict'
import test from 'node:test'
import { levels } from '../src/levels.ts'
import { fresh, isProgress, type Progress } from '../src/progress.ts'
import { laneChanges, move, replay, solve, start, won, type State } from '../src/puzzle.ts'
import { beginStop, island } from '../src/trips.ts'
import { beginWeekly, finishLeg, monday, score, series, total, weeklyBoard } from '../src/weekly.ts'

const week = '2026-12-28'
const weeksAfter = (n: number) => new Date(Date.UTC(2026, 11, 28 + 7 * n)).toISOString().slice(0, 10)
const digits = (s: string) => Array.from(s, (ch) => Number(ch) - 1)
const perfect = ['122333331222', '111223333444', '224411113322233441'].map(digits)
const casual = ['132233332212', '121123343344', '442211113322243314'].map(digits)

test('device-local Mondays span leap day, year boundaries, DST weeks and missed months', () => {
  for (const [year, month, day, expected] of [
    [2026, 12, 27, '2026-12-21'],
    [2026, 12, 28, week],
    [2027, 1, 3, week],
    [2027, 1, 4, '2027-01-04'],
    [2027, 3, 14, '2027-03-08'],
    [2027, 11, 7, '2027-11-01'],
    [2028, 2, 29, '2028-02-28'],
    [2028, 6, 19, '2028-06-19'],
  ] as const) {
    assert.equal(monday(new Date(year, month - 1, day)), expected)
    assert.equal(monday(new Date(year, month - 1, day, 23, 59, 59)), expected)
  }
  for (const key of ['', '2027-02-29', '2027-01-05', '__proto__']) assert.deepEqual(series(key), [])
})

test('792 unique weekly trios, all lane rotations clear at both targets with free hints', () => {
  const trios = new Set<string>()
  const rotations = new Map<string, ReturnType<typeof series>[number]>()
  const before = JSON.stringify(levels)
  for (let i = -396; i < 396; i++) {
    const legs = series(weeksAfter(i))
    const ids = legs.map(({ level }) => level.id)
    assert.equal(new Set(ids).size, 3)
    trios.add(ids.join(','))
    for (const leg of legs) rotations.set(JSON.stringify(leg.level), leg)
  }
  assert.equal(trios.size, 792)
  assert.equal(new Set([...rotations.values()].map((leg) => leg.level.id)).size, 28)
  assert.deepEqual(series(week), series(week))
  for (const leg of rotations.values()) {
    const { level, target } = leg
    let state = start(level)
    const path: number[] = []
    while (!won(level, state)) {
      const answer = solve(level, state, { last: path.at(-1) })
      assert.ok(answer)
      assert.equal(answer.parks + state.parks, level.par)
      const lane = answer.path[0]
      state = move(level, state, lane)!
      path.push(lane)
    }
    assert.equal(laneChanges(path), target)
    assert.equal(score(leg, state.parks, path).points, 1000)
  }
  assert.equal(JSON.stringify(levels), before)
  console.log('Verified', rotations.size, 'distinct rotated boards')
})

test('exhaust all winning paths independently to verify par, lane targets and score range', () => {
  const seen = new Set<number>()
  let routes = 0
  let floor = 1000
  let fewest = Infinity
  for (let i = 0; i < 11; i++) {
    for (const leg of series(weeksAfter(i))) {
      const { level, target } = leg
      if (seen.has(level.id)) continue
      seen.add(level.id)
      const results = new Set<number>()
      let low = Infinity
      let high = 0
      function walk(state: State, changes = 0, last = -1) {
        if (won(level, state)) {
          routes++
          const extra = state.parks - level.par
          assert.ok(extra >= 0)
          if (!extra) {
            low = Math.min(low, changes)
            high = Math.max(high, changes)
          }
          const points = 1000 - 100 * extra - 5 * Math.max(0, changes - target)
          floor = Math.min(floor, points)
          results.add(points)
          return
        }
        for (const lane of level.lanes.keys()) {
          const next = move(level, state, lane)
          if (next) walk(next, changes + Number(last >= 0 && last !== lane), lane)
        }
      }
      walk(start(level))
      assert.equal(low, target)
      assert.ok(high > low, 'Lane choice must matter even at minimum parking')
      assert.ok(results.has(1000))
      fewest = Math.min(fewest, results.size)
    }
  }
  assert.equal(seen.size, 28)
  assert.ok(floor > 0 && fewest >= 6)
  console.log({ routes, floor, fewest })
})

test('only successful manual taps count, with no benefit for trading parking for fewer changes', () => {
  const leg = series(week)[0]
  assert.equal(laneChanges([]), 0)
  assert.equal(laneChanges([1, 1, 2, 2, 0]), 2)
  assert.equal(laneChanges([1, 1, 2], 2), 2)
  const end = replay(leg.level, casual[0])!
  assert.deepEqual(score(leg, end.parks, casual[0]), {
    parks: 3, changes: 6, parkLoss: 100, changeLoss: 10, points: 890,
  })
  assert.equal(score(leg, 3, [1, 1]).points, 900)
  assert.equal(score(leg, 2, perfect[0]).points, 1000)
})

function settle(p: Progress, path: number[], date = week) {
  const board = beginWeekly(p, date)!
  board.run.path.push(...path)
  const result = finishLeg(p, board)
  assert.ok(result)
  assert.equal(finishLeg(p, board), null)
  assert.ok(isProgress(p))
  return result
}

test('old v1 campaign, island, daily history and mock receipts survive week rollover and clock rollback', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2027, 0, 3, 23, 59) })
  const p = fresh()
  p.coins = p.gems = 0
  p.tools = { hint: 0, undo: 0, slot: 0 }
  p.stars.fill(2, 0, 3)
  p.active = { key: 4, path: [0], extra: 1 }
  p.daily['2026-12-25'] = 2
  p.receipts.push('mock-1')
  beginStop(p, island, island.stops[0])!.run.path.push(1)
  const before = structuredClone(p)
  assert.equal(weeklyBoard(p, week), null)
  assert.deepEqual(p, before)
  const next = weeksAfter(1)
  assert.equal(beginWeekly(p, next), null)
  assert.equal(settle(p, casual[0]).first, false)
  assert.equal(settle(p, casual[1]).first, false)
  assert.equal(p.coins, 0)
  t.mock.timers.tick(120000)
  assert.equal(monday(), next)
  const mondayBoard = beginWeekly(p, next)!
  mondayBoard.run.path.push(0)
  assert.equal(settle(p, casual[2]).first, true)
  assert.equal(p.coins, 45)
  assert.deepEqual(p.weekly![week], { best: [890, 980, 995] })
  assert.equal(weeklyBoard(p, next)?.run, mondayBoard.run)
  for (const leg of series(next)) {
    const { path } = solve(leg.level, start(leg.level), {})!
    const board = beginWeekly(p, next)!
    settle(p, path.slice(board.run.path.length), next)
  }
  assert.equal(p.coins, 90)
  assert.equal(total(p.weekly![next].best), 3000)
  t.mock.timers.setTime(new Date(2027, 0, 1).getTime())
  for (const route of [perfect, perfect, casual]) {
    for (const path of route) assert.equal(settle(p, path).first, false)
    assert.deepEqual(p.weekly![week], { best: [1000, 1000, 1000], solo: true })
  }
  const { weekly, ...rest } = p
  assert.deepEqual(Object.keys(weekly!), [week, next])
  assert.deepEqual(rest, { ...before, coins: 90 })
})

test('a live attempt replays hints and banked legs across reload, restart, and dead ends', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2027, 0, 1) })
  const p = fresh()
  settle(p, perfect[0])
  const b = weeklyBoard(p, week)!
  b.run.path.push(0)
  b.dispatch!.attempt.assisted = true
  b.run.tip = 0
  assert.equal(solve(b.level, replay(b.level, [0])!)!.path[0], 1)
  const copy = structuredClone(p)
  assert.deepEqual(weeklyBoard(copy, week)?.run, b.run)
  const restarted = beginWeekly(copy, week, 'leg')!
  assert.equal(restarted.run.path.length, 0)
  assert.equal(restarted.dispatch?.scores[0].points, 1000)
  assert.equal(restarted.dispatch?.attempt.assisted, true)
  restarted.run.path.push(2, 2)
  assert.equal(solve(restarted.level, weeklyBoard(copy, week)!.state), null)
  restarted.run.path.pop()
  assert.ok(solve(restarted.level, weeklyBoard(copy, week)!.state))
  const reset = beginWeekly(copy, week, 'series')!.dispatch!
  assert.deepEqual(reset.scores, [])
  assert.equal(reset.attempt.assisted, false)
  assert.equal(finishLeg(copy, restarted), null)
})

test('invalid, mismatched, stale or boosted runs cannot advance or pay out', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2027, 0, 1) })
  const p = fresh()
  const first = beginWeekly(p, week)!
  assert.equal(finishLeg(p, first), null)
  const stale = structuredClone(first)
  stale.run.path = perfect[0]
  assert.equal(finishLeg(p, stale), null)
  settle(p, perfect[0])
  settle(p, perfect[1])
  const record = p.weekly![week]
  const original = structuredClone(record.attempt)
  const b = weeklyBoard(p, week)!
  b.run.extra = 1
  b.run.path = perfect[2]
  assert.equal(finishLeg(p, b), null)
  for (const bad of [null, [], {}, { done: [], assisted: false, run: b.run }, { done: [[], []], assisted: false, run: { ...b.run, extra: 0 } }]) {
    record.attempt = bad
    assert.equal(weeklyBoard(p, week), null)
    assert.equal(finishLeg(p, b), null)
    assert.ok(isProgress(p))
  }
  record.attempt = original
  const last = weeklyBoard(p, week)!
  last.run.path = [...perfect[2].slice(0, -1), 9]
  assert.equal(weeklyBoard(p, week), null)
  assert.equal(finishLeg(p, last), null)
  assert.equal(p.coins, 80)
  assert.equal(record.best, undefined)
})

test('weekly records require valid Monday keys and three bounded positive scores', () => {
  const p = fresh()
  assert.ok(isProgress({ ...p, weekly: { [week]: { best: [1000, 1000, 990] } } }))
  assert.equal(isProgress({ ...p, weekly: { [week]: { best: [1000, 1000, 990], solo: true } } }), false)
  for (const weekly of [null, [], { [week]: null }, { '2027-01-01': {} }])
    assert.equal(isProgress({ ...p, weekly }), false)
  for (const best of [null, [], 3000, [0, 0, 0], [1, 10, 1000], [1000, 1000, 1010], [1000, 980]])
    assert.equal(isProgress({ ...p, weekly: { [week]: { best } } }), false)
})

test('free hints retain all points and coins, a tied solo replay unlocks the badge exactly once', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2027, 0, 1) })
  const p = fresh()
  beginWeekly(p, week)!.dispatch!.attempt.assisted = true
  for (const path of perfect) assert.equal(settle(p, path).medal, false)
  assert.deepEqual(p.weekly![week], { best: [1000, 1000, 1000] })
  const copy = structuredClone(p)
  settle(copy, perfect[0])
  settle(copy, perfect[1])
  assert.equal(settle(copy, perfect[2]).medal, true)
  for (const path of perfect) assert.equal(settle(copy, path).medal, false)
  assert.equal(copy.weekly![week].solo, true)
  assert.equal(copy.coins, 125)
})
