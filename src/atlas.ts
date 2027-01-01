import { levels } from './levels.ts'
import { unlocked, type Progress } from './progress.ts'
import { move, solve, start } from './puzzle.ts'
import { resolve, type Board, type Run } from './run.ts'
import { available, best, checkpoint, harbor, island } from './trips.ts'

export const districts = [
  ['갈매기 부두', '기호 맞추기'],
  ['컨테이너 거리', '잠긴 줄 열기'],
  ['유리 공방', '유리 바로 싣기'],
  ['순환 철도', '같은 트럭 두 번'],
  ['바다 대교', '트럭 여섯 대'],
  ['등대 터미널', '줄 순서 고르기'],
]

export type Destination = {
  action: string
  name: string
  route: string
  par: number
  score: number
  open: boolean
  resume: boolean
}

// Only fixed stops count towards completion. A daily checkpoint still owns
// the home button and is never silently replaced by a map recommendation.
export function atlas(p: Progress) {
  const limit = unlocked(p)
  const active = resolve(p.active, limit)?.run
  const campaign: Destination[] = levels.map(({ id, par }, index) => ({
    action: 'level:' + id,
    name: id + '단계',
    route: districts[Math.floor(index / 8)][0],
    par,
    score: p.stars[index],
    open: id <= limit,
    resume: active?.key === id,
  }))
  const excursions = [island, harbor].flatMap((trip) => trip.stops.map((stop) => ({
    action: 'stop:' + stop.key,
    name: stop.title,
    route: trip.title,
    par: stop.level.par,
    score: best(p, stop),
    open: available(p, trip, stop),
    resume: !!checkpoint(p, stop),
  })))
  const places = [...campaign, ...excursions]
  const review = places.filter((d) => d.open && d.score > 0 && d.score < 3)
  const next = places.find((d) => d.open && !d.score) ?? review.at(0)
  return {
    active,
    campaign,
    review,
    next,
    count: places.length,
    cleared: places.filter((d) => d.score).length,
    stars: places.reduce((sum, d) => sum + d.score, 0),
  }
}

export function personalBest(p: Progress, { stop, run }: Board) {
  if (stop) return best(p, stop)
  return typeof run.key === 'number' ? p.stars[run.key - 1] : p.daily[run.key] ?? 0
}

// The first prefix without a par continuation is the choice to revisit.
// It can precede the actual excess park. Never guess from the final count.
export type Lesson = { key: Run['key']; prefix: number[]; lane: number }
export function turningPoint({ level, run, state, dispatch }: Board): Lesson | undefined {
  if (dispatch || state.extra || state.parks <= level.par) return
  let current = start(level)
  for (const [i, lane] of run.path.entries()) {
    const next = move(level, current, lane)
    if (!next) return
    current = next
    const tail = solve(level, current)
    if (tail && current.parks + tail.parks > level.par)
      return { key: run.key, prefix: run.path.slice(0, i), lane }
  }
}

export function atTurningPoint(run: Run, lesson: Lesson) {
  return lesson.key === run.key && !run.extra && run.tip === undefined &&
    lesson.prefix.length === run.path.length && lesson.prefix.every((lane, i) => run.path[i] === lane)
}
