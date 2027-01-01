import { weeklyCoach, weeklyLoss } from './weekly-view.ts'
import { island, tripFor, trips } from './trips.ts'
import { objective, stamp } from './harbor-art.ts'
import { badge, icon, parcel, stars, symbols, truck } from './art.ts'
import { btn, modal, rewards, round, speaker } from './lobby.ts'
import { blocked, laneChanges, solve, type Level, type State } from './puzzle.ts'
import { label, rating, type Board } from './run.ts'
import type { Progress, Reward } from './progress.ts'

const toolNames = { undo: '되돌리기', hint: '힌트', slot: '임시 칸' }
export const blockText = {
  empty: '소포를 모두 보낸 줄이에요.',
  locked: '표시된 대수만큼 트럭을 더 보내세요.',
  ticket: '노란 번호표와 트럭 번호가 같을 때만 실을 수 있어요.',
  fragile: '유리잔 표시가 있으면 트럭에 바로 실어야 해요.',
  full: '대기 칸이 꽉 찼어요. 트럭과 같은 기호를 찾아보세요.',
}

function tip({ state: s, level: l, run, stop }: Board) {
  if (run.tip !== undefined) return `힌트 · 왼쪽에서 ${run.tip + 1}번째 줄을 누르세요.`
  if (stop) {
    const due = l.lanes.findIndex((row, i) => row[s.cursor[i]]?.ticket === s.truck + 1)
    if (due !== -1) return `${s.truck + 1}번 트럭이 왔어요! ${due + 1}번 줄의 노란 번호표를 확인하세요.`
    return stop.coach(s)
  }
  if (l.id === 1) {
    if (!run.path.length) return '맨 위 하트 소포를 눌러 트럭에 실어 보세요.'
    if (s.truck === 0 && s.parked.length === 0) return `하트 ${3 - s.loaded}개를 더 실으면 트럭이 출발해요.`
    if (s.truck === 1 && !s.parked.length) return '이제 물방울 차례예요. 줄마다 맨 위만 꺼내요.'
  }
  if (l.id === 2 && !s.parked.length && s.truck === 0)
    return '가운데 물방울을 대기 칸에 보내 하트를 꺼내세요.'
  if (l.id === 3 && s.truck === 0)
    return `대기 칸은 ${l.capacity + s.extra}칸! 다음 트럭이 가져갈 소포를 골라요.`
  if (l.id === 9 && s.truck === 0) return '트럭 1대를 보내면 잠긴 줄이 열려요.'
  if (l.id === 17 && s.truck < 2) return '유리잔 표시가 있는 소포는 대기할 수 없어요.'
  if (l.id === 25 && s.truck <= 1) return '같은 기호의 트럭이 다시 와요. 뒤쪽 순서도 살펴보세요.'
  if (s.parked.length === l.capacity + s.extra) return '대기 칸이 꽉 찼어요. 바로 실을 소포를 찾아요.'
  if (s.parked.length && s.parked.length + 1 === l.capacity + s.extra)
    return '대기 칸이 하나 남았어요. 다음 트럭 순서를 확인하세요.'
  if (s.parked.length) return '대기 중인 소포는 기호가 맞는 트럭에 자동으로 실려요.'
  if (l.id === 0) return `${run.key} · 오늘의 첫 배송에만 보상이 있어요.`
  if (l.id >= 40) return '바로 실을 수 있는 소포도 잠시 남겨 두면 도움이 돼요.'
  return '맨 위 소포를 꺼내세요. 기호가 다르면 잠시 대기해요.'
}

function lane(l: Level, s: State, i: number) {
  const list = l.lanes[i].slice(s.cursor[i])
  const wait = l.locks[i] - s.truck
  const front = list[0]
  const status = blocked(l, s, i)
  const send = front?.kind === l.order[s.truck]
  let caption = send ? '▲ 적재' : '대기'
  if (wait > 0) caption = `${icon('lock')}${wait}대`
  else if (!front) caption = '완료'
  else if (status === 'ticket') caption = `${front.ticket}번 전용`
  else if (status === 'fragile') caption = '직송만'
  else if (status === 'full') caption = '가득 참'
  const aria =
    `${i + 1}번 줄. ${wait > 0 ? `트럭 ${wait}대 후 열림. ` : status ? blockText[status] : send ? '바로 적재' : '대기'} ` +
    list.map((q) => (q.ticket ? q.ticket + '번 트럭 전용 ' : q.fragile ? '직송 전용 ' : '') + symbols[q.kind]).join(', ')
  return {
    list,
    aria,
    caption,
    style: wait > 0 ? 'locked' : !front ? 'empty' : status ? 'stopped' : send ? 'send' : 'park',
  }
}
export function floor(board: Board, p: Progress) {
  const { run, level: l, state: s, stop, dispatch } = board
  const trip = stop && tripFor(stop)
  const numbered = dispatch ? l.lanes.some((row) => row.some((q) => q.ticket)) : trip === island
  const done = s.truck === l.order.length
  const current = done ? s.truck - 1 : s.truck
  const count = done ? 3 : s.loaded
  const target = l.order[current]
  const cap = l.capacity + s.extra
  const rows = Math.max(...l.lanes.map((row) => row.length))
  const order = l.order.slice(s.truck + 1)
  const restored = run.path.length > 0
  const truckLabel = numbered
    ? `<span class="truck-no">${current + 1}번 트럭</span>`
    : `${current + 1} / ${l.order.length}대`
  const last = done ? '모두 출발' : '마지막 트럭'
  const upcoming = order.map((k, i) => numbered ? `<span>${badge(k)}${current + i + 2}</span>` : badge(k))
  const names = order.map((k, i) => (numbered ? current + i + 2 + '번 ' : '') + symbols[k])
  const scene = !stop ? '' : numbered ? stamp(stop.stamp, done) : objective(stop.key, s, p.skin.truck)
  const back = dispatch ? round('weekly', 'back', '코스 보기')
    : trip ? round(trip.id, 'back', trip.place + ' 지도로') : round('home', 'back', '홈으로')
  const title = dispatch ? `주간 ${dispatch.scores.length + 1} / 3` : stop?.title ?? label(run.key)
  const theme = dispatch ? 'weekly' + (numbered ? ' numbered' : '') : trip ? 'port ' + trip.id + ' ' + stop?.key : ''
  const goals = dispatch
    ? `<b>대기 ${s.parks}/${l.par}</b><b>줄 변경 ${laneChanges(run.path)}/${dispatch.leg.target}</b>`
    : `${stars(rating(l, s))}<b>목표 ${l.par}회</b>`
  return `<section class="game ${theme} ${done ? 'complete' : ''}">
    <header>${back}${speaker()}<h2>${title}</h2>${round('help', 'help', '배송 방법')}${round('restart', 'reset', '처음부터 다시')}</header>
    <div class="manifest">
      <div class="road">${truck(target, p.skin.truck, count)}<b>${truckLabel}</b></div>
      <div class="cargo">
        <div class="target" aria-live="polite">${badge(target)}<strong>${symbols[target]}</strong> <b>${count} / 3</b></div>
        <div class="order" role="img" aria-label="${order.length ? '다음 트럭 ' + names.join(', ') : last}">
          ${order.length ? '다음 ' + upcoming.join('') : last}</div>
      </div>
    </div>
    <div class="parking"><b>대기 칸<small>${dispatch ? `${s.parked.length} / ${cap}` : `누적 ${s.parks}회`}</small></b><span class="slots">
      ${Array.from({ length: cap }, (_, i) => `<span class="bay ${i >= l.capacity ? 'extra' : ''}" role="img" aria-label="${i + 1}번 대기 칸 ${i < s.parked.length ? symbols[s.parked[i]] : '비었음'}">${i < s.parked.length ? parcel(s.parked[i], p.skin.box) : 'P'}</span>`).join('')}</span>
      <div class="par">${goals}</div>
    </div>
    <div class="belts" role="group" aria-label="컨베이어 · 숫자 키 1부터 ${l.lanes.length}까지로 선택" style="--rows:${rows}">${l.lanes
      .map((_, i) => {
        const { list, aria, caption, style } = lane(l, s, i)
        const last = dispatch && i === run.path.at(-1)
        return btn(
          `lane:${i}`,
          `<span class="cap">${run.tip === i ? icon('hint') + '여기' : caption}</span>
        <span class="belt">${list.map((q) => parcel(q.kind, p.skin.box, q.fragile, q.ticket)).join('')}</span>
        <span class="axle">${last ? '직전 ' : ''}${i + 1}</span>`,
          `lane ${style} ${run.tip === i ? 'lit' : ''}${last ? ' last' : ''}`,
          (last ? '직전 선택. ' : '') + aria,
          !list.length,
        )
      })
      .join('')}</div>
    <div class="coach" role="status">${scene}${done ? '마지막 트럭이 출발했어요!' : dispatch ? weeklyCoach(board, dispatch) : tip(board)}</div>
    <footer>${
      trip || dispatch
        ? `
      ${btn('undo', icon('undo') + '되돌리기', 'tool', '무료로 한 수 되돌리기', !restored)}
      ${btn('hint', icon('hint') + '무료 힌트', 'tool', '', run.tip !== undefined)}
      ${trip ? btn(trip.id, icon('levels') + trip.place + ' 지도', 'tool') : btn('weekly', icon('cup') + '코스 보기', 'tool')}`
        : (['undo', 'hint', 'slot'] as const)
            .map((k) =>
              btn(
                k,
                `${icon(k)}${toolNames[k]}<b>${p.tools[k]}</b>`,
                `tool ${p.tools[k] > 99 ? 'many' : ''}`,
                `${toolNames[k]} ${p.tools[k]}개`,
                k === 'undo' ? !restored : k === 'hint' ? run.tip !== undefined : !!s.extra,
              ),
            )
            .join('')
    }</footer>
  </section>`
}

export function loss({ level: l, state: s, stop, dispatch }: Board, p: Progress) {
  if (dispatch) return weeklyLoss()
  if (stop) {
    const trip = tripFor(stop)
    const missed = l.lanes
      .flatMap((row, i) => row.slice(s.cursor[i]))
      .find((q) => q.ticket && q.ticket <= s.truck)
    const reason = missed
      ? `${missed.ticket}번 소포를 남겨 두고 트럭이 떠났어요. 번호표가 붙은 소포를 먼저 실어 보세요.`
      : trip === island && s.parked.length === l.capacity
        ? '대기 칸이 꽉 찼어요. 한 수 되돌려서 다른 줄을 골라 보세요.'
        : stop.coach(s)
    return modal(
      '배송이 막혔어요',
      `<div class="resultIcon">${icon('lock')}</div>
    <p>${stop.title} · ${reason}</p>
    ${btn('undo', icon('undo') + '무료로 한 수 되돌리기', 'primary wide')}
    ${btn('retry', '무료로 다시 도전', 'wide')}
    ${btn(trip.id, trip.place + ' 지도로', 'plain wide')}`,
      false,
    )
  }
  const rescue = !s.extra && p.tools.slot > 0 && solve(l, { ...s, extra: 1 })
  return modal(
    '배송이 막혔어요',
    `<div class="resultIcon">${icon('lock')}</div>
    <p>남은 순서로는 모두 실을 수 없어요.<br>${s.parked.length === l.capacity + s.extra ? '다음 트럭이 쓸 대기 칸을 남겨 보세요.' : '잠금과 직송 소포의 위치를 살펴보세요.'}</p>
    ${btn('retry', '무료로 다시 도전', 'primary wide')}
    ${p.tools.undo ? btn('undo', `${icon('undo')}한 수 되돌리기 · ${p.tools.undo}개`, 'wide') : ''}
    ${rescue ? btn('slot', `${icon('slot')}임시 칸 열기 · ${p.tools.slot}개`, 'wide') : ''}
    ${btn('home', '홈으로', 'plain wide')}`,
    false,
  )
}
export function win(board: Board, r: Reward) {
  const { level: l, state: s, run } = board
  if (board.stop) {
    const stop = board.stop
    const trip = tripFor(stop)
    const next = trip.stops[trip.stops.indexOf(stop) + 1]
    const first = Object.keys(r).length > 0
    return modal(
      next ? stop.title + ' 성공!' : trip.title + ' 배송 완료!',
      `<div class="stamp-prize">${stamp(stop.stamp, true)}
        <div>${stars(rating(l, s))}<br>대기 ${s.parks}회 / 목표 ${l.par}회</div>
      </div>
      <p>${stop.result}</p>
      <div class="bounty">${first ? stop.stamp + ' 도장 ' + rewards(r) : '이미 받은 도장이에요.'}</div>
      ${next ? btn('stop:' + next.key, icon('play') + next.title, 'primary wide') : btn(trip.id, trip.place + ' 도장 모아 보기', 'primary wide')}
      <div class="pair">${btn('retry', '다시 도전')}${next ? btn(trip.id, trip.place + ' 지도') : btn('home', '홈으로')}</div>`,
      false,
    )
  }
  const unlocked = trips.find((trip) => trip.opensAfter === run.key)
  const more = typeof run.key === 'number' && run.key < 48
  return modal(
    l.id === 48 ? '전 노선 배송 완료!' : '배송 완료!',
    `
    <div class="prize">${stars(rating(l, s))}</div>
    <h3>${label(run.key)} · 트럭 ${s.truck}대</h3>
    <p>대기 ${s.parks}회 / 목표 ${l.par}회${s.extra ? ' · 임시 칸 사용' : ''}</p>
    <div class="bounty">${Object.keys(r).length ? rewards(r) : '오늘의 보상을 이미 받았어요.'}</div>
    ${more ? btn('next', `${icon('play')}다음 스테이지`, 'primary wide') : btn('levels', l.id === 48 ? '노선도에서 별 모으기' : '노선도로', 'primary wide')}
    ${unlocked ? btn(unlocked.id, unlocked.title + ' 도전하기', 'wide aqua') : ''}
    <div class="pair">${btn('retry', '다시 도전')}${btn('home', '홈으로')}</div>`,
    false,
  )
}
