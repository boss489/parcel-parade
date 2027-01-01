import assert from 'node:assert/strict'
import test from 'node:test'
import { audit } from '../scripts/audit.ts'
import { atlas } from '../src/atlas.ts'
import { practice } from '../src/practice.ts'
import { fresh, isProgress } from '../src/progress.ts'
import { masterFailed, move, replay, solve, start, won, type Level, type State } from '../src/puzzle.ts'
import { rating } from '../src/run.ts'
import { beginStop, best, checkpoint, finishStop, master, observatory } from '../src/trips.ts'
import { beginWeekly } from '../src/weekly.ts'

function lanes(s: string) { return Array.from(s, n => Number(n)-1) }

/** Exact search over the state DAG. Greedy means uniform choice among matching
 * legal heads (or all legal heads if nothing matches), never looking ahead.
 * Random is uniform among all legal actions, not uniform among entire paths. */
function difficulty(level: Level) {
  type Stats = { wins: number; terminal: number; optimal: number; random: number; greedy: number }
  const memo = new Map<string, Stats>()
  function visit(s: State): Stats {
    if (won(level, s)) return { wins: 1, terminal: 1, optimal: Number(s.parks === level.par), random: 1, greedy: 1 }
    if (masterFailed(level, s)) return { wins: 0, terminal: 1, optimal: 0, random: 0, greedy: 0 }
    const key = JSON.stringify(s)
    const prior = memo.get(key)
    if (prior) return prior
    const branches = level.lanes.flatMap((_, i) => {
      const n = move(level, s, i)
      return n ? [{ ...visit(n), direct: n.parks === s.parks }] : []
    })
    assert.ok(branches.length)
    const direct = branches.filter(x => x.direct)
    const greedy = direct.length ? direct : branches
    const sum = (field: keyof Stats) => branches.reduce((a,b) => a + b[field],0)
    const result = {
      wins: sum('wins'), terminal: sum('terminal'), optimal: sum('optimal'),
      random: sum('random') / branches.length,
      greedy: greedy.reduce((a,b) => a + b.greedy,0) / greedy.length,
    }
    memo.set(key, result)
    return result
  }
  return visit(start(level))
}

test('master shipping manifests require meaningful foresight; every board is a free three-star solution', () => {
  const baseline = difficulty(observatory.stops[2].level)
  const wins = [486, 120, 180], optimal = [486, 24, 120], terminal = [8751, 5516, 64957]
  let last = baseline.random
  for (const [i, stop] of master.stops.slice(0,3).entries()) {
    const l = stop.level
    assert.deepEqual(l.lanes.flat().map(q=>q.kind).sort(), l.order.flatMap(k=>[k,k,k]).sort())
    assert.equal(audit(l).cost, l.par)
    const path = solve(l,start(l))!.path, end = replay(l,path)!
    assert.equal(path.length, 18)
    assert.ok(won(l,end))
    assert.equal(rating(l,end),3)
    const stats = difficulty(l)
    assert.equal(stats.wins,wins[i])
    assert.equal(stats.optimal,optimal[i])
    assert.equal(stats.terminal,terminal[i])
    assert.ok(stats.random < last, 'random difficulty: ' + stats.random + ' vs ' + last)
    assert.ok(stats.greedy < 0.005, 'greedy probability ' + stats.greedy)
    assert.ok(stats.terminal > stats.wins * 15)
    last = stats.random
  }
})
test('first-click mistakes can take seven to fourteen actual legal taps to become physically blocked', () => {
  for (const [i, digits] of ['1122123223','3124111','41222411223344'].entries()) {
    const stop = master.stops[i], l=stop.level, path=lanes(digits)
    for(let j=0;j<path.length;j++) {
      const prior = replay(l,path.slice(0,j))!
      assert.equal(masterFailed(l,prior),false)
      assert.ok(move(l,prior,path[j]))
    }
    const end = replay(l,path)!
    assert.equal(masterFailed(l,end),true)
    assert.equal(solve(l,replay(l,path.slice(0,1))!),null)
    const failed = practice({ level:l,state:end,stop,run:{key:stop.key,path,extra:0} })!
    assert.equal(failed.failed,path[0])
    assert.deepEqual(failed.before,start(l))
    assert.equal(failed.tone,'danger')
  }
})
test('master checkpoints, free hints and fifteen stars leave campaign, weekly, expert and currency intact', () => {
  const p=fresh()
  p.active={key:1,path:[0],extra:0}
  beginWeekly(p,'2026-12-28')
  const baseline = structuredClone(p)
  for(const stop of master.stops){
    const board=beginStop(p,master,stop)!
    const solution=solve(board.level,board.state)!
    board.run.path=solution.path.slice(0,4)
    const saved=JSON.parse(JSON.stringify(p))
    assert.ok(isProgress(saved))
    assert.deepEqual(checkpoint(saved,stop)!.run.path,solution.path.slice(0,4))
    assert.deepEqual(beginStop(saved,master,stop)!.run.path,solution.path.slice(0,4))
    board.run.path=solution.path
    assert.deepEqual(finishStop(p,master,board),{})
    assert.equal(best(p,stop),3)
    assert.deepEqual(finishStop(p,master,board),{})
  }
  assert.deepEqual(atlas(p),atlas(baseline))
  const {stops,...rest}=p
  assert.deepEqual(rest,baseline)
  assert.equal(Object.values(stops!).reduce((a,b)=>a+b.best,0),15)
})

test('deeper two-bay boards have exact constrained routes and a greedy direct-first player never wins', () => {
  const cases = [
    { wins: 4, optimal: 4, terminal: 60, random: 0.0001220703125, locks: [2,0,1,0], par: 6 },
    { wins: 72, optimal: 24, terminal: 828, random: 0.0000040187757201646085, locks: [1,0,0,0], par: 5 },
  ]
  for (const [i, stop] of master.stops.slice(3).entries()) {
    const l = stop.level, expected = cases[i]
    assert.equal(l.capacity,2)
    assert.deepEqual(l.locks, expected.locks)
    assert.deepEqual(l.lanes.flat().map(q=>q.kind).sort(), l.order.flatMap(k=>[k,k,k]).sort())
    assert.equal(audit(l).cost,expected.par)
    assert.equal(l.par,expected.par)
    const path=solve(l,start(l))!.path, end=replay(l,path)!
    assert.ok(won(l,end))
    assert.equal(path.length,18)
    assert.equal(rating(l,end),3)
    const stats=difficulty(l)
    assert.equal(stats.wins,expected.wins)
    assert.equal(stats.optimal,expected.optimal)
    assert.equal(stats.terminal,expected.terminal)
    assert.equal(stats.random,expected.random)
    assert.equal(stats.greedy,0)
  }
})
test('greedy matching heads can create dead ends seven and eleven moves later in the deep maze', () => {
  const cases=[{path:'444443333222221',pivot:8},{path:'444442211231112',pivot:4}]
  for(const [i,{path:digits,pivot}] of cases.entries()){
    const stop=master.stops[3+i], l=stop.level, path=lanes(digits)
    for(let j=0;j<path.length;j++){
      const state=replay(l,path.slice(0,j))!
      assert.ok(!masterFailed(l,state))
      assert.ok(move(l,state,path[j]))
    }
    const before=replay(l,path.slice(0,pivot))!, wrong=move(l,before,path[pivot])!, end=replay(l,path)!
    assert.equal(wrong.parks,before.parks,'tempting head is immediately matching')
    assert.ok(solve(l,before))
    assert.equal(solve(l,wrong),null)
    assert.ok(masterFailed(l,end))
    assert.equal(path.length-pivot,i?11:7)
    const lesson=practice({level:l,state:end,stop,run:{key:stop.key,path,extra:0}})!
    assert.equal(lesson.failed,path[pivot])
    assert.deepEqual(lesson.before,before)
    assert.equal(lesson.tone,'danger')
  }
})
