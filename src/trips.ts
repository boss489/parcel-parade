import { decode } from './levels.ts'
import { grant, type Progress, type Reward } from './progress.ts'
import { replay, won, type Level, type State } from './puzzle.ts'
import { rating, restore, type Board } from './run.ts'

export type Stop = {
  key: string
  title: string
  stamp: string
  mission: string
  result: string
  coach: (s: State) => string
  level: Level
  reward: Reward
}
export type Trip = { opensAfter: number; stops: Stop[] }

// Stable stop keys own their checkpoints and stamps. Display order controls
// access within a trip, independently of the numbered campaign and dates.
export const harbor: Trip = {
  opensAfter: 8,
  stops: [
    {
      key: 'harbor-rescue',
      title: '방파제 구조',
      stamp: '구명환',
      mission: '차단기에 갇힌 하트 트럭을 구해 주세요.',
      result: '하트 트럭이 유리 공방에 도착했어요!',
      coach: (s) =>
        s.truck === 0
          ? '번개 트럭을 보내면 4번 줄의 차단기가 열려요.'
          : s.truck === 1
            ? '길이 열렸어요! 하트 트럭을 출발시키세요.'
            : '하트 트럭이 무사히 빠져나왔어요!',
      level: decode('4012 2 0001 2 441 201 140 022', -1),
      reward: { coins: 40 },
    },
    {
      key: 'harbor-glass',
      title: '등대 유리',
      stamp: '등대',
      mission: '공방에서 만든 등대 유리를 실어 주세요.',
      result: '새 유리를 끼우니 등대가 뱃길을 비춰요!',
      coach: (s) =>
        s.truck < 2
          ? '4번 줄은 전부 유리예요. 대기 칸에 둘 수 없어요.'
          : `유리 ${s.cursor[3]} / 4개 · 4번 줄에서 기호가 맞을 때 바로 실으세요.`,
      level: decode('10243 2 0010 3 0132 1102 404 CEDD', -2),
      reward: { coins: 60 },
    },
    {
      key: 'harbor-ferry',
      title: '연쇄 출발',
      stamp: '출항',
      mission: '마지막 두 대를 연달아 보내 배를 띄우세요.',
      result: '하트와 별 트럭이 연달아 출발했어요. 배가 떠나요!',
      coach: (s) =>
        s.truck < 4
          ? '물방울 트럭은 두 번 와요. 별 소포는 나중에 꺼내세요.'
          : s.parked.length === 3
            ? '별 3개 준비 완료! 하트 트럭을 보내세요.'
            : `별 ${s.parked.length} / 3개 대기 중 · 별을 모으면 두 대가 연달아 출발해요.`,
      // Every last heart is behind a star. All three stars auto-load on the final tap.
      level: decode('124103 3 0020 7 2143A C123A E114 113A', -3),
      reward: { coins: 80, gems: 5 },
    },
  ],
}

export function best(p: Progress, stop: Stop) {
  return p.stops?.[stop.key]?.best ?? 0
}

export function available(p: Progress, trip: Trip, stop: Stop) {
  const i = trip.stops.indexOf(stop)
  return (
    i >= 0 &&
    p.stars.slice(0, trip.opensAfter).every(Boolean) &&
    trip.stops.slice(0, i).every((s) => best(p, s) > 0)
  )
}

export function checkpoint(p: Progress, stop: Stop): Board | null {
  const board = restore(p.stops?.[stop.key]?.run, stop.level, stop.key)
  return board && !board.run.extra ? { ...board, stop } : null
}

export function beginStop(p: Progress, trip: Trip, stop: Stop, restart = false) {
  if (!available(p, trip, stop)) return null
  const saved = !restart && checkpoint(p, stop)
  if (saved) return saved
  p.stops ??= {}
  p.stops[stop.key] = { best: best(p, stop), run: { key: stop.key, path: [], extra: 0 } }
  return checkpoint(p, stop)
}

export function finishStop(p: Progress, trip: Trip, board: Board): Reward {
  const { run, stop } = board
  if (!stop || !available(p, trip, stop)) return {}
  const record = p.stops?.[stop.key]
  if (!record || record.run !== run || run.key !== stop.key || run.extra) return {}
  const end = replay(stop.level, run.path)
  if (!end || !won(stop.level, end)) return {}
  // The best score itself is the stamp. Commit it together with the payout.
  const reward = record.best ? {} : stop.reward
  record.best = Math.max(record.best, rating(stop.level, end))
  delete record.run
  grant(p, reward)
  return reward
}
