import type { Dispatch } from './weekly.ts'
import type { Stop } from './trips.ts'
import { isDay } from './progress.ts'
import { daily, levels } from './levels.ts'
import { replay, solve, won, type Level, type State } from './puzzle.ts'
export type Run = { key: number | string; path: number[]; extra: number; tip?: number; masterClean?: true }
export type Board = { run: Run; level: Level; state: State; stop?: Stop; dispatch?: Dispatch }
export const label = (key: Run['key']) =>
  typeof key === 'number'
    ? `스테이지 ${key}`
    : key === today()
      ? '오늘의 배송'
      : `${key.slice(5).replace('-', '/')} 배송`
export function today(now = new Date()) {
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-')
}
export function resolve(value: unknown, max: number): Board | null {
  if (!value || typeof value !== 'object') return null
  const { key } = value as Run
  if (
    typeof key === 'number'
      ? !Number.isInteger(key) || key < 1 || key > max
      : typeof key !== 'string' || !isDay(key)
  )
    return null
  return restore(value, typeof key === 'number' ? levels[key - 1] : daily(key), key)
}

export function restore(
  value: unknown, level: Level, expected: Run['key'], goal: 'stars' | 'weekly' = 'stars',
): Board | null {
  if (!value || typeof value !== 'object') return null
  const run = value as Run
  const { key, path, extra, tip } = run
  if (
    key !== expected ||
    !level ||
    !Array.isArray(path) ||
    path.length > 18 ||
    !path.every((n) => Number.isInteger(n) && n >= 0 && n < level.lanes.length) ||
    (extra !== 0 && extra !== 1)
  )
    return null
  const state = replay(level, path, extra)
  if (!state || won(level, state)) return null
  const travel = goal === 'weekly' ? { last: path.at(-1) } : undefined
  if (tip !== undefined && tip !== solve(level, state, travel)?.path[0]) delete run.tip
  return { run, level, state }
}
export function rating(level: Level, state: State) {
  const over = state.parks - level.par
  return !state.extra && over <= 0 ? 3 : over <= 2 ? 2 : 1
}
