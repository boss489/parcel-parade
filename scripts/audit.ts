import assert from 'node:assert/strict'
import { move, solve, start, won, type Level, type State } from '../src/puzzle.ts'
// Independent exhaustive cross-check. Keep queue order, load and truck in the
// key here, plus the independently aging bay counters when present.
export function audit(level: Level) {
  const memo = new Map<string, { cost: number; greedy: boolean }>()
  let traps = 0
  function visit(state: State): { cost: number; greedy: boolean } {
    if (won(level, state)) return { cost: 0, greedy: true }
    const key = [state.cursor.join(''), state.parked.join(''), state.truck, state.loaded, state.chill?.join(',')].join('/')
    const cached = memo.get(key)
    if (cached) return cached
    assert.equal(
      state.cursor.reduce((sum, n) => sum + n, 0),
      3 * state.truck + state.loaded + state.parked.length,
    )
    assert.ok(state.parked.length <= level.capacity)
    assert.ok(!state.parked.includes(level.order[state.truck]))
    const choices = level.lanes.flatMap((_, lane) => {
      const next = move(level, state, lane)
      return next ? [{ ...visit(next), park: next.parks - state.parks }] : []
    })
    const cost = Math.min(...choices.map((c) => c.cost + c.park))
    const direct = choices.filter((c) => !c.park)
    const greedy = (direct.length ? direct : choices).some((c) => c.greedy)
    if (isFinite(cost) && direct.some((c) => !isFinite(c.cost))) traps++
    assert.equal(solve(level, state)?.parks ?? Infinity, cost)
    memo.set(key, { cost, greedy })
    return { cost, greedy }
  }
  return { ...visit(start(level)), traps, states: memo.size }
}
