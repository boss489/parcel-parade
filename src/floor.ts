import { blockText, coldLoss, masterBlock, missedTicket, practice, soonest, warningForMove } from './practice.ts'
import { atTurningPoint, personalBest, type Lesson } from './atlas.ts'
import { weeklyCoach, weeklyLoss } from './weekly-view.ts'
import { cleanMaster, masterPerfect, frost, isExpert, isMaster, island, tripFor, trips } from './trips.ts'
import { objective, stamp } from './harbor-art.ts'
import { badge, icon, parcel, parcelLabel, stars, symbols, truck } from './art.ts'
import { btn, modal, resultModal, rewards, round, speaker } from './lobby.ts'
import { bayCargo, blocked, front, laneChanges, masterFailed, solve, won, type Level, type Parcel, type State } from './puzzle.ts'
import { label, rating, type Board } from './run.ts'
import type { Progress, Reward } from './progress.ts'

const toolNames = { undo: '되돌리기', hint: '힌트', slot: '임시 칸' }

// Describe the settled move, including any partial load after a chain.
export function departure(l: Level, before: State, after: State, lane: number) {
  const sent = l.order.slice(before.truck, after.truck)
  if (!sent.length) return
  const automatic = before.parked.length - after.parked.length
  const chain = sent.length > 1
  const source = `${lane + 1}번 줄의 소포로 ${symbols[sent[0]]} 트럭을 채웠어요.`
  const result = chain ? `대기 중인 ${symbols[sent[1]]} 소포 3개가 자동으로 실려 한 수에 ${sent.length}대가 출발했어요.` : ''
  let target = `트럭 ${after.truck}대가 모두 출발했어요.`
  if (!won(l, after)) {
    const truck = `${after.truck + 1}번 ${symbols[l.order[after.truck]]} 트럭`
    target = after.loaded ? `${truck}에 ${after.loaded}개를 자동으로 실었어요. ${3 - after.loaded}개 더 필요해요.`
      : `다음은 ${truck}이에요.`
  }
  const description = [source, result, target].filter(Boolean).join(' ')
  const ribbon = chain && won(l, after) ? `<div class="delivery-chain" aria-hidden="true">
    ${sent.map(badge).join(' → ')} <b>한 수에 ${sent.length}대!</b>자동 적재 ${automatic}개</div>` : ''
  return { count: sent.length, automatic, description, ribbon }
}

function bay(l: Level, s: State, i: number, skin: number) {
  const index = bayCargo(l, s, i)
  const occupied = index >= 0
  const left = occupied ? s.chill?.[index] : undefined
  const name = occupied ? symbols[s.parked[index]] : '비었음'
  const status = left == null ? '' : ` 냉장 소포, ${left}수 남음`
  const dedicated = l.splitParking ? i === 0 ? '일반' : '냉장' : ''
  const cargo = !occupied ? dedicated || 'P' : left == null ? parcel(s.parked[index], skin) : badge(s.parked[index])
  const timer = left == null ? '' : `<b class="remaining${left < 2 ? ' urgent' : ''}">${left}수</b>`
  return `<span class="bay ${i >= l.capacity ? 'extra' : ''}${dedicated ? (i === 0 ? ' ambient-bay' : ' cold-bay') : ''}" role="img" aria-label="${dedicated ? dedicated + ' 전용' : (i + 1) + '번 대기'} 칸 ${name}${status}">
    ${cargo}${timer}</span>`
}

function parcelName(q: Parcel) {
  return [q.ticket && q.ticket + '번 트럭 전용', q.cold && '냉장 두 수', q.fragile && '유리 직송 전용', symbols[q.kind]]
    .filter(Boolean).join(' ')
}

function piece(q: Parcel, skin: number) {
  return `<span class="piece">${parcel(q.kind, skin, q)}${parcelLabel(q.kind, q)}</span>`
}

function snapshot(l: Level, s: State, skin: number, label: string) {
  const cap = l.capacity + s.extra
  const target = l.order[s.truck]
  const number = l.lanes.some((row) => row.some((q) => q.ticket)) ? `<b>${s.truck + 1}번</b>` : ''
  const truckInfo = won(l, s) ? '완료'
    : `<span role="img" aria-label="${s.truck + 1}번 ${symbols[target]} 트럭, 3개 중 ${s.loaded}개">${number}${badge(target)}${s.loaded}/3</span>`
  return `<div class="snapshot">
    <b>${label}</b><div class="load">${truckInfo}</div>
    <div class="slots">${Array.from({ length: cap }, (_, i) => bay(l, s, i, skin)).join('')}</div>
    <b class="${cap === s.parked.length ? 'full' : ''}">${cap - s.parked.length}칸</b>
  </div>`
}

export function practiceDialog(board: Board, skin: number, choice?: number) {
  const model = practice(board, choice)
  if (!model) return ''
  const { before, after, failed, failure, lane, title, reason, tone } = model
  const { level: l, run } = board
  const review = failed !== undefined
  const original = lane === failed ? failure : undefined
  const action = original && after && review ? `${failed + 1}번 줄 ${after.parks > before.parks ? '대기' : '바로 적재'}` : '다른 줄 비교'
  const heading = failure ? `${failure.turn}수째 · ${action}` : review ? '막히기 전 한 수' : '한 수 연습'
  const outcome = original && original.turn < run.path.length
    ? `<div class="outcome"><b>${run.path.length}수째</b> ${original.outcome}</div>` : ''
  const choices = l.lanes.map((_, i) => {
    const item = front(l, before, i)
    const note = i === failed ? (failure ? '선택' : '직전') : i === run.tip ? '힌트' : l.locks[i] > before.truck ? '잠김' : ''
    const under = l.lanes[i][before.cursor[i] + 1]
    const label = `${note} ${i + 1}번 줄. ${item ? parcelName(item) : '완료'}${under ? ', 아래 ' + parcelName(under) : ''}`
    return `<button type="button" data-act="try:${i}" aria-label="${label}" aria-pressed="${lane === i}"${item ? '' : ' disabled'}>
      <b>${note} ${i + 1}번</b>${item ? piece(item, skin) : '완료'}
      <span class="under">${under ? '아래' + parcelLabel(under.kind, under) : '−'}</span>
    </button>`
  }).join('')
  const controls = failure
    ? `<small>연습 중<span> · 다른 줄도 눌러 보세요.</span></small>
      <div class="pair rewind">${btn('rewind', (run.path.length - failure.turn + 1) + '수 되돌리기', 'aqua')}${btn('close', '닫기')}</div>`
    : `<small><span>다른 줄도 눌러 보세요. </span>저장과 보상은 없어요.</small>
      ${btn('close', review ? '다시 도전 메뉴로' : '게임판으로 돌아가기', 'aqua wide')}`
  return modal(heading, `
    <div class="practice">
      <div class="options" role="group" aria-label="연습할 줄 선택">${choices}</div>
      <div class="forecast" aria-live="polite">
        <div class="snapshot headings"><b></b><b>트럭</b><b>대기 칸</b><b>빈칸</b></div>
        ${snapshot(l, before, skin, failure ? '전' : review ? '직전' : '현재')}
        ${snapshot(l, after ?? before, skin, original ? '후' : '예상')}
        <div class="reason ${tone ?? ''}"><strong>${original ? '이 선택으로 ' : ''}${title}</strong>${reason}</div>
        ${outcome}
      </div>
      ${controls}
    </div>`, false)
}

function tip({ state: s, level: l, run, stop }: Board) {
  if (run.tip !== undefined) return `힌트 · 왼쪽에서 ${run.tip + 1}번째 줄을 누르세요.`
  if (stop) {
    if (isMaster(stop)) return stop.coach(s)
    if (stop === island.stops[0] && !run.path.length)
      return '노란 3번 표는 3번 트럭에만 실어요. 대기 칸에 둘 수 없어요.'
    const due = l.lanes.findIndex((row, i) => row[s.cursor[i]]?.ticket === s.truck + 1)
    if (due !== -1) return `${s.truck + 1}번 트럭이 왔어요! ${due + 1}번 줄의 노란 번호표를 확인하세요.`
    const urgent = soonest(s)
    if (urgent) {
      const when = urgent.left === 1 ? '이번 수에' : '두 수 안에'
      return `${when} ${urgent.name} 트럭이 오도록 ${symbols[l.order[s.truck]]} 트럭을 채우세요.`
    }
    return stop.coach(s)
  }
  if (l.id === 1) {
    if (!run.path.length) return '맨 위 하트를 눌러 보세요. 같은 기호 3개를 실으면 출발해요.'
    if (s.parked.length) return `대기 ${s.parks}회 · 맞는 트럭이 오면 자동으로 실려요.`
    if (s.truck === 0) return `하트 ${3 - s.loaded}개를 더 실으면 트럭이 출발해요.`
    if (s.truck === 1) return '이제 물방울 차례예요. 줄마다 맨 위만 꺼내요.'
  }
  if (l.id === 2 && s.truck === 0 && !s.extra)
    return s.parked.length ? '대기 1회! 물방울 트럭이 오면 자동으로 실려요.'
      : '가운데 물방울을 대기 칸에 보내면 하트가 나와요.'
  if (l.id === 3 && !run.path.length && !s.extra)
    return `대기 칸은 ${l.capacity}칸이에요. 대기 ${l.par}회로 마치면 별 3개예요.`
  if (l.id === 9 && s.truck === 0) return '트럭 1대를 보내면 잠긴 줄이 열려요.'
  if (l.id === 17 && s.truck < 2) return '유리잔 표시가 있는 소포는 대기할 수 없어요.'
  if (l.id === 25 && s.truck <= 1) return '같은 기호의 트럭이 다시 와요. 뒤쪽 순서도 살펴보세요.'
  if (s.parked.length === l.capacity + s.extra) return '대기 칸이 꽉 찼어요. 바로 실을 소포를 찾아요.'
  if (s.parked.length && s.parked.length + 1 === l.capacity + s.extra)
    return '대기 칸이 하나 남았어요. 다음 트럭 순서를 확인하세요.'
  if (s.parked.length) return '대기 중인 소포는 기호가 맞는 트럭에 자동으로 실려요.'
  if (l.id === 0) return `${run.key} · 오늘의 첫 배송에만 보상이 있어요.`
  if (l.id >= 40) return '같은 기호가 여러 줄에 있으면 그 아래 소포도 살펴보세요.'
  return '맨 위 소포를 꺼내세요. 기호가 다르면 잠시 대기해요.'
}

function lane(l: Level, s: State, i: number, master = false) {
  const list = l.lanes[i].slice(s.cursor[i])
  const wait = l.locks[i] - s.truck
  const front = list[0]
  const status = blocked(l, s, i)
  const risk = master ? undefined : warningForMove(l, s, i)
  const send = front?.kind === l.order[s.truck]
  let caption = send ? '▲ 적재' : front?.cold ? '대기 2수' : '대기'
  if (wait > 0) caption = `${icon('lock')}${wait}대`
  else if (!front) caption = '완료'
  else if (status === 'ticket') caption = `${front.ticket}번 전용`
  else if (status === 'fragile') caption = '직송만'
  else if (status === 'full') caption = '가득 참'
  else if (status === 'coldBay') caption = '냉장 찼음'
  else if (status === 'ambientBay') caption = '일반 찼음'
  else if (l.splitParking && !send && !status) caption = front?.cold ? '냉장 2수' : '일반 대기'
  else if (risk) caption = `<b>!</b>${risk.short}`
  const aria =
    `${i + 1}번 줄. ${wait > 0 ? `트럭 ${wait}대 후 열림. ` : status ? blockText[status] : send ? '바로 적재' : '대기'} ` +
    (risk ? risk.detail + ' ' : '') + list.map(parcelName).join(', ')
  return {
    list,
    aria,
    caption,
    style: wait > 0 ? 'locked' : !front ? 'empty' : status ? 'stopped' : risk ? 'risk' : send ? 'send' : 'park',
  }
}

type Guidance = { guideHidden: boolean; reviewing: boolean; lesson?: Lesson }
function coach(board: Board, p: Progress, { guideHidden: hidden, lesson }: Guidance, scene: string) {
  const { level, state, run, dispatch } = board
  const show = !hidden || run.tip !== undefined
  const record = personalBest(p, board)
  const progress = record ? `내 최고 · 별 ${record}개` : `남은 트럭 ${level.order.length - state.truck}대`
  const revisit = show && lesson && !cleanMaster(board) && atTurningPoint(run, lesson)
  const message = dispatch ? weeklyCoach(board, dispatch, show)
    : revisit ? `지난번엔 여기서 ${lesson.lane + 1}번 줄을 눌렀어요. 다른 줄을 살펴보세요.`
    : show ? tip(board) : progress
  const sample = level.id === 1 && show && !revisit ? badge(level.order[state.truck]) : ''
  return `<div class="coach${revisit ? ' revisit' : ''}">${scene || sample}
    <span role="status" class="cue">${message}</span>
    ${dispatch ? '' : btn('practice', run.tip === undefined ? '연습' : '왜요?', 'guide practice-link', run.tip === undefined ? '한 수 연습' : '힌트 이유와 한 수 연습')}
    ${run.tip !== undefined ? '' : btn('guide', hidden ? '안내 보기' : '×', hidden ? 'guide' : 'guide dismiss', hidden ? '안내 보기' : '안내 숨기기')}
  </div>`
}

export function floor(board: Board, p: Progress, guidance: Guidance) {
  const { run, level: l, state: s, stop, dispatch } = board
  const trip = stop && tripFor(stop)
  const numbered = l.lanes.some((row) => row.some((q) => q.ticket))
  const done = s.truck === l.order.length
  const current = done ? s.truck - 1 : s.truck
  const count = done ? 3 : s.loaded
  const target = l.order[current]
  const cap = l.capacity + s.extra
  const rows = Math.max(...l.lanes.map((row) => row.length))
  const order = l.order.slice(s.truck + 1)
  const restored = run.path.length > 0
  const tickets = new Set<number>()
  if (numbered) l.lanes.forEach((row, i) => {
    for (const q of row.slice(s.cursor[i])) if (q.ticket) tickets.add(q.ticket)
  })
  const due = tickets.has(current + 1)
  const truckLabel = numbered
    ? `<span class="truck-no">${current + 1}번 트럭</span>${due ? '<span class="due">표 남음</span>' : ''}`
    : `${current + 1} / ${l.order.length}대`
  const last = done ? '모두 출발' : '마지막 트럭'
  const upcoming = order.map((k, i) => {
    const n = current + i + 2
    const pending = tickets.has(n)
    return {
      html: numbered ? `<span>${badge(k)}<b class="${pending ? 'pending' : ''}">${n}</b></span>` : badge(k),
      name: (numbered ? n + '번 ' : '') + symbols[k] + (pending ? ' 번호표 남음' : ''),
    }
  })
  const free = cap - s.parked.length
  const space = l.splitParking ? '전용 대기' : !free ? '가득 참' : free === 1 && s.parked.length ? '1칸 남음' : '대기 칸'
  const usage = dispatch ? `${s.parked.length} / ${cap}` : `누적 ${s.parks}회`
  const scene = !stop ? '' : numbered || trip === frost ? stamp(stop.stamp, done) : objective(stop.key, s, p.skin.truck)
  const back = dispatch ? round('weekly', 'back', '코스 보기')
    : trip && guidance.reviewing ? round('levels', 'back', '노선도로')
    : trip ? round(trip.id, 'back', trip.place + ' 지도로') : round('home', 'back', '홈으로')
  const title = dispatch ? `주간 ${dispatch.scores.length + 1} / 3` : stop?.title ?? (typeof run.key === 'number' ? run.key + '단계' : label(run.key))
  const theme = dispatch ? 'weekly' : trip ? 'port ' + trip.id + ' ' + stop?.key : ''
  const heading = trip || dispatch ? title : btn('levels', icon('levels') + title, 'map-link', title + ' · 노선도 열기')
  const master = isMaster(stop)
  const tail = !master && !dispatch && !done ? solve(l, s) : null
  const possible = rating(l, { ...s, parks: s.parks + (tail?.parks ?? 0) })
  const goals = dispatch
    ? `<b>대기 ${s.parks}/${l.par}</b><b>줄 변경 ${laneChanges(run.path)}/${dispatch.leg.target}</b>`
    : master ? `<b>목표 ${l.par}회</b><span class="master-run${cleanMaster(board) ? " eligible" : ""}">${cleanMaster(board) ? "무도구 도전" : "연습 중"}</span>` : `<span class="potential">최대 ${stars(possible)}</span><b>목표 ${l.par}회</b>`
  return `<section class="game ${theme}${numbered ? ' numbered' : ''} ${done ? 'complete' : ''}">
    <header>${back}${speaker()}<h2>${heading}</h2>${round('help', 'help', '배송 방법')}${round('restart', 'reset', '처음부터 다시')}</header>
    <div class="manifest">
      <div class="road">${truck(target, p.skin.truck, count)}<b>${truckLabel}</b></div>
      <div class="cargo">
        <div class="target" aria-live="polite">${badge(target)}<strong>${symbols[target]}</strong> <b>${count} / 3</b></div>
        <div class="order" role="img" aria-label="${order.length ? '다음 트럭 ' + upcoming.map((t) => t.name).join(', ') : last}">
          ${order.length ? '다음 ' + upcoming.map((t) => t.html).join('') : last}</div>
      </div>
    </div>
    <div class="parking">
      <b role="img" aria-label="대기 칸 ${free}개 남음, ${usage}"><span class="${free ? '' : 'full'}">${space}</span><small>${usage}</small></b>
      <span class="slots">
      ${Array.from({ length: cap }, (_, i) => bay(l, s, i, p.skin.box)).join('')}</span>
      <div class="par">${goals}</div>
    </div>
    <div class="belts" role="group" aria-label="컨베이어 · 숫자 키 1부터 ${l.lanes.length}까지로 선택" style="--rows:${rows}">${l.lanes
      .map((_, i) => {
        const { list, aria, caption, style } = lane(l, s, i, master)
        const last = dispatch && i === run.path.at(-1)
        return btn(
          `lane:${i}`,
          `<span class="cap">${run.tip === i ? icon('hint') + '여기' : caption}</span>
        <span class="belt">${list.map((q) => piece(q, p.skin.box)).join('')}</span>
        <span class="axle">${last ? '직전 ' : ''}${i + 1}</span>`,
          `lane ${style} ${run.tip === i ? 'lit' : ''}${last ? ' last' : ''}`,
          (last ? '직전 선택. ' : '') + aria,
          !list.length,
        )
      })
      .join('')}</div>
    ${done ? '<div class="coach">마지막 트럭이 출발했어요!</div>' : coach(board, p, guidance, scene)}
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
  const analyze = isMaster(stop) && masterFailed(l, s)
  const review = btn('practice', icon('help') + (analyze ? '어디서 막혔을까? · 연습' : '막히기 전 한 수 비교'), 'review-move')
  if (stop) {
    const trip = tripFor(stop)
    const missed = missedTicket(l, s)
    const reason = analyze ? masterBlock(l, s) : missed
      ? `${missed.ticket}번 소포를 남겨 두고 트럭이 떠났어요. 번호표가 붙은 소포를 먼저 실어 보세요.`
      : trip === frost || isExpert(trip) ? coldLoss(l, s)
      : trip === island && s.parked.length === l.capacity
        ? '대기 칸이 꽉 찼어요. 한 수 되돌려서 다른 줄을 골라 보세요.'
        : stop.coach(s)
    return resultModal(
      '배송이 막혔어요',
      `${review}
      <p>${stop.title} · ${reason}</p>`,
      `${btn('undo', icon('undo') + '무료로 한 수 되돌리기', 'primary wide')}
      ${btn('retry', '무료로 다시 도전', 'wide')}
      ${btn(trip.id, trip.place + ' 지도로', 'plain wide')}`,
    )
  }
  const rescue = !s.extra && p.tools.slot > 0 && solve(l, { ...s, extra: 1 })
  return resultModal(
    '배송이 막혔어요',
    `${review}
    <p>남은 순서로는 모두 실을 수 없어요.<br>${s.parked.length === l.capacity + s.extra ? '다음 트럭이 쓸 대기 칸을 남겨 보세요.' : '잠금과 직송 소포의 위치를 살펴보세요.'}</p>`,
    `${btn('retry', '무료로 다시 도전', 'primary wide')}
    ${p.tools.undo ? btn('undo', `${icon('undo')}한 수 되돌리기 · ${p.tools.undo}개`, 'wide') : ''}
    ${rescue ? btn('slot', `${icon('slot')}임시 칸 열기 · ${p.tools.slot}개`, 'wide') : ''}
    ${btn('home', '홈으로', 'plain wide')}`,
  )
}
function comparison(board: Board, previous: number, pivot?: Lesson) {
  const { level, state } = board
  const now = rating(level, state)
  const record = !previous ? '' : now > previous ? `최고 기록 경신! 별 ${previous}개 → ${now}개`
    : `내 최고 별 ${previous}개 · 이번 판 별 ${now}개`
  const lesson = state.extra ? '임시 칸 없이 목표를 맞추면 별 3개예요.'
    : pivot ? `대기 ${state.parks - level.par}회 줄이기 · ${pivot.prefix.length + 1}번째에 ${pivot.lane + 1}번 줄 대신 다른 줄을 골라 보세요.` : ''
  return record || lesson ? `<div class="comparison">${record ? `<b>${record}</b>` : ''}${lesson}</div>` : ''
}

export function win(board: Board, r: Reward, previous: number, reviewing: boolean, lesson?: Lesson) {
  const { level: l, state: s, run } = board
  const reviewLink = btn('levels', '노선도로 돌아가기', 'primary wide')
  if (board.stop) {
    const stop = board.stop
    const trip = tripFor(stop)
    const next = trip.stops[trip.stops.indexOf(stop) + 1]
    const prize = previous ? '이미 받은 도장이에요.' : stop.stamp + ' 도장' + (isExpert(trip) ? '' : rewards(r))
    return resultModal(
      next ? stop.title + ' 성공!' : trip.title + ' 배송 완료!',
      `<div class="stamp-prize">${stamp(stop.stamp, true)}
        <div>${stars(rating(l, s))}<br>대기 ${s.parks}회 / 목표 ${l.par}회</div>
      </div>
      ${previous ? '' : `<p>${stop.result}</p>`}
      ${comparison(board, previous, lesson)}
      ${isMaster(stop) ? `<p class="master-result${masterPerfect(board) ? " earned" : ""}">${masterPerfect(board)
        ? "★ 무도구 메달 달성! 목표 대기를 정확히 지켰어요."
        : cleanMaster(board) ? "무도구 메달은 목표 대기 횟수를 맞춰야 해요."
          : "연습 완료 · 새 판에서 도구 없이 별 3개를 얻으면 무도구 메달!"}</p>` : ''}`,
      `<div class="bounty">${prize}</div>
      ${reviewing ? reviewLink : next ? btn('stop:' + next.key, icon('play') + next.title, 'primary wide') : btn(trip.id, trip.place + ' 도장 모아 보기', 'primary wide')}
      <div class="pair">${btn('retry', '다시 도전')}${next ? btn(trip.id, trip.place + ' 지도') : btn('home', '홈으로')}</div>`,
    )
  }
  const unlocked = !previous && trips.find((trip) => trip.opensAfter === run.key)
  const more = typeof run.key === 'number' && run.key < 48
  return resultModal(
    l.id === 48 ? '기본 노선 배송 완료!' : '배송 완료!',
    `
    <div class="prize">${stars(rating(l, s))}</div>
    <h3>${label(run.key)} · 트럭 ${s.truck}대</h3>
    <p>대기 ${s.parks}회 / 목표 ${l.par}회${s.extra ? ' · 임시 칸 사용' : ''}</p>
    ${comparison(board, previous, lesson)}`,
    `<div class="bounty">${Object.keys(r).length ? rewards(r) : '오늘의 보상을 이미 받았어요.'}</div>
    ${reviewing ? reviewLink : more ? btn('next', `${icon('play')}${l.id + 1}단계로`, 'primary wide') : btn('levels', l.id === 48 ? '다음 배송 찾기' : '노선도로', 'primary wide')}
    ${unlocked ? btn(unlocked.id, unlocked.title + ' 도전하기', 'wide aqua') : ''}
    <div class="pair">${btn('retry', '다시 도전')}${btn('home', '홈으로')}</div>`,
  )
}
