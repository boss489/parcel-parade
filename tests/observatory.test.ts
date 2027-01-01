import assert from 'node:assert/strict'
import test from 'node:test'
import { audit } from '../scripts/audit.ts'
import { atlas } from '../src/atlas.ts'
import { practice } from '../src/practice.ts'
import { fresh, isProgress } from '../src/progress.ts'
import { front, move, replay, solve, start, won, type State } from '../src/puzzle.ts'
import { rating } from '../src/run.ts'
import { allTrips, beginStop, best, checkpoint, finishStop, observatory } from '../src/trips.ts'
import { beginWeekly } from '../src/weekly.ts'

const [lens, ring, comet] = observatory.stops
const lanes = (s: string) => Array.from(s, (n) => Number(n) - 1)

test('each expert manifest balances and every clear requires cold storage and the correct ticket order', () => {
  for (const [index, { level: l }] of observatory.stops.entries()) {
    assert.deepEqual(l.lanes.flat().map((q) => q.kind).sort(), l.order.flatMap((k) => [k, k, k]).sort())
    assert.equal(audit(l).cost, l.par)
    const solution = solve(l, start(l))!
    const end = replay(l, solution.path)!
    assert.ok(won(l, end))
    assert.equal(rating(l, end), 3)
    assert.equal(solution.parks, [4, 4, 8][index])
    let wins = 0
    // Count paths without merging by cursor or pruning suspected dead ends.
    function visit(s: State, cold: number, sent: number) {
      if (won(l, s)) {
        assert.deepEqual(s.cursor, l.lanes.map((row) => row.length))
        assert.deepEqual(s.parked, [])
        assert.ok(cold >= [2, 2, 3][index])
        if (l === comet.level) assert.equal(sent, 2)
        wins++
        return
      }
      for (let i = 0; i < l.lanes.length; i++) {
        const n = move(l, s, i)
        if (!n) continue
        const q = front(l, s, i)!
        if (q.ticket) assert.equal(s.truck + 1, q.ticket)
        visit(n, cold + Number(!!q.cold && n.parks > s.parks), n.truck - s.truck)
      }
    }
    visit(start(l), 0, 0)
    assert.equal(wins, [252, 1728, 180][index])
  }
})

test('the expert preview distinguishes a missed ticket, an early thaw risk and a safe pickup', () => {
  const board = beginStop(fresh(), observatory, lens)!
  assert.match(practice(board, 0)!.reason, /2수 안에/)
  board.run.path = lanes('22')
  board.state = replay(lens.level, board.run.path)!
  assert.match(practice(board, 1)!.reason, /1번 트럭이 번호표/)
  assert.equal(practice(board, 0)!.tone, 'open')
  assert.equal(solve(comet.level, replay(comet.level, lanes('2'))!), null)
})

test('free expert replays preserve the 60-stop atlas, concurrent runs, best stars and wallet', () => {
  const p = fresh()
  p.active = { key: 1, path: [0], extra: 0 }
  beginWeekly(p, '2026-12-28')
  const baseline = structuredClone(p)
  const keys = allTrips.flatMap((trip) => trip.stops.map((stop) => stop.key))
  assert.equal(new Set(keys).size, keys.length)
  assert.equal(beginStop(p, observatory, ring), null)
  for (const stop of observatory.stops) {
    const board = beginStop(p, observatory, stop)!
    board.run.path = solve(board.level, board.state)!.path
    assert.deepEqual(finishStop(p, observatory, board), {})
    assert.deepEqual(finishStop(p, observatory, board), {})
    assert.equal(checkpoint(p, stop), null)
    assert.equal(best(p, stop), 3)
  }
  const replayBoard = beginStop(p, observatory, ring)!
  replayBoard.run.path = lanes('111122332443341422')
  assert.equal(rating(ring.level, replay(ring.level, replayBoard.run.path)!), 1)
  assert.deepEqual(finishStop(p, observatory, replayBoard), {})
  assert.equal(best(p, ring), 3)
  assert.equal(isProgress(p), true)
  assert.deepEqual(atlas(p), atlas(baseline))
  const { stops, ...rest } = p
  assert.deepEqual(rest, baseline)
})
