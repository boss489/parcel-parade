import test from 'node:test'
import assert from 'node:assert/strict'
import { audit } from '../scripts/audit.ts'
import { daily, dailyTemplates, levels } from '../src/levels.ts'
import { finish, fresh, isProgress, unlocked } from '../src/progress.ts'
import { blocked, move, replay, solve, start, won, type State } from '../src/puzzle.ts'
import { resolve } from '../src/run.ts'
import { load, save } from '../src/save.ts'
import { available, beginStop, best, checkpoint, finishStop, harbor, island, tripFor } from '../src/trips.ts'

const [rescue, glass, ferry] = harbor.stops
const lanes = (digits: string) => Array.from(digits, (n) => Number(n) - 1)

function ready() {
  const p = fresh()
  for (let n = 1; n <= 8; n++) finish(p, n, 1)
  p.coins = p.gems = 0
  p.tools = { undo: 0, hint: 0, slot: 0 }
  return p
}

function storage() {
  const values = new Map<string, string>()
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    get length() {
      return values.size
    },
    clear: () => values.clear(),
    key: (i) => Array.from(values.keys())[i] ?? null,
    removeItem: (key) => values.delete(key),
  } satisfies Storage
}

test('harbor has distinct balanced boards, correct par at every reachable state and a forced final chain', () => {
  const layouts = new Set([...levels, ...dailyTemplates].map((l) => JSON.stringify(l.lanes)))
  const wins = []
  for (const { level: l } of harbor.stops) {
    assert.ok(!layouts.has(JSON.stringify(l.lanes)))
    layouts.add(JSON.stringify(l.lanes))
    assert.deepEqual(
      l.lanes
        .flat()
        .map((q) => q.kind)
        .sort(),
      l.order.flatMap((k) => [k, k, k]).sort(),
    )
    assert.equal(audit(l).cost, l.par)
    let paths = 0
    function visit(s: State) {
      for (const i of l.lanes.keys()) {
        const next = move(l, s, i)
        if (!next) continue
        if (!won(l, next)) visit(next)
        else {
          paths++
          if (l === ferry.level) {
            assert.deepEqual(s.parked, [3, 3, 3])
            assert.equal(next.truck - s.truck, 2)
          }
        }
      }
    }
    visit(start(l))
    wins.push(paths)
  }
  assert.deepEqual(wins, [1368, 1572, 4680])
  assert.equal(blocked(rescue.level, start(rescue.level), 3), 'locked')
  assert.equal(blocked(rescue.level, replay(rescue.level, lanes('11233'))!, 3), null)
  assert.ok(glass.level.lanes[3].every((q) => q.fragile))
  assert.equal(blocked(glass.level, start(glass.level), 3), 'fragile')
})

test('one-star district unlocks a free trip, every prefix reloads and payouts are atomic and unique', () => {
  const db = storage()
  let p = ready()
  const legacy = structuredClone(p)
  for (const [i, stop] of harbor.stops.entries()) {
    const { level: l } = stop
    const { path, parks } = solve(l, start(l))!
    assert.equal(parks, [2, 3, 7][i])
    for (const later of harbor.stops.slice(i + 1)) assert.equal(beginStop(p, harbor, later), null)
    let board = beginStop(p, harbor, stop)!
    assert.deepEqual(finishStop(p, harbor, board), {})
    assert.equal(resolve(board.run, 48), null)
    for (const [index, lane] of path.entries()) {
      board.run.tip = lane
      assert.ok(save(p, db))
      const restored = load(db)
      assert.equal(restored.status, 'ok')
      p = restored.progress
      board = beginStop(p, harbor, stop)!
      assert.deepEqual(board.run.path, path.slice(0, index))
      assert.equal(board.run.tip, lane)
      assert.equal(solve(l, board.state)?.path[0], lane)
      board.run.path.push(lane)
      delete board.run.tip
      board.state = move(l, board.state, lane)!
    }
    assert.ok(won(l, board.state))
    assert.deepEqual(finishStop(p, harbor, board), stop.reward)
    assert.deepEqual(finishStop(p, harbor, board), {})
    assert.ok(save(p, db))
    p = load(db).progress
    assert.equal(best(p, stop), 3)
    assert.equal(checkpoint(p, stop), null)
    const repeat = beginStop(p, harbor, stop)!
    repeat.run.path.push(...path)
    assert.deepEqual(finishStop(p, harbor, repeat), {})
    assert.deepEqual(
      [p.coins, p.gems],
      [
        [40, 0],
        [100, 0],
        [180, 5],
      ][i],
    )
  }
  assert.deepEqual({ ...p, stops: undefined, coins: 0, gems: 0 }, { ...legacy, stops: undefined })
  assert.equal(unlocked(p), 9)
})

test('campaign and dated v1 runs, hints, extra slots and economy survive concurrent harbor checkpoints', () => {
  for (const key of [9, '2026-12-31'] as const) {
    const db = storage()
    const p = ready()
    const l = key === 9 ? levels[8] : daily(key)
    const path = solve(l, { ...start(l), extra: 1 })!.path.slice(0, 2)
    const tip = solve(l, replay(l, path, 1)!)!.path[0]
    p.active = { key, path, extra: 1, tip }
    p.claims.push('first')
    p.settings.haptics = false
    p.receipts.push('saved')
    assert.ok(!('stops' in p) && save(p, db))
    const loaded = load(db).progress
    const one = beginStop(loaded, harbor, rescue)!
    one.run.path = lanes('112332341424')
    finishStop(loaded, harbor, one)
    assert.equal(best(loaded, rescue), 2)
    const two = beginStop(loaded, harbor, glass)!
    two.run.path = lanes('22')
    const again = beginStop(loaded, harbor, rescue)!
    again.run.path = lanes('111')
    assert.ok(save(loaded, db))
    const after = load(db).progress
    const blocked = checkpoint(after, rescue)!
    assert.equal(solve(blocked.level, blocked.state), null)
    const retry = beginStop(after, harbor, rescue, true)!
    assert.deepEqual(retry.state, start(rescue.level))
    blocked.run.path = lanes('112332341244')
    assert.deepEqual(finishStop(after, harbor, blocked), {})
    assert.equal(best(after, rescue), 2)
    retry.run.path = lanes('112332341244')
    assert.deepEqual(finishStop(after, harbor, retry), {})
    assert.equal(best(after, rescue), 3)
    assert.deepEqual(checkpoint(after, glass)?.run.path, lanes('22'))
    assert.deepEqual(resolve(after.active, unlocked(after))?.run, p.active)
    assert.deepEqual({ ...after, stops: undefined }, { ...p, coins: 40, stops: undefined })
  }
})

test('locked stops, unknown keys and unusable checkpoints do not grant stamps or replace legacy progress', () => {
  const p = fresh()
  assert.equal(beginStop(p, harbor, rescue), null)
  assert.equal(available(p, harbor, { ...glass }), false)
  assert.deepEqual(p, fresh())
  const q = ready()
  for (const bad of [null, [], 5, { x: { best: 4 } }, { x: { best: -1 } }]) {
    assert.equal(isProgress({ ...q, stops: bad }), false)
  }
  for (const run of [
    null,
    { key: glass.key, path: [], extra: 0 },
    { key: rescue.key, path: [3], extra: 0 },
    { key: rescue.key, path: [], extra: 1 },
    { key: rescue.key, path: lanes('112332341244'), extra: 0 },
  ]) {
    q.stops = { [rescue.key]: { best: 0, run } }
    assert.equal(checkpoint(q, rescue), null)
    assert.equal(beginStop(q, harbor, glass), null)
    assert.deepEqual(beginStop(q, harbor, rescue)?.state, start(rescue.level))
    assert.equal(q.coins, 0)
  }
})

test('a partial write and a stale tab cannot pay a second rescue reward', () => {
  const db = storage()
  const p = ready()
  const game = beginStop(p, harbor, rescue)!
  game.run.path = lanes('11233234124')
  assert.ok(save(p, db))
  const stale = load(db).progress
  game.run.path.push(3)
  assert.deepEqual(finishStop(p, harbor, game), { coins: 40 })
  const setItem = db.setItem
  let writes = 0
  db.setItem = (key, value) => {
    if (++writes === 2) throw Error('quota')
    return setItem(key, value)
  }
  assert.equal(save(p, db), false)
  const recovered = load(db)
  assert.equal(recovered.status, 'recovered')
  assert.equal(recovered.progress.coins, 40)
  assert.equal(best(recovered.progress, rescue), 3)
  assert.equal(checkpoint(recovered.progress, rescue), null)
  assert.ok(save(recovered.progress, db))
  assert.equal(save(stale, db), false)
  const replayed = load(db).progress
  const again = beginStop(replayed, harbor, rescue)!
  again.run.path = lanes('112332341244')
  assert.deepEqual(finishStop(replayed, harbor, again), {})
  assert.ok(save(replayed, db))
  assert.equal(load(db).progress.coins, 40)
})

test('island tickets bind to exact trucks, even with matching symbols or empty parking', () => {
  const [shell, palm] = island.stops.map((stop) => stop.level)
  assert.equal(blocked(shell, start(shell), 0), 'ticket')
  assert.equal(blocked(shell, replay(shell, lanes('3222'))!, 0), 'ticket')
  assert.equal(blocked(shell, replay(shell, lanes('322223'))!, 0), null)
  assert.equal(replay(shell, [0]), null)
  // Three ordinary leaves dispatch truck 1, stranding its reserved parcel forever.
  const missed = replay(palm, lanes('123'))!
  assert.equal(missed.truck, 1)
  assert.equal(solve(palm, missed), null)
  assert.ok(solve(palm, replay(palm, lanes('12'))!))
  assert.equal(palm.lanes[1][2].ticket, 1)
})

test('all island states agree on legal moves, minimum future parks, playable hints and losses', () => {
  const paths = []
  const layouts = new Set([...levels, ...dailyTemplates, ...harbor.stops.map((s) => s.level)]
    .map((l) => JSON.stringify(l.lanes)))
  for (const [i, stop] of island.stops.entries()) {
    const l = stop.level
    assert.equal(tripFor(stop), island)
    assert.ok(!layouts.has(JSON.stringify(l.lanes)))
    layouts.add(JSON.stringify(l.lanes))
    assert.ok(l.lanes.length <= 4 && l.lanes.every((row) => row.length <= 5))
    assert.deepEqual(l.lanes.flat().map((q) => q.kind).sort(), l.order.flatMap((k) => [k, k, k]).sort())
    const tickets = l.lanes.flat().filter((q) => q.ticket)
    assert.equal(tickets.length, [1, 2, 3, 3, 5][i])
    for (const q of tickets) assert.equal(q.kind, l.order[q.ticket! - 1])
    assert.equal(audit(l).greedy, i === 0)

    // Keep the entire state including historical parks and slot order. Continue
    // past the loss dialog and also check all terminal states and hint paths.
    const memo = new Map<string, { cost: number; wins: number }>()
    function visit(s: State) {
      const key = JSON.stringify(s)
      const cached = memo.get(key)
      if (cached) return cached
      let cost = won(l, s) ? 0 : Infinity
      let wins = Number(won(l, s))
      for (const [lane, row] of l.lanes.entries()) {
        const item = row[s.cursor[lane]]
        const direct = item?.kind === l.order[s.truck]
        const legal = !!item && s.truck >= l.locks[lane] &&
          (!item.ticket || item.ticket === s.truck + 1) &&
          (direct || (!item.fragile && !item.ticket && s.parked.length < l.capacity))
        const next = move(l, s, lane)
        assert.equal(!!next, legal)
        if (!next) continue
        const tail = visit(next)
        cost = Math.min(cost, tail.cost + Number(!direct))
        wins += tail.wins
      }
      const hint = solve(l, s)
      assert.equal(hint?.parks ?? Infinity, cost)
      if (hint) {
        const end = hint.path.reduce((state, lane) => move(l, state, lane)!, s)
        assert.ok(won(l, end))
        assert.equal(end.parks - s.parks, cost)
      }
      memo.set(key, { cost, wins })
      return { cost, wins }
    }
    const result = visit(start(l))
    assert.equal(result.cost, l.par)
    paths.push(result.wins)
    console.log(stop.key, memo.size, 'states,', result.wins, 'solutions, par', result.cost)
  }
  assert.deepEqual(paths, [355, 116, 560, 1440, 3128])
})

test('three clears unlock the islands independently, with free play and all prefixes restorable', () => {
  const db = storage()
  let p = fresh()
  for (let n = 1; n <= 3; n++) {
    assert.equal(beginStop(p, island, island.stops[0]), null)
    finish(p, n, 1)
  }
  assert.equal(beginStop(p, harbor, rescue), null)
  p.tools = { hint: 0, undo: 0, slot: 0 }
  p.coins = p.gems = 0
  const initial = structuredClone(p)
  for (const [i, stop] of island.stops.entries()) {
    const { level } = stop
    const { path } = solve(level, start(level))!
    for (const later of island.stops.slice(i + 1)) assert.equal(beginStop(p, island, later), null)
    let board = beginStop(p, island, stop)!
    for (const [n, lane] of path.entries()) {
      board.run.tip = lane
      assert.ok(save(p, db))
      p = load(db).progress
      board = beginStop(p, island, stop)!
      assert.deepEqual(board.run.path, path.slice(0, n))
      assert.equal(board.run.tip, lane)
      delete board.run.tip
      board.run.path.push(lane)
    }
    assert.deepEqual(finishStop(p, harbor, board), {})
    assert.deepEqual(finishStop(p, island, board), stop.reward)
    assert.deepEqual(finishStop(p, island, board), {})
    assert.ok(save(p, db))
    p = load(db).progress
    assert.deepEqual(p.stops![stop.key], { best: 3 })
    const repeat = beginStop(p, island, stop)!
    repeat.run.path = i === 0 ? lanes('222233111133') : path
    assert.deepEqual(finishStop(p, island, repeat), {})
    assert.equal(best(p, stop), 3)
  }
  const { stops, ...after } = p
  assert.equal(Object.keys(stops!).length, 5)
  assert.deepEqual(after, { ...initial, coins: 250, gems: 5 })
})

test('island restart and corrupted ticket logs cannot disturb another island, harbor or the active game', () => {
  const [shell, palm] = island.stops
  for (const key of [9, '2027-01-01']) {
    const db = storage()
    const p = ready()
    p.active = { key, path: [], extra: 1 }
    beginStop(p, harbor, rescue)!.run.path = lanes('112')
    const first = beginStop(p, island, shell)!
    first.run.path = lanes('222233111133')
    assert.deepEqual(finishStop(p, island, first), { coins: 30 })
    const bad = beginStop(p, island, shell)!
    bad.run.path = [0]
    assert.equal(checkpoint(p, shell), null)
    assert.deepEqual(finishStop(p, island, bad), {})
    const retry = beginStop(p, island, shell)!
    retry.run.path = lanes('322')
    beginStop(p, island, palm)!.run.path = lanes('123')
    assert.ok(save(p, db))
    db.setItem('parcel-parade:save', 'broken')
    const saved = load(db)
    assert.equal(saved.status, 'recovered')
    const q = saved.progress
    assert.deepEqual(beginStop(q, island, palm, true)?.run.path, [])
    assert.deepEqual(checkpoint(q, shell)?.run.path, lanes('322'))
    assert.deepEqual(checkpoint(q, rescue)?.run.path, lanes('112'))
    assert.deepEqual(resolve(q.active, unlocked(q))?.run, p.active)
    const improved = beginStop(q, island, shell)!
    improved.run.path = lanes('322223113113')
    assert.deepEqual(finishStop(q, island, improved), {})
    assert.equal(best(q, shell), 3)
    assert.equal(q.coins, 30)
  }
})
