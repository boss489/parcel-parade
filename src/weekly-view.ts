import { badge, icon, symbols } from './art.ts'
import { btn, modal, resultModal, rewards, round } from './lobby.ts'
import type { Progress } from './progress.ts'
import { solve } from './puzzle.ts'
import type { Board } from './run.ts'
import {
  changeCost, firstPrize, monday, parkCost, score, series, total, weeklyBoard,
  type Dispatch, type Result, type Score,
} from './weekly.ts'

const rule = `목표 초과 1회당 대기는 ${parkCost}점, 줄 변경은 ${changeCost}점씩 깎여요.`
const sum = (scores: Score[]) => total(scores.map((s) => s.points))
function dates(week: string) {
  const end = new Date(week)
  end.setUTCDate(end.getUTCDate() + 6)
  return week.replaceAll('-', '.') + ' – ' + end.toISOString().slice(5, 10).replace('-', '.')
}

function archive(p: Progress, week: string, current: string) {
  if (week !== current) return btn('weekly', '이번 주 배송 보기', 'wide aqua')
  const history = Object.keys(p.weekly ?? {}).filter((id) => id !== current).sort().reverse()
  if (!history.length) return ''
  return '<h3>지난 배송</h3>' + history.map((id) => {
    const record = p.weekly![id]
    const label = record.attempt ? '이어하기' : total(record.best) + '점'
    const badge = record.solo ? '<span role="img" aria-label="만점 배지">' + icon('medal') + '</span>' : ''
    return btn('archive:' + id, badge + dates(id) + ' · ' + label, 'wide')
  }).join('')
}

export function weeklyPage(p: Progress, week: string, fromMap: boolean) {
  const current = monday()
  const saved = weeklyBoard(p, week)
  const scores = saved?.dispatch?.scores ?? []
  const record = p.weekly?.[week]
  const best = record?.best
  const challenge = record?.solo ? '힌트 없이 3,000점 · 만점 배지 획득'
    : saved?.dispatch?.attempt.assisted ? '세 판을 다시 시작하면 만점 배지에 도전할 수 있어요.'
    : '세 판 모두 힌트 없이 만점이면 배지를 받아요.'
  const action = saved ? `${scores.length + 1}구간 이어하기` : best ? '세 판 다시 도전' : '첫 구간 출발'
  const cards = series(week).map(({ title, level: l, target }, i) => {
    const points = scores[i]?.points
    const flags = [
      l.lanes.some((row) => row.some((q) => q.ticket)) && '번호표',
      l.lanes.some((row) => row.some((q) => q.fragile)) && '유리',
      l.locks.some(Boolean) && '잠금',
    ].filter(Boolean)
    const label = points ? points + '점' : flags.join(' · ') || `대기 ${l.capacity}칸`
    return `<li class="${points ? 'cleared' : i === scores.length ? 'enroute' : ''}">
      <strong>${i + 1}</strong><div>
        <b>${title}</b><small>${label}</small>
        <div class="convoy">
          <span role="img" aria-label="트럭 순서 ${l.order.map((k) => symbols[k]).join(', ')}">${l.order.map(badge).join('')}</span>
          ${best ? `<span>기록 ${best[i]}점</span>` : ''}
        </div>
        <div class="goals">목표 · 대기 ${l.par}회 / 줄 변경 ${target}회</div>
      </div></li>`
  }).join('')
  return `<section class="page weekly"><header>
    ${week !== current ? round('weekly', 'back', '이번 주로') : fromMap ? round('levels', 'back', '노선도로') : round('home', 'back', '홈으로')}
    <h2>${week === current ? '주간 배송' : '지난 배송'}</h2>${round('help', 'help', '주간 배송 방법')}
    </header>
    <div class="scroll">
      <div class="week-banner">${icon('cup')}<div>${dates(week)}
        <strong>${best ? '개인 최고 ' + total(best) + '점' : '세 구간 합계 3,000점 도전'}</strong>
      </div></div>
      <ol class="itinerary">${cards}</ol>
      <div class="weekly-rule">같은 줄에서 연달아 꺼내 보세요.<br>${rule}</div>
      ${btn('dispatch:' + week, icon('play') + action, 'primary wide')}
      <div class="weekly-prize">${best ? '첫 완주 보상 수령 완료' : '첫 완주 ' + rewards(firstPrize)}
      ${scores.length ? ' · 현재 ' + sum(scores) + '점' : ' · 무료 재도전'}</div>
      ${scores.length ? btn('resetSeries:' + week, '첫 구간부터 다시 시작', 'wide') : ''}
      <div class="medal${record?.solo ? ' earned' : ''}">${icon('medal')}${challenge}</div>
      <p class="note">기기 시간으로 월요일마다 코스가 바뀌어요.<br>시작한 코스는 언제든 이어서 할 수 있어요.</p>
      ${archive(p, week, current)}
    </div></section>`
}

export function weeklyHelp() {
  return modal('주간 배송 방법', `<div class="manual">
    <p>줄을 누르면 맨 위 소포가 나와요. 기호가 같으면 트럭에 싣고, 다르면 대기 칸에 둬요. 세 개를 실으면 트럭이 떠나요.</p>
    <p><b>같은 줄을 이어서 누르세요.</b><br>1 → 1 → 2번 줄을 누르면 줄 변경은 한 번이에요. 첫 선택과 자동 적재는 세지 않아요.</p>
    <p>한 구간은 1,000점으로 시작해요. ${rule} 화면에 지금부터 받을 수 있는 최고 점수가 나와요.</p>
    <p>유리와 번호표는 대기할 수 없어요. 번호표는 트럭 번호까지 맞춰 주세요. 잠긴 줄은 표시된 대수만큼 트럭을 보내면 열려요.</p>
    <p>힌트와 되돌리기는 무료예요. 힌트를 써도 점수와 코인은 같아요. 세 판을 힌트 없이 3,000점으로 마치면 만점 배지를 받아요.</p>
  </div>`)
}

export function weeklyCoach({ run, state, level }: Board, { leg }: Dispatch, show: boolean) {
  const last = run.path.at(-1)
  const tail = solve(level, state, { last })
  if (!tail) return '한 수 되돌려 다른 줄을 골라 보세요.'
  const potential = score(leg, state.parks + tail.parks, [...run.path, ...tail.path])
  const due = level.lanes.findIndex((row, i) => row[state.cursor[i]]?.ticket === state.truck + 1)
  const ticket = level.lanes.some((row) => row.some((q) => q.ticket))
  const tip = run.tip !== undefined ? `힌트 · ${run.tip + 1}번 줄을 누르세요.`
    : due >= 0 ? `${due + 1}번 줄에 이번 트럭 번호표가 있어요.`
    : last === undefined && ticket ? '노란 표는 같은 번호 트럭에만 실어요.'
    : last === undefined ? '같은 줄을 이어서 누르면 줄 변경은 0회예요.'
    : potential.points < 1000 ? `예상 대기 ${potential.parks}회 · 줄 변경 ${potential.changes}회`
    : `직전 선택 · ${last + 1}번 줄`
  return `<b>이 구간 최대 ${potential.points}점</b>${show ? `<span>${tip}</span>` : ''}`
}

export function weeklyLoss() {
  return resultModal('배송이 막혔어요', '<p>이번 구간을 다시 풀어도 앞 구간의 점수는 그대로예요.</p>',
    `${btn('undo', icon('undo') + '무료로 한 수 되돌리기', 'primary wide')}
    ${btn('retry', '이번 구간 다시 도전', 'wide')}
    ${btn('weekly', '코스 보기', 'plain wide')}`)
}

export function weeklyResult({ scores, previous, first, medal }: Result) {
  const points = sum(scores)
  const done = scores.length === 3
  const record = !previous ? '첫 완주!' : points > previous ? `최고 기록 경신! +${points - previous}점` : `개인 최고 ${previous}점`
  const loss = (n: number) => n ? `<small>−${n}점</small>` : '<small class="met">달성</small>'
  const rows = scores.map((s, i) =>
    `<tr><th>${i + 1}</th><td>${s.parks}회${loss(s.parkLoss)}</td>
    <td>${s.changes}회${loss(s.changeLoss)}</td><td>${s.points}점</td></tr>`,
  ).join('')
  return resultModal(done ? '주간 배송 완료!' : scores.length + '구간 완료!', `
    <div class="weekly-sum">${icon('cup')}${points} / ${scores.length * 1000}점</div>
    <table class="breakdown"><thead><tr><th>구간</th><th>대기</th><th>줄 변경</th><th>점수</th></tr></thead>
    <tbody>${rows}</tbody></table>`, `
    ${done ? `<div class="bounty">${record} ${first ? rewards(firstPrize) : ''}</div>` : `<p>${rule}</p>`}
    ${medal ? `<div class="medal earned">${icon('medal')}힌트 없이 3,000점 · 만점 배지 획득</div>` : ''}
    ${done ? btn('again', '세 판 다시 도전', 'primary wide') : btn('continueLeg', icon('play') + (scores.length + 1) + '구간 출발', 'primary wide')}
    <div class="pair">${btn('weekly', '코스 보기')}${btn('home', '홈으로')}</div>`)
}
