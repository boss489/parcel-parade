import assert from 'node:assert/strict'
import test from 'node:test'
import { audit } from '../scripts/audit.ts'
import { atlas } from '../src/atlas.ts'
import { practiceDialog } from '../src/floor.ts'
import { instructions } from '../src/lobby.ts'
import { parcel, symbols } from '../src/art.ts'
import { practice } from '../src/practice.ts'
import { fresh, isProgress } from '../src/progress.ts'
import { bayCargo, bayFor, blocked, masterFailed, move, replay, solve, start, won, type Level, type State } from '../src/puzzle.ts'
import { rating } from '../src/run.ts'
import { beginStop, best, checkpoint, finishStop, master, observatory, cleanMaster, markAssisted, mastered, masteryCount, masterPerfect } from '../src/trips.ts'
import { beginWeekly } from '../src/weekly.ts'

function lanes(s: string) { return Array.from(s, n => Number(n)-1) }

test('master help illustrates this manifest and only its rules, without offering a move', () => {
  for (const stop of master.stops) {
    const { lanes, locks, splitParking, par } = stop.level
    const help = instructions(stop)
    const items = lanes.flat()
    for (const mark of ['ticket', 'cold', 'fragile'] as const) {
      assert.ok(items.some(q => q[mark] && help.includes(parcel(q.kind, 0, q))), stop.title + ' ' + mark)
    }
    const first = Math.min(...items.map(q => q.ticket ?? Infinity))
    assert.ok(help.includes(`${symbols[stop.level.order[first - 1]]} 소포는 ${first}번 트럭에만`))
    assert.equal(help.includes('자물쇠'), locks.some(Boolean))
    assert.equal(help.includes('전용 대기 칸'), !!splitParking)
    assert.ok(help.includes(`대기 ${par}회`))
    assert.deepEqual(help.match(/data-act="[^"]+"/g), ['data-act="close"'])
    assert.doesNotMatch(help, /번 줄/)
  }
})

test('the last master stops referring to the lock when it opens', () => {
  const stop = master.stops[6]
  const level = stop.level
  const path = solve(level, start(level))!.path
  for (let i = 0; i < path.length; i++) {
    const state = replay(level, path.slice(0, i))!
    const message = stop.coach(state)
    assert.equal(message.includes('잠금'), level.locks.some(limit => limit > state.truck))
    assert.match(message, /일반 .*냉장 /)
  }
})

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
    assert.equal(failed.failure?.turn,1)
    assert.deepEqual(failed.before,start(l))
    assert.equal(failed.tone,'danger')
  }
})
test('master checkpoints, free hints and twenty-one stars leave campaign, weekly, expert and currency intact', () => {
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
  assert.equal(Object.values(stops!).reduce((a,b)=>a+b.best,0),21)
})

test('deeper two-bay boards have exact constrained routes and a greedy direct-first player never wins', () => {
  const cases = [
    { wins: 4, optimal: 4, terminal: 60, random: 0.0001220703125, locks: [2,0,1,0], par: 6 },
    { wins: 72, optimal: 24, terminal: 828, random: 0.0000040187757201646085, locks: [1,0,0,0], par: 5 },
  ]
  for (const [i, stop] of master.stops.slice(3,5).entries()) {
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
    assert.equal(lesson.failure?.turn,pivot+1)
    assert.match(lesson.failure!.outcome,i ? /유리 소포/ : /대기 칸이 꽉/)
    assert.deepEqual(lesson.before,before)
    assert.equal(lesson.tone,'danger')
  }
})

test('master medals are earned independently on optimal unassisted replays, only once', () => {
  const p=fresh(), baseline=structuredClone(p)
  for (const stop of master.stops) {
    const board=beginStop(p,master,stop)!
    assert.ok(cleanMaster(board))
    const path=solve(board.level,board.state)!.path
    board.run.path=path.slice(0,3)
    const restored=structuredClone(p)
    const resumed=checkpoint(restored,stop)!
    assert.ok(cleanMaster(resumed))
    resumed.run.path=path
    resumed.state=replay(resumed.level,path)!
    assert.ok(masterPerfect(resumed))
    assert.deepEqual(finishStop(restored,master,resumed),{})
    assert.ok(mastered(restored,stop))
    board.run.path=path
    assert.deepEqual(finishStop(p,master,board),{})
    assert.ok(mastered(p,stop))
    assert.deepEqual(finishStop(p,master,board),{})
    const newRun=beginStop(p,master,stop,true)!
    assert.ok(mastered(p,stop))
    assert.ok(markAssisted(newRun))
    assert.equal(markAssisted(newRun),false)
    newRun.run.path=path
    finishStop(p,master,newRun)
    assert.ok(mastered(p,stop),'practice never removes a medal')
    assert.ok(isProgress(p))
  }
  assert.equal(masteryCount(p),7)
  const {stops,...other}=p
  assert.deepEqual(other,baseline)
  assert.deepEqual(Object.values(stops!),Array(7).fill({best:3,mastered:true}))
})

test('assisted and legacy checkpoints earn stars but require a fresh attempt for mastery', () => {
  const p=fresh(), stop=master.stops[0], path=solve(stop.level,start(stop.level))!.path
  const old={key:stop.key,path:path.slice(0,4),extra:0}
  p.stops={[stop.key]:{best:3,run:old}}
  assert.ok(isProgress(p))
  const board=beginStop(p,master,stop)!
  assert.deepEqual(board.run,old)
  assert.equal(cleanMaster(board),false)
  board.run.path=path
  finishStop(p,master,board)
  assert.equal(masteryCount(p),0)
  assert.equal(best(p,stop),3)
  const assisted=beginStop(p,master,stop)!
  assert.ok(markAssisted(assisted))
  assisted.run.path=path.slice(0,4)
  const reload=structuredClone(p)
  const resumed=checkpoint(reload,stop)!
  assert.equal(cleanMaster(resumed),false)
  resumed.run.path=path
  finishStop(reload,master,resumed)
  assert.equal(masteryCount(reload),0)
  assert.equal(best(reload,stop),3)
  assert.ok(cleanMaster(beginStop(reload,master,stop,true)!))
  assert.equal(markAssisted(beginStop(fresh(),observatory,observatory.stops[0])!),false)
})

test('nonoptimal unassisted clear gets its normal stars, but cannot earn mastery', () => {
  const p=fresh(), stop=master.stops[1], l=stop.level
  p.stops={[master.stops[0].key]:{best:3}}
  const board=beginStop(p,master,stop)!
  function alternative(s:State,path:number[]):number[]|undefined {
    if(won(l,s)) return s.parks>l.par ? path : undefined
    if(masterFailed(l,s)) return
    for(let i=0;i<l.lanes.length;i++){
      const n=move(l,s,i)
      if(!n) continue
      const found=alternative(n,[...path,i])
      if(found) return found
    }
  }
  const path=alternative(start(l),[])!
  assert.equal(path.length,18)
  board.run.path=path
  board.state=replay(l,path)!
  assert.ok(cleanMaster(board))
  assert.ok(board.state.parks>l.par)
  assert.equal(masterPerfect(board),false)
  finishStop(p,master,board)
  assert.equal(best(p,stop),rating(l,board.state))
  assert.equal(mastered(p,stop),false)
  assert.ok(isProgress(p))
  p.stops[stop.key].mastered=true
  assert.equal(isProgress(p),false,'a medal requires three recorded stars')
})

test('two segregated-bay manifests are original, optimal and strictly constrain shared-bay routes', () => {
  const cases=[
    {wins:189,optimal:63,terminal:676,random:0.007601737540009145,sharedWins:2466,sharedGreedy:0.08333333333333333},
    {wins:168,optimal:42,terminal:430,random:0.0017146776406035665,sharedWins:1041,sharedGreedy:0.0234375},
  ]
  for(const [i,stop] of master.stops.slice(5).entries()){
    const l=stop.level, c=cases[i]
    assert.equal(l.splitParking,true)
    assert.equal(l.capacity,2)
    assert.equal(l.par,6)
    assert.deepEqual(l.lanes.flat().map(x=>x.kind).sort(),l.order.flatMap(k=>[k,k,k]).sort())
    assert.equal(audit(l).cost,l.par)
    const path=solve(l,start(l))!.path, end=replay(l,path)!
    assert.equal(path.length,18)
    assert.ok(won(l,end))
    assert.equal(rating(l,end),3)
    const states=path.map((_,j)=>replay(l,path.slice(0,j+1))!)
    assert.ok(states.some(s=>s.parked.length===2))
    for(const s of states)assert.ok(s.parked.length<2 || bayFor(l,s,0)!==bayFor(l,s,1))
    assert.deepEqual(difficulty(l),{wins:c.wins,optimal:c.optimal,terminal:c.terminal,random:c.random,greedy:0})
    const shared=difficulty({...l,splitParking:undefined})
    assert.equal(shared.wins,c.sharedWins)
    assert.equal(shared.greedy,c.sharedGreedy)
  }
})
test('a matching-head trap only loses with segregated bays, eight or ten legal taps before failure', () => {
  const cases=[{path:'2111142233',pivot:0},{path:'1122212433413',pivot:5}]
  for(const [i,c] of cases.entries()){
    const stop=master.stops[5+i],l=stop.level,path=lanes(c.path)
    for(let j=0;j<path.length;j++){
      const s=replay(l,path.slice(0,j))!
      assert.ok(!masterFailed(l,s))
      assert.ok(move(l,s,path[j]))
    }
    const before=replay(l,path.slice(0,c.pivot))!,wrong=move(l,before,path[c.pivot])!
    assert.equal(before.parks,wrong.parks)
    assert.ok(solve(l,before))
    assert.equal(solve(l,wrong),null)
    assert.ok(solve({...l,splitParking:undefined},wrong))
    const end=replay(l,path)!
    assert.ok(masterFailed(l,end))
    assert.equal(path.length-c.pivot,i?8:10)
    const lesson=practice({level:l,state:end,stop,run:{key:stop.key,path,extra:0}})!
    assert.equal(lesson.failed,path[c.pivot])
    assert.equal(lesson.tone,'danger')
    assert.equal(lesson.failure?.turn,c.pivot+1)
    assert.match(lesson.reason,/물방울 소포 두 개.*일반 전용 칸/)
    assert.match(lesson.failure!.outcome,i ? /일반 칸에 물방울.*3·4번 줄/ : /번개 냉장 소포.*녹았어요/)
    // Cross-check the explanation independently, pruning every shared route
    // that ever needs two ambient drops, even for non-optimal completions.
    const shared = { ...l, splitParking: undefined }
    function canAvoidPair(s: State): boolean {
      if (won(shared,s)) return true
      if (s.parked.filter((k,j) => k === 1 && s.chill?.[j] == null).length === 2) return false
      return shared.lanes.some((_,j) => {
        const next = move(shared,s,j)
        return next && canAvoidPair(next)
      })
    }
    assert.equal(canAvoidPair(wrong),false)
    assert.equal(canAvoidPair(before),true)
  }
})
test('review separates the actual ending from alternate previews and never guesses a future failure', () => {
  const stop = master.stops[5], level = stop.level
  const board = (digits: string) => {
    const path = lanes(digits)
    return { level, stop, run: { key: stop.key, path, extra: 0 }, state: replay(level, path)! }
  }
  const latent = board('112')
  assert.equal(solve(level, latent.state), null)
  assert.equal(practice(latent)?.failure, undefined)
  assert.doesNotMatch(practiceDialog(latent, 0), /rewind|outcome/)
  for (const [digits, end] of [['1121142233', /녹았어요/], ['1121142323', /번개.*3·4번 줄/]] as const) {
    const live = board(digits)
    const saved = structuredClone(live.run)
    const review = practice(live)!
    assert.equal(review.failure?.turn, 3)
    assert.match(review.failure!.outcome, end)
    assert.match(practiceDialog(live, 0), /8수 되돌리기/)
    assert.doesNotMatch(practiceDialog(live, 0, 3), /class="outcome"/)
    assert.deepEqual(live.run, saved)
  }
  const immediate = board('1442')
  assert.equal(practice(immediate)?.failure?.turn, 4)
  assert.match(practice(immediate)!.reason, /1번 트럭이 번호표/)
  assert.doesNotMatch(practiceDialog(immediate, 0), /class="outcome"/)
})
test('segregated parking rejects wrong cargo even with a vacant bay and consumes no countdown', () => {
  const l=master.stops[5].level
  const ambient=replay(l,lanes('114411342243'))!, cold=replay(l,lanes('11211422'))!
  assert.equal(ambient.parked.length,1)
  assert.equal(cold.parked.length,1)
  assert.equal(bayCargo(l,ambient,0),0)
  assert.equal(bayCargo(l,ambient,1),-1)
  assert.equal(bayCargo(l,cold,0),-1)
  assert.equal(bayCargo(l,cold,1),0)
  assert.equal(blocked(l,ambient,2),'ambientBay')
  assert.equal(blocked(l,cold,1),'coldBay')
  assert.ok(move({...l,splitParking:undefined},ambient,2))
  assert.ok(move({...l,splitParking:undefined},cold,1))
  const saved=structuredClone(cold)
  assert.equal(move(l,ambient,2),null)
  assert.equal(move(l,cold,1),null)
  assert.deepEqual(cold,saved)
})
