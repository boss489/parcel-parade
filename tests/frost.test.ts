import assert from 'node:assert/strict'
import test from 'node:test'
import { audit } from '../scripts/audit.ts'
import { dailyTemplates, levels } from '../src/levels.ts'
import { finish, fresh, isProgress } from '../src/progress.ts'
import { blocked, move, replay, solve, start, won, type State } from '../src/puzzle.ts'
import { available, beginStop, best, checkpoint, finishStop, frost, harbor, island } from '../src/trips.ts'
import { beginWeekly } from '../src/weekly.ts'

const lanes = (digits: string) => Array.from(digits, (n) => Number(n) - 1)
const [first, twins, lake, peak] = frost.stops

test('identical cursors can require different answers, and the second cooling move is inclusive', () => {
  const l = first.level
  const early = replay(l, lanes('12'))!
  const ready = replay(l, lanes('21'))!
  assert.deepEqual({ ...early, chill: [2] }, ready)
  assert.equal(solve(l, early), null)
  assert.equal(solve(l, ready)?.parks, 0)
  const last = move(l, ready, 0)!
  assert.deepEqual(last.chill, [1])
  const lost = move(l, last, 1)!
  assert.deepEqual(lost.chill, [0, null])
  assert.equal(blocked(l, lost, 2), 'thawed')
  assert.equal(replay(l, lanes('21123')), null)
  assert.equal(solve(l, lost), null)
  const safe = move(l, last, 2)!
  assert.equal(safe.truck, 1)
  assert.equal(safe.loaded, 1)
  assert.deepEqual(safe.chill, [])
  assert.deepEqual(ready.chill, [2])
  assert.deepEqual(last.chill, [1])
})

test('two independent deadlines survive a rejected tap and resolve through a double departure', () => {
  const two = replay(twins.level, lanes('2311'))!
  assert.equal(move(twins.level, two, 3), null)
  assert.equal(move(twins.level, two, 1), null)
  assert.deepEqual(two.chill, [1, 2])
  assert.equal(move(twins.level, two, 0)?.loaded, 2)
  const l = peak.level
  const before = replay(l, solve(l, start(l))!.path.slice(0, -1))!
  assert.equal(before.truck, 4)
  assert.deepEqual(before.chill, [null, 1, 2])
  const after = move(l, before, 2)!
  assert.equal(after.truck, 6)
  assert.deepEqual(after.parked, [])
  assert.deepEqual(after.chill, [])
})

// Independent deadlines are absolute tap numbers. Enumerate every path, even
// after the player would see the early "no solution" modal. Never merge paths
// by cursor. Cross-check the solver and its first hint at every distinct state.
test('all warehouse paths respect FIFO pickup, cooling, legal taps and minimum parking', () => {
  const originals = [...levels, ...dailyTemplates, ...[island, harbor].flatMap((trip) => trip.stops.map((s) => s.level))]
  const layouts = new Set(originals.map((l) => JSON.stringify(l.lanes.map((row) => row.map((q) => q.kind)))))
  assert.ok(originals.every((l) => !l.lanes.flat().some((q) => q.cold)))
  const counts = []
  for (const [index, { level: l }] of frost.stops.entries()) {
    const layout = JSON.stringify(l.lanes.map((row) => row.map((q) => q.kind)))
    assert.ok(!layouts.has(layout))
    layouts.add(layout)
    assert.deepEqual(l.lanes.flat().map((q) => q.kind).sort(), l.order.flatMap((k) => [k, k, k]).sort())
    let wins = 0
    let expired = 0
    const checked = new Set<string>()
    function visit(s: State, bays: { kind: number; due?: number }[], turn: number, parkedCold: number): number {
      assert.deepEqual(s.parked, bays.map((b) => b.kind))
      assert.deepEqual(s.chill ?? bays.map(() => null), bays.map((b) => b.due ? b.due - turn : null))
      if (won(l, s)) {
        assert.equal(turn, l.order.length * 3)
        assert.ok(parkedCold >= [1, 2, 3, 3][index])
        assert.equal(bays.length, 0)
        wins++
        return 0
      }
      const thawed = bays.some((b) => b.due === turn)
      if (thawed) expired++
      const costs = l.lanes.map((row, lane) => {
        const q = row[s.cursor[lane]]
        const park = q?.kind !== l.order[s.truck]
        const legal = !thawed && !!q && l.locks[lane] <= s.truck && (!park || bays.length < l.capacity)
        const next = move(l, s, lane)
        assert.equal(!!next, legal)
        if (!next) return Infinity
        const queue = bays.slice()
        if (park) queue.push({ kind: q.kind, due: q.cold ? turn + 3 : undefined })
        let truck = s.truck
        let loaded = s.loaded + Number(!park)
        while (loaded === 3) {
          const target = l.order[++truck]
          loaded = 0
          for (let i = 0; i < queue.length && loaded < 3;) {
            if (queue[i].kind !== target) i++
            else {
              queue.splice(i, 1)
              loaded++
            }
          }
        }
        assert.equal(next.truck, truck)
        assert.equal(next.loaded, loaded)
        assert.equal(next.parks, s.parks + Number(park))
        if (l === peak.level && won(l, next)) assert.equal(next.truck - s.truck, 2)
        return Number(park) + visit(next, queue, turn + 1, parkedCold + Number(park && !!q.cold))
      })
      const cost = Math.min(...costs)
      const key = JSON.stringify(s)
      if (!checked.has(key)) {
        checked.add(key)
        const answer = solve(l, s)
        assert.equal(answer?.parks ?? Infinity, cost)
        if (answer) {
          assert.equal(costs[answer.path[0]], cost)
          const end = answer.path.reduce((current, lane) => move(l, current, lane)!, s)
          assert.ok(won(l, end))
          assert.equal(end.parks - s.parks, cost)
        }
      }
      return cost
    }
    assert.equal(visit(start(l), [], 0, 0), l.par)
    assert.equal(audit(l).cost, l.par)
    assert.ok(expired > 0)
    counts.push(wins)
    console.log('warehouse', l.id, checked.size, 'nonterminal states,', wins, 'wins,', expired, 'expiry paths')
  }
  assert.deepEqual(counts, [348, 720, 303, 189])
})

test('zero-wallet v1 play restores every hinted prefix and never spends, duplicates or resets another run', () => {
  let p = fresh()
  for (let i = 1; i < 12; i++) finish(p, i, 1)
  assert.equal(beginStop(p, frost, first), null)
  finish(p, 12, 1)
  p.active = { key: 13, path: [], extra: 0 }
  p.tools = { hint: 0, undo: 0, slot: 0 }
  beginStop(p, island, island.stops[0])!.run.path.push(1)
  beginStop(p, harbor, harbor.stops[0])!.run.path.push(0)
  beginWeekly(p, '2026-12-28')
  for (const [i, stop] of frost.stops.entries()) {
    p.coins = p.gems = 0
    const prior = structuredClone(p)
    for (const later of frost.stops.slice(i + 1)) assert.equal(available(p, frost, later), false)
    let board = beginStop(p, frost, stop)!
    const path = solve(stop.level, board.state)!.path
    for (const [j, lane] of path.entries()) {
      board.run.tip = lane
      assert.ok(isProgress(p))
      p = JSON.parse(JSON.stringify(p))
      board = beginStop(p, frost, stop)!
      assert.equal(board.run.tip, lane)
      assert.deepEqual(board.state, replay(stop.level, path.slice(0, j)))
      delete board.run.tip
      board.run.path.push(lane)
    }
    assert.deepEqual(finishStop(p, frost, board), stop.reward)
    assert.deepEqual(finishStop(p, frost, board), {})
    assert.equal(best(p, stop), 3)
    const repeat = beginStop(p, frost, stop)!
    repeat.run.path = path
    assert.deepEqual(finishStop(p, frost, repeat), {})
    assert.deepEqual(p, { ...prior, ...stop.reward, stops: { ...prior.stops, [stop.key]: { best: 3 } } })
    beginStop(p, frost, stop)!.run.path = path.slice(0, 2)
  }
  const kept = structuredClone(p.stops)
  const invalid = beginStop(p, frost, first, true)!
  invalid.run.path = lanes('211232313')
  assert.equal(checkpoint(p, first), null)
  assert.deepEqual(finishStop(p, frost, invalid), {})
  assert.deepEqual(beginStop(p, frost, first)!.run.path, [])
  for (const other of [twins, lake, peak]) assert.deepEqual(p.stops![other.key], kept![other.key])
})
