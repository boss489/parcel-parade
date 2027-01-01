import { symbols } from './art.ts'
import { bayCargo, blocked, front, masterFailed, move, replay, solve, won, type Level, type State } from './puzzle.ts'
import { rating, type Board } from './run.ts'
import { isMaster } from './trips.ts'

export const blockText = {
  thawed: '냉장 소포가 녹았어요. 한 수 되돌려 보세요.',
  empty: '소포를 모두 보낸 줄이에요.',
  locked: '표시된 대수만큼 트럭을 더 보내세요.',
  ticket: '노란 번호표와 트럭 번호가 같을 때만 실을 수 있어요.',
  fragile: '유리잔 표시가 있으면 트럭에 바로 실어야 해요.',
  full: '대기 칸이 꽉 찼어요. 트럭과 같은 기호를 찾아보세요.',
  coldBay: '냉장 전용 칸에 이미 소포가 있어요. 일반 칸에는 냉장 소포를 둘 수 없어요.',
  ambientBay: '일반 전용 칸에 이미 소포가 있어요. 냉장 칸에는 일반 소포를 둘 수 없어요.',
}

export function soonest(s: State) {
  if (!s.chill) return
  const left = Math.min(...s.chill.map((n) => n ?? Infinity))
  if (Number.isFinite(left)) return { left, name: symbols[s.parked[s.chill.indexOf(left)]] }
}

// Count only consecutive, immediately loadable parcels. A buried match
// needs at least one parking move, even if its lane is already unlocked.
function directCount(l: Level, s: State) {
  let count = 0
  l.lanes.forEach((row, i) => {
    if (l.locks[i] > s.truck) return
    for (const q of row.slice(s.cursor[i])) {
      if (q.kind !== l.order[s.truck] || (q.ticket && q.ticket !== s.truck + 1)) break
      count++
    }
  })
  return count
}

export function coldLoss(level: Level, s: State, chosenKind?: number) {
  const cold = soonest(s)
  if (cold?.left === 0)
    return `${cold.name} 냉장 소포가 녹았어요. 대기시킨 뒤 두 수 안에 맞는 트럭이 와야 해요.`
  if (cold && cold.left < 3 - s.loaded)
    return `${cold.name} 소포는 ${cold.left}수 안에 실어야 하는데 지금 트럭에 ${3 - s.loaded}개가 더 필요해요. 냉장 소포를 더 늦게 꺼내 보세요.`
  // Check ordinary capacity separately before blaming a deadline.
  if (level.splitParking) {
    const shared = { ...level, splitParking: undefined }
    if (solve(shared, s)) {
      // Name the pair only if *every* possible shared-bay finish needs it,
      // including routes that spend more than par.
      const pair = (at: State) => at.parked.length === 2 &&
        at.parked.every((k, i) => k === chosenKind && at.chill?.[i] == null)
      if (chosenKind !== undefined && !solve(shared, s, undefined, pair))
        return `나중에 ${symbols[chosenKind]} 소포 두 개가 함께 기다려야 하는데 일반 전용 칸은 하나예요.`
      return '같은 종류의 소포 두 개가 함께 기다려야 하는데 일반·냉장 전용 칸은 하나씩이에요.'
    }
  }
  const ambient = { ...level, splitParking: undefined, lanes: level.lanes.map((row) => row.map((q) => ({ ...q, cold: false }))) }
  if (!solve(ambient, { ...s, chill: undefined })) {
    if (level.lanes.some((row) => row.some((q) => q.ticket)))
      return '이 순서로는 모든 소포를 실을 수 없어요. 번호표가 붙은 소포 앞에 무엇이 있는지 살펴보세요.'
    return '남은 소포를 모두 보내기에는 대기 칸이 모자라요. 다른 줄부터 꺼내 보세요.'
  }
  const direct = directCount(level, s)
  if (cold && cold.left === 3 - s.loaded && direct < cold.left)
    return `${cold.left}수 안에 ${symbols[level.order[s.truck]]} ${cold.left}개가 필요하지만 바로 실을 수 있는 건 ${direct}개예요. 냉장 소포를 나중에 꺼내 보세요.`
  if (cold)
    return `${cold.name} 소포가 녹기까지 ${cold.left}수 남았어요. 모든 냉장 소포를 제때 실으려면 꺼내는 순서를 바꿔 보세요.`
  return '이 순서로는 냉장 소포가 두 수 넘게 기다려야 해요. 냉장 소포를 나중에 꺼낼 수 있도록 순서를 바꿔 보세요.'
}

export function missedTicket(l: Level, s: State) {
  return l.lanes.flatMap((row, i) => row.slice(s.cursor[i])).find((q) => q.ticket && q.ticket <= s.truck)
}

// Describe the observed stop, independently of what made the earlier move
// unsolvable. A hint can also open the loss menu before play actually stops.
export function masterBlock(l: Level, s: State) {
  const missed = missedTicket(l, s)
  if (missed) return `${missed.ticket}번 트럭이 번호표 소포를 두고 떠났어요.`
  const cold = soonest(s)
  if (cold?.left === 0) return `${cold.name} 냉장 소포가 두 수 만에 녹았어요.`
  const reasons = l.lanes.map((_, i) => blocked(l, s, i))
  for (const bay of ['ambientBay', 'coldBay'] as const) {
    if (!reasons.includes(bay)) continue
    const lanes = reasons.flatMap((r, i) => r === bay ? [i + 1] : []).join('·')
    const ambient = bay === 'ambientBay'
    const name = symbols[s.parked[bayCargo(l, s, ambient ? 0 : 1)]]
    return `${ambient ? '일반' : '냉장'} 칸에 ${name} 소포가 있어 ${lanes}번 줄이 막혔어요.`
  }
  const need = `${symbols[l.order[s.truck]]} 소포가 ${3 - s.loaded}개 더 필요한데`
  if (reasons.includes('full')) return `${need} 대기 칸이 꽉 찼어요.`
  if (reasons.includes('fragile')) return `${need} 유리 소포는 대기할 수 없어요.`
  return `${need} 꺼낼 수 있는 소포가 없어요.`
}

// Immediate consequences only. Settle automatic pickups before evaluating
// deadlines, including a last-turn rescue across multiple departures.
export function warningForMove(l: Level, s: State, lane: number) {
  const next = move(l, s, lane)
  if (!next) return
  const missed = next.truck > s.truck && missedTicket(l, next)
  if (missed) return { short: '표 놓침', detail: `${missed.ticket}번 트럭이 번호표 소포를 두고 떠나요.` }
  if (!next.chill) return
  for (const [i, left] of next.chill.entries()) {
    if (left === null) continue
    const kind = next.parked[i]
    // Even with every required head available, each empty space on an
    // intervening truck costs a tap. Cargo already parked can ride for free.
    const arrival = l.order.indexOf(kind, next.truck + 1)
    const ahead = l.order.slice(next.truck, arrival)
    const automatic = next.parked.filter((k) => ahead.includes(k)).length
    if (left < ahead.length * 3 - next.loaded - automatic) {
      const detail = left === 0 ? `${symbols[kind]} 냉장 소포가 녹아요.`
        : `${symbols[kind]} 냉장 소포를 ${left}수 안에 실을 수 없어요.`
      return { short: '녹아요', detail }
    }
  }
}

function deadEnd(l: Level, s: State, chosenKind?: number) {
  const missed = missedTicket(l, s)
  if (missed) return `${missed.ticket}번 트럭이 번호표 소포를 두고 떠나요. 번호표부터 챙겨 보세요.`
  if (l.lanes.some((row) => row.some((q) => q.cold))) return coldLoss(l, s, chosenKind)
  const need = 3 - s.loaded
  const direct = directCount(l, s)
  if (s.parked.length === l.capacity + s.extra && direct < need)
    return `${symbols[l.order[s.truck]]} ${need}개가 더 필요한데 바로 실을 수 있는 건 ${direct}개예요. 앞을 가린 소포를 놓을 칸을 남겨 보세요.`
  if (!s.extra && solve(l, { ...s, extra: 1 }))
    return '이 순서로는 대기 칸이 하나 더 필요해요. 각 줄의 두 번째 소포도 비교해 보세요.'
  return '이 순서로는 모두 실을 수 없어요. 다음 트럭에 실을 소포 앞에 무엇이 있는지 비교해 보세요.'
}

function effect(l: Level, s: State, after: State, lane: number) {
  const item = front(l, s, lane)!
  const name = symbols[item.kind]
  const left = soonest(after)
  const transferred = s.parked.length - after.parked.length
  const sent = after.truck - s.truck
  const revealed = front(l, after, lane)
  if (transferred > 0) {
    const last = soonest(s)?.left === 1 ? '마지막 수에 ' : ''
    const gain = sent === 1 && revealed && !blocked(l, after, lane) && revealed.kind === l.order[after.truck]
      ? `그 아래 ${symbols[revealed.kind]} 소포도 바로 실을 수 있어요.` : `트럭 ${sent}대가 출발해요.`
    return `${last}대기 소포 ${transferred}개가 자동으로 실려요. ${gain}`
  }
  if (left) return `${left.name} 소포가 녹기까지 ${left.left}수 남아요. 그 안에 ${symbols[l.order[after.truck]]} 트럭을 채워야 해요.`
  if (sent) {
    const opened = l.locks.filter((lock) => lock > s.truck && lock <= after.truck).length
    if (won(l, after)) return '마지막 트럭까지 가득 채웠어요.'
    const next = opened ? `잠긴 줄 ${opened}개가 열려요.` : `이제 ${symbols[l.order[after.truck]]} 차례예요.`
    return `${name} 트럭이 출발해요. ${next}`
  }
  if (after.parks === s.parks) {
    const gain = revealed?.kind === item.kind ? `그 아래에도 ${name} 소포가 있어요.` : '대기 칸을 쓰지 않아요.'
    return `${gain} ${name} 소포 ${3 - after.loaded}개가 더 필요해요.`
  }
  const space = l.capacity + s.extra - after.parked.length
  return `${name} 소포가 ${space ? '대기 칸으로 가요.' : '마지막 빈칸을 써요.'} ${revealed ? `그 아래 ${symbols[revealed.kind]} 소포가 나와요.` : '이 줄은 이제 비어요.'}`
}

// Always branch from the same live position, or the choice that caused a loss.
// Never hand the UI a continuation or a replacement run.
type Preview = {
  before: State
  after?: State
  lane?: number
  failed?: number
  failure?: { turn: number; outcome: string }
  title: string
  reason: string
  tone?: 'blocked' | 'danger' | 'caution' | 'open'
}
export function practice({ level: l, state, run, dispatch, stop }: Board, choice?: number): Preview | undefined {
  if (dispatch || won(l, state)) return
  let before = state
  let best = solve(l, before)
  let failed: number | undefined
  // Once a prefix has no solution, none of its extensions can have one.
  // The last solvable prefix ends just before the first irreversible tap.
  let prefix = run.path.length
  while (!best && prefix > 0) {
    failed = run.path[--prefix]
    before = replay(l, run.path.slice(0, prefix), run.extra)!
    best = solve(l, before)
  }
  if (!best) return
  const lane = choice ?? failed ?? run.tip
  const failure = failed !== undefined && isMaster(stop) && masterFailed(l, state)
    ? { turn: prefix + 1, outcome: masterBlock(l, state) } : undefined
  const base = { before, lane, failed, failure }
  if (lane === undefined) return { ...base, title: '어느 줄을 눌러 볼까요?', reason: '줄마다 맨 위 소포를 옮기면 트럭과 대기 칸이 어떻게 바뀔지 살펴보세요.' }
  const denied = blocked(l, before, lane)
  if (denied) {
    const reason = denied === 'locked' ? `트럭 ${l.locks[lane] - before.truck}대를 더 보내면 열려요.`
      : denied === 'ticket' ? `지금은 ${before.truck + 1}번 트럭이에요. 이 소포는 ${front(l, before, lane)!.ticket}번 트럭에만 실을 수 있어요.`
      : blockText[denied]
    return { ...base, title: '이동 불가 · 그대로', reason, tone: 'blocked' }
  }
  const after = move(l, before, lane)!
  const tail = solve(l, after)
  if (!tail) {
    const original = lane === failed ? failure : undefined
    const reason = original?.turn === run.path.length ? original.outcome
      : deadEnd(l, after, original && front(l, before, lane)!.kind)
    return { ...base, after, title: '배송이 막혀요', reason, tone: 'danger' }
  }
  const potential = rating(l, { ...after, parks: after.parks + tail.parks })
  const dropped = potential < rating(l, { ...before, parks: before.parks + best.parks })
  const action = after.parks > before.parks ? '대기' : '바로 적재'
  const title = dropped ? `최대 별 ${potential}개 · 대기 최소 ${after.parks + tail.parks}회`
    : won(l, after) ? '배송 완료 · 연습'
    : failed !== undefined ? `${lane + 1}번 줄 · 완주 가능` : `${lane + 1}번 줄 · ${action}`
  return { ...base, after, title, reason: effect(l, before, after, lane), tone: dropped ? 'caution' : 'open' }
}
