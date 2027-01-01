/** A parcel at index 0 is closest to the loading dock. */
export interface Parcel {
  kind: number
  fragile: boolean
  /** One-based manifest position. Numbered parcels bypass parking. */
  ticket?: number
  cold?: boolean
}

export interface Level {
  id: number
  lanes: Parcel[][]
  order: number[]
  /** Minimum number of dispatched trucks required to use each lane. */
  locks: number[]
  capacity: number
  /** Dedicated ambient and chilled bays. Only used by advanced master boards. */
  splitParking?: true
  /** Minimum number of manual moves into parking, with no booster. */
  par: number
}

export interface State {
  cursor: number[]
  parked: number[]
  /** Remaining moves per occupied bay. Null denotes ordinary cargo. Rebuilt by replay. */
  chill?: (number | null)[]
  truck: number
  loaded: number
  parks: number
  extra: number
}

export interface Solution {
  path: number[]
  /** Additional visits to parking, excluding any parking already done. */
  parks: number
}

export function start(level: Level): State {
  return { cursor: level.lanes.map(() => 0), parked: [], truck: 0, loaded: 0, parks: 0, extra: 0 }
}

export function front(level: Level, state: State, lane: number): Parcel | undefined {
  return level.lanes[lane]?.[state.cursor[lane]]
}

export function won(level: Level, state: State): boolean {
  return state.truck === level.order.length
}

/** Translate the queue indices into physical bays. Split boards dedicate
 * bay 0 to ambient parcels and bay 1 to cold parcels. */
export function bayFor(level: Level, s: State, index: number) {
  return level.splitParking ? (s.chill?.[index] == null ? 0 : 1) : index
}
export function bayCargo(level: Level, s: State, bay: number) {
  return s.parked.findIndex((_, i) => bayFor(level, s, i) === bay)
}
export function parkingBay(level: Level, s: State, parcel: Parcel) {
  return level.splitParking ? (parcel.cold ? 1 : 0) : s.parked.length
}
export function blocked(level: Level, state: State, lane: number) {
  if (state.chill?.includes(0)) return 'thawed'
  if (!Number.isInteger(lane) || won(level, state)) return 'empty'
  const item = front(level, state, lane)
  if (!item) return 'empty'
  if (level.locks[lane] > state.truck) return 'locked'
  if (item.ticket !== undefined && item.ticket !== state.truck + 1) return 'ticket'
  if (item.kind !== level.order[state.truck]) {
    if (item.fragile) return 'fragile'
    if (level.splitParking && bayCargo(level, state, parkingBay(level, state, item)) >= 0) return item.cold ? 'coldBay' : 'ambientBay'
    if (state.parked.length >= level.capacity + state.extra) return 'full'
  }
  return null
}

/** A master board reports irreversible, mechanically visible failures. */
export function masterFailed(level: Level, state: State) {
  return !won(level, state) && (
    level.lanes.some((lane, i) => lane.slice(state.cursor[i]).some((q) => q.ticket && q.ticket <= state.truck)) ||
    level.lanes.every((_, i) => !!blocked(level, state, i))
  )
}

/** Settle all automatic transfers before accepting another tap, even across trucks. */
export function move(level: Level, state: State, lane: number): State | null {
  if (blocked(level, state, lane)) return null
  const { kind, cold } = front(level, state, lane)!
  const next = { ...state, cursor: [...state.cursor], parked: [...state.parked] }
  next.cursor[lane]++
  // Only accepted taps cost a move. A zero is safe if this tap's automatic
  // transfers pick up that parcel, even across multiple truck departures.
  if (state.chill) next.chill = state.chill.map((n) => n === null ? null : n - 1)
  if (kind !== level.order[next.truck]) {
    if (cold) next.chill ??= state.parked.map(() => null)
    next.chill?.push(cold ? 2 : null)
    next.parked.push(kind)
    next.parks++
    return next
  }
  next.loaded++
  while (next.loaded === 3) {
    next.truck++
    next.loaded = 0
    while (next.loaded < 3) {
      const index = next.parked.indexOf(level.order[next.truck])
      if (index === -1) break
      next.parked.splice(index, 1)
      next.chill?.splice(index, 1)
      next.loaded++
    }
  }
  return next
}

/** Reconstruct from an input log instead of trusting persisted, derived counters. */
export function replay(level: Level, path: number[], extra = 0): State | null {
  if (!Array.isArray(path) || (extra !== 0 && extra !== 1)) return null
  let state = { ...start(level), extra }
  for (const lane of path) {
    const next = move(level, state, lane)
    if (!next) return null
    state = next
  }
  return state
}

export function laneChanges(path: number[], last?: number) {
  let count = 0
  for (const lane of path) {
    if (last !== undefined && last !== lane) count++
    last = lane
  }
  return count
}

/**
 * Each tap consumes exactly one head, so this is a finite DAG. Within one
 * search the level and capacity are constant. The consumed prefixes determine
 * all counts: dispatch the longest covered prefix of the manifest, load the
 * current truck, then park the rest. For ordinary cargo, slot order is immaterial.
 * Costs are FUTURE parks so two histories at the same cursors share a result.
 * With four lanes of five parcels there are <= 6^4 = 1,296 cursor tuples.
 * Cold cargo also needs the ordered bay contents and remaining moves:
 * two paths to the same cursors can have different deadlines.
 * Weekly play breaks ties by lane changes. Include the incoming lane in
 * that cache key and keep looking even when parking cost reaches zero.
 */
export function solve(
  level: Level, state: State, travel?: { last?: number },
  // Review can rule out a parking combination. This must be independent of
  // the order of ordinary parcels, just like the memo key.
  excludeParking?: (state: State) => boolean,
): Solution | null {
  const memo = new Map<number | string, Solution | null>()
  function visit(s: State, last?: number): Solution | null {
    if (s.chill?.includes(0) || excludeParking?.(s)) return null
    if (won(level, s)) return { path: [], parks: 0 }
    let key: number | string = 0
    for (let lane = 0; lane < s.cursor.length; lane++) {
      key = key * (level.lanes[lane].length + 1) + s.cursor[lane]
    }
    if (travel) key = key * (s.cursor.length + 1) + (last ?? -1) + 1
    if (s.chill) key = key + ':' + s.parked.join(',') + ':' + s.chill.join(',')
    const cached = memo.get(key)
    if (cached !== undefined) return cached
    let best: Solution | null = null
    let bestDirect = false
    for (let lane = 0; lane < s.cursor.length; lane++) {
      const next = move(level, s, lane)
      if (!next) continue
      const direct = next.parks === s.parks
      const tail = visit(next, lane)
      if (!tail) continue
      const parks = tail.parks + (direct ? 0 : 1)
      if (best && parks > best.parks) continue
      const path = [lane, ...tail.path]
      const betterTie = travel
        ? best && laneChanges(path, last) < laneChanges(best.path, last)
        : direct && !bestDirect
      if (!best || parks < best.parks || betterTie) {
        best = { path, parks }
        bestDirect = direct
        if (!parks && !travel) break
      }
    }
    memo.set(key, best)
    return best
  }
  return visit(state, travel?.last)
}
