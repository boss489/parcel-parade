import { levels } from './levels.ts'
import { grant, isMonday, type Progress } from './progress.ts'
import { laneChanges, replay, solve, start, won, type Level } from './puzzle.ts'
import { restore, today, type Board, type Run } from './run.ts'
import { trips } from './trips.ts'

// These pools and their order are part of the v1 save format. Their coprime
// lengths give 792 distinct trios. No campaign or trip unlocks are changed.
const pools = [
  [5, 2, 7, 4, 8, 6, 10, 12],
  [17, 19, 20, 25, 23, 26, 29, 31, 27],
  ['island-post', 35, 'harbor-ferry', 41, 'island-reef', 39, 'harbor-glass', 44, 'island-mill', 47, 36],
]
export const firstPrize = { coins: 45 }
export const parkCost = 100
export const changeCost = 5

export type Leg = { level: Level; title: string; target: number }
export type Score = { parks: number; changes: number; parkLoss: number; changeLoss: number; points: number }
type Attempt = { done: number[][]; run: Run; assisted: boolean }
export type Dispatch = { week: string; leg: Leg; scores: Score[]; attempt: Attempt }
export type Result = { scores: Score[]; previous: number; first: boolean; medal: boolean }

// Select today's civil date first, then count calendar days in UTC. Neither
// UTC midnight nor a daylight-saving transition can shift the local Monday.
export function monday(now = new Date()) {
  const date = new Date(today(now) + 'T00:00:00Z')
  date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7)
  return date.toISOString().slice(0, 10)
}

const mod = (n: number, size: number) => ((n % size) + size) % size
const stops = new Map(trips.flatMap((trip) => trip.stops).map((s) => [s.key, s]))
const targets = new WeakMap<Level, number>()
export function series(week: string): Leg[] {
  if (!isMonday(week)) return []
  const n = (Date.parse(week) - Date.UTC(2026, 11, 28)) / 604800000
  return pools.map((pool) => {
    const id = pool[mod(n, pool.length)]
    const source = typeof id === 'number' ? levels[id - 1] : stops.get(id)!.level
    let target = targets.get(source)
    if (target === undefined) {
      target = laneChanges(solve(source, start(source), {})!.path)
      targets.set(source, target)
    }
    // Rotating whole lanes with their gates preserves both objectives.
    const offset = mod(Math.floor(n / pool.length), source.lanes.length)
    const rotate = <T>(list: T[]) => [...list.slice(offset), ...list.slice(0, offset)]
    return {
      title: typeof id === 'number' ? '스테이지 ' + id : stops.get(id)!.title,
      level: { ...source, lanes: rotate(source.lanes), locks: rotate(source.locks) },
      target,
    }
  })
}

// A board has at most 18 taps. Even 17 extra changes cost less than a
// single extra park, so the solver's parking-first strategy maximizes points.
export function score(leg: Leg, parks: number, path: number[]): Score {
  const changes = laneChanges(path)
  const parkLoss = Math.max(0, parks - leg.level.par) * parkCost
  const changeLoss = Math.max(0, changes - leg.target) * changeCost
  return { parks, changes, parkLoss, changeLoss, points: 1000 - parkLoss - changeLoss }
}

export const total = (points: number[] = []) => points.reduce((sum, n) => sum + n, 0)
const key = (week: string, index: number) => 'weekly/' + week + '/' + index
const emptyRun = (week: string, index: number): Run => ({ key: key(week, index), path: [], extra: 0 })

function completed(leg: Leg, path: number[]) {
  if (!Array.isArray(path) || path.length !== leg.level.order.length * 3) return null
  const end = replay(leg.level, path)
  return end && won(leg.level, end) ? score(leg, end.parks, path) : null
}

// Persist only input logs and hint use. Rebuild every finished leg before
// accepting the current one or settling a reward.
function inspect(p: Progress, week: string): Dispatch | null {
  const attempt = p.weekly?.[week]?.attempt as Attempt | undefined
  if (!attempt || typeof attempt.assisted !== 'boolean') return null
  if (!Array.isArray(attempt.done) || attempt.done.length >= 3) return null
  const legs = series(week)
  const { done, run } = attempt
  if (!legs.length || run?.key !== key(week, done.length) || run.extra !== 0) return null
  const scores: Score[] = []
  for (const [i, path] of done.entries()) {
    const result = completed(legs[i], path)
    if (!result) return null
    scores.push(result)
  }
  return { attempt, week, leg: legs[done.length], scores }
}

export function weeklyBoard(p: Progress, week: string): Board | null {
  const dispatch = inspect(p, week)
  if (!dispatch) return null
  const { run } = dispatch.attempt
  const board = restore(run, dispatch.leg.level, run.key, 'weekly')
  return board && { ...board, dispatch }
}

export function beginWeekly(p: Progress, week: string, restart: 'leg' | 'series' | 'resume' = 'resume') {
  if (!isMonday(week) || (week !== monday() && !p.weekly?.[week])) return null
  const saved = weeklyBoard(p, week)
  if (saved && restart === 'resume') return saved
  p.weekly ??= {}
  const record = (p.weekly[week] ??= {})
  // A leg restart keeps the earlier scores and hint history. A full
  // replay is always a fresh chance to earn the optional perfect badge.
  const { done, assisted } = restart === 'leg' && saved?.dispatch
    ? saved.dispatch.attempt
    : { done: [], assisted: false }
  record.attempt = { done, assisted, run: emptyRun(week, done.length) }
  return weeklyBoard(p, week)
}

export function finishLeg(p: Progress, board: Board): Result | null {
  const week = board.dispatch?.week
  if (!week) return null
  const dispatch = inspect(p, week)
  if (!dispatch || dispatch.attempt.run !== board.run) return null
  const { attempt } = dispatch
  const result = completed(dispatch.leg, board.run.path)
  if (!result) return null
  const record = p.weekly![week]
  const scores = [...dispatch.scores, result]
  const previous = total(record.best)
  if (scores.length < 3) {
    record.attempt = {
      done: [...attempt.done, [...board.run.path]],
      assisted: attempt.assisted,
      run: emptyRun(week, scores.length),
    }
    return { scores, previous, first: false, medal: false }
  }

  const points = scores.map((s) => s.points)
  const medal = !record.solo && !attempt.assisted && total(points) === 3000
  if (medal) record.solo = true
  if (total(points) > previous) record.best = points
  delete record.attempt
  if (!previous) grant(p, firstPrize)
  return { scores, previous, first: !previous, medal }
}
