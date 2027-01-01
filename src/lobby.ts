import { labyrinth } from './master-art.ts'
import { nightSky } from './observatory-art.ts'
import { warehouse } from './frost-art.ts'
import { atlas, districts, type Destination } from './atlas.ts'
import { skyline } from './route-art.ts'
import { monday, total as weeklyTotal } from './weekly.ts'
import { masterFailed, solve } from './puzzle.ts'
import { available, best, checkpoint, cleanMaster, expertGoal, masteryCount, mastered, allTrips, frost, harbor, isExpert, isMaster, island, master, observatory, tripFor, type Stop, type Trip } from './trips.ts'
import { harborScene, stamp } from './harbor-art.ts'
import { islandScene, points } from './island-art.ts'
import { sound } from './sound.ts'
import { icon, stars, parcel, truck, logo, sky, badge, symbols } from './art.ts'
import { hero } from './hero.ts'
import { label, today, type Board } from './run.ts'
import {
  missions,
  items,
  packs,
  adReward,
  hubCost,
  type Progress,
  type Reward,
} from './progress.ts'

const words: Record<string, string> = {
  coins: '코인',
  gems: '보석',
  hint: '힌트',
  undo: '되돌리기',
  slot: '임시 칸',
  star: '별',
}
export const btn = (act: string, body: string, cls = '', aria = '', disabled = false) =>
  `<button type="button" data-act="${act}" class="${cls}"${aria ? ` aria-label="${aria}"` : ''}${disabled ? ' disabled' : ''}>${body}</button>`
export const round = (act: string, id: string, name: string) => btn(act, icon(id), 'round', name)
export const speaker = () =>
  round('sound', sound.enabled ? 'speaker' : 'muted', sound.enabled ? '게임 소리 끄기' : '게임 소리 켜기')
export const token = (id: string, n: number) =>
  `<span class="token" role="img" aria-label="${words[id]} ${n}">${icon(id)}${n.toLocaleString('ko-KR')}</span>`
export const rewards = (r: Reward) =>
  `<span class="rewards">${Object.entries(r)
    .map(([id, n]) => token(id, n))
    .join('')}</span>`
const wallet = (p: Progress) => `<div class="wallet">${token('coins', p.coins)}${token('gems', p.gems)}</div>`
const scene = (p: Progress) => hero(p.skin.truck, p.skin.box, p.skin.workshop, p.hub - 1)
const nav = { levels: '노선도', missions: '미션', hub: '허브', shop: '상점' }
function tripEntry(p: Progress, trip: Trip) {
  const { stops, id, title, opensAfter } = trip
  const collected = stops.filter((s) => best(p, s)).length
  const status = !available(p, trip, stops[0])
    ? `${opensAfter}단계 완료 후`
    : stops.some((s) => checkpoint(p, s))
      ? '이어하기'
      : `도장 ${collected}/${stops.length}`
  return btn(
    id,
    `<span>${stamp(stops.at(-1)!.stamp, collected === stops.length)}${title}</span><small>${status}</small>`,
    'port-entry ' + id + '-entry',
    `${title}, ${status}`,
  )
}

function weeklyEntry(p: Progress) {
  const record = p.weekly?.[monday()]
  const status = record?.attempt ? '이어하기' : record?.best ? weeklyTotal(record.best) + '점' : '세 판 도전'
  return btn('weekly', `<span>${icon('cup')}주간 배송</span><small>${status}</small>`, 'weekly-entry')
}

export function lobby(p: Progress) {
  const { active, cleared, count, next } = atlas(p)
  const ready = missions(p).some((m) => !m.claimed && m.count >= m.goal)
  const done = p.daily[today()]
  const launch = active || next?.resume ? '이어하기' : !next ? '주간 배송' : next.score ? '별 모으기' : '배송 시작'
  const destination = active ? label(active.key) : next?.name ?? `${count}곳 완료`
  return `<section class="home">
    <header>${wallet(p)}${speaker()}${round('settings', 'settings', '설정')}</header>
    <div class="poster">
      <h1 aria-label="PARCEL PARADE 소포 행진곡">${logo()}<span>소포 행진곡</span></h1>
      ${scene(p)}
    </div>
    <div class="dock">
      ${btn('start', `${icon('play')}<b>${launch}</b><small>${destination}</small>`, 'primary launch')}
      <div class="specials">
        ${btn('daily', `<span>${icon('day')}오늘의 배송</span>${done ? stars(done) : rewards({ coins: 60, gems: 6 })}`, 'today')}
        ${weeklyEntry(p)}
        ${tripEntry(p, island)}
        ${tripEntry(p, harbor)}
      </div>
      <nav>${Object.entries(nav)
        .map(([k, v]) =>
          btn(k, `${icon(k)}${v}${k === 'levels' ? `<small class="nav-count">${cleared}/${count}</small>` : ''}${k === 'missions' && ready ? '<i aria-label="받을 보상 있음">!</i>' : ''}`),
        )
        .join('')}</nav>
    </div></section>`
}
export type Tab = 'tools' | 'skins' | 'mock'
export type Page = 'home' | 'game' | 'weekly' | 'settings' | Trip['id'] | keyof typeof nav

function islandChart(p: Progress, collected: number, perfect: boolean, locked: boolean) {
  const shortcuts = island.stops.map((stop, i) => {
    const [x, y] = points[i]
    const open = available(p, island, stop)
    const label = `${i + 1}. ${stop.title} ${!open ? '잠김' : checkpoint(p, stop) ? '이어하기' : '도전'}`
    return `<span style="left:${x / 360 * 100}%;top:${(y - 10) / 138 * 100}%">
      ${btn('pin:' + stop.key, '', 'pin', label, !open)}
    </span>`
  })
  const art = islandScene(island.stops.map((s) => s.stamp), collected, perfect, !locked)
  return `<div class="island-chart">${art}${shortcuts.join('')}</div>`
}

function resumeLabel(board: Board | null) {
  if (!board) return ''
  if (isMaster(board.stop) ? masterFailed(board.level, board.state) : !solve(board.level, board.state))
    return '막힌 판 보기'
  return `이어하기 · ${board.run.path.length}수`
}

function expertShortcut(p: Progress, trip: Trip) {
  const next = expertGoal(p, trip)
  if (!next) return ''
  const { stop, goal } = next
  const saved = checkpoint(p, stop)
  const resume = resumeLabel(saved)
  const label = saved && best(p, stop) === 3 && !cleanMaster(saved) ? '연습 중' : goal
  const title = `${trip.stops.indexOf(stop) + 1}. ${stop.title}`
  return `<div class="expert-next">
    ${btn('pin:' + stop.key, `${icon('play')}<span><small>${label}${resume ? ' · ' + resume : ''}</small>${title}</span>`, 'primary')}
    ${btn('tactics', '작전 팁', 'aqua', title + ' 작전 팁')}
  </div>`
}

// Both guides use the printed manifest only, never the player's moves.
function ruleExamples(stop: Stop) {
  const parcels = stop.level.lanes.flat()
  const number = Math.min(...parcels.map(q => q.ticket ?? Infinity))
  const tickets = parcels.filter(q => q.ticket === number)
  const cold = parcels.find(q => q.cold)!
  return { parcels, number, tickets, ticket: tickets[0], cold }
}

function tacticCards(stop: Stop, skin: number) {
  const { locks, splitParking } = stop.level
  const { parcels, number, tickets, ticket, cold } = ruleExamples(stop)
  const ordinary = parcels.find(q => !q.ticket && !q.cold && !q.fragile)!
  const glass = parcels.find(q => q.fragile && q.kind === ticket.kind)
  const card = (image: string, title: string, text: string) =>
    `<p class="ticket-rule">${image}<b>${title}</b><br>${text}</p>`
  const first = splitParking
    ? card(parcel(ordinary.kind, skin), '일반 한 칸, 냉장 한 칸',
        '일반 칸이 차면 냉장 칸이 비어도 일반 소포를 더 둘 수 없어요. 트럭에 바로 실으면 대기 칸을 쓰지 않아요.')
    : card(parcel(ticket.kind, skin, ticket), `${number}번 트럭에 ${tickets.length}칸 남기기`,
        `노란 ${number}번 표는 이 트럭에만 실어요. 표 없는 ${symbols[ticket.kind]} 소포는 ${3 - tickets.length}개까지 실을 수 있어요.`)
  const second = locks.some(Boolean) && isMaster(stop)
    ? card(icon('lock'), '잠금이 풀리는 순간',
        '자물쇠 숫자는 더 보내야 할 트럭 수예요. 줄이 열릴 때 맨 앞 소포를 둘 자리가 있을까요?')
    : glass && (stop.key === 'sky-ring' || stop.key === 'maze-core')
      ? card(parcel(glass.kind, skin, glass), '유리 소포는 직송만',
          '유리잔 표시가 있으면 대기할 수 없어요. 그 아래 소포는 어떤 트럭이 와야 꺼낼 수 있을까요?')
      : card(parcel(cold.kind, skin, cold), '눈꽃 소포를 꺼낼 때',
          '대기시킨 뒤 두 수 안에 실어야 해요. 지금 트럭이 텅 비었다면 다음 트럭은 빨라도 세 수 뒤에 와요.')
  return first + second
}

export function tactics(p: Progress, trip: Trip) {
  const next = expertGoal(p, trip)
  if (!next) return ''
  const { stop } = next
  const { par } = stop.level
  const saved = checkpoint(p, stop)
  const note = trip !== master ? `대기 ${par}회면 별 3개예요.`
    : saved && !cleanMaster(saved) ? '저장된 판은 연습 중이에요. 무도구 메달은 새 판에서 도전하세요.'
    : `작전 팁은 메달에 영향을 주지 않아요.<br>힌트·되돌리기·연습 없이 대기 ${par}회 도전!`
  return modal(stop.title + ' 작전 팁', `
    <div class="manual tactics">${tacticCards(stop, p.skin.box)}</div>
    <p class="tactics-note">${note}</p>
    <div class="pair">${btn('close', '닫기')}${btn('stop:' + stop.key, resumeLabel(saved) || '시작하기', 'primary')}</div>`, false)
}

function tripMap(p: Progress, trip: Trip) {
  const { stops, opensAfter } = trip
  const collected = stops.filter((s) => best(p, s)).length
  const locked = !available(p, trip, stops[0])
  const totalStars = stops.reduce((sum, s) => sum + best(p, s), 0)
  const perfect = totalStars === stops.length * 3
  const medals = trip === master ? masteryCount(p) : 0
  const expert = isExpert(trip)
  const scene = trip === master ? labyrinth(stops.map((s) => best(p, s)))
    : expert ? nightSky(stops.map((s) => best(p, s)))
    : trip === frost ? warehouse(stops.map((s) => s.stamp), collected, perfect)
    : trip === island
      ? islandChart(p, collected, perfect, locked)
      : harborScene(collected, p.skin.truck)
  const status = trip === master ? [
    '미궁에서는 위험을 미리 알려 주지 않아요.',
    '첫 트럭에 실을 번호표가 두 장이에요.',
    '중앙 관제실을 지나면 심층 구역이에요.',
    '대기 칸은 둘, 트럭을 보내면 줄이 열려요.',
    '기호가 같아도 아래 소포까지 살펴보세요.',
    '일반 칸과 냉장 칸은 바꿔 쓸 수 없어요.',
    '전용 칸 두 개와 잠긴 줄을 함께 살펴보세요.',
    perfect ? `별 ${stops.length * 3}개 완성! ${medals === stops.length ? "무도구 메달까지 모두 정복했어요!" : "무도구 메달에 도전하세요."}` : '미궁을 통과했어요. 놓친 별을 모아 보세요.',
  ] : expert ? [
    '번호표와 냉장 소포를 함께 보내세요. 별 9개를 모으면 혜성이 나타나요.',
    '망원경을 설치했어요. 이번에는 고리 행성을 찾아보세요.',
    '고리 행성을 찾았어요! 이제 마지막 두 트럭을 함께 보내세요.',
    perfect ? '별 9개를 다 모았어요! 망원경에 혜성이 잡혔어요.' : '도장 세 개를 모았어요! 놓친 별을 모아 혜성을 찾아보세요.',
  ] : trip === frost ? [
    '눈꽃 소포를 대기시키면 다음 두 수 안에 실어야 해요. 생각하는 동안에는 녹지 않아요.',
    '눈꽃마다 남은 수가 달라요. 대기 칸의 숫자를 보세요.',
    '소포를 꺼낼 때만 한 수씩 줄어요. 잠긴 줄을 눌러도 괜찮아요.',
    '마지막 두 트럭을 한 번에 보내면 창고에 불이 다 켜져요.',
    perfect ? '별 12개를 모으니 창고 위로 오로라가 펼쳐졌어요!' : '창고 네 곳에 불이 켜졌어요! 별 12개를 모아 오로라를 밝혀 보세요.',
  ] : trip === island ? [
    locked ? '번호표가 붙은 소포는 같은 번호의 트럭에만 실어요.' : '지도에서 소라 해변을 눌러 출발하세요.',
    '소라 해변을 떠나 야자 숲으로 가요.',
    '산호 공방에 유리 소포를 배달해 주세요.',
    '풍차 언덕으로 가는 길을 열어 주세요.',
    '마지막 섬에 편지를 전해 주세요!',
    perfect ? '별 15개를 모두 모으니 무지개가 떴어요!' : '도장 다섯 개 완성! 별 15개를 모으면 무지개가 떠요.',
  ] : [
    '방파제에 하트 트럭이 갇혔어요!',
    '트럭이 공방에 도착했어요. 유리를 실어 주세요.',
    '등대가 켜졌어요. 이제 배를 띄울 차례예요.',
    '배가 떠났어요! 항구 도장을 모두 모았어요.',
  ]
  return `<div class="port-chart">
    <div class="postcard">${scene}
      <p role="status">${status[collected]}</p>
      ${expertShortcut(p, trip)}
    </div>
    <div class="summary${trip === master ? ' master-summary' : ''}">${trip.place} 도장 ${collected} / ${stops.length}<span>${token('star', totalStars)} / ${stops.length * 3}</span>
      ${trip === master ? `<b class="master-medals" aria-label="무도구 메달 ${medals}/${stops.length}">메달 ${medals}/${stops.length}</b>` : ''}</div>
    ${locked ? btn('levels', `${icon('lock')}스테이지 ${opensAfter}까지 완료하기`, 'primary wide') : ''}
    ${stops
      .map((stop, i) => {
        const open = available(p, trip, stop)
        const score = best(p, stop)
        const action = open ? resumeLabel(checkpoint(p, stop)) || (score ? '다시 도전' : '도전')
          : locked ? '잠김' : `${i}번 완료 후`
        const label = `${i + 1}. ${stop.title}`
        const goal = `목표 대기 ${stop.level.par}회`
        const detail = score ? `${stop.stamp} 도장 획득, 별 ${score}개`
          : expert ? goal : `첫 보상 ${stop.reward.coins}코인` + (stop.reward.gems ? `, 보석 ${stop.reward.gems}개` : '')
        return btn(
          'stop:' + stop.key,
          `${stamp(stop.stamp, !!score)}
        <span class="brief"><b>${label}${mastered(p, stop) ? ' <span class="master-badge" aria-label="무도구 메달 획득">★</span>' : ''}</b><small>${stop.mission}</small>
          <span class="ticket">${score ? stars(score) : expert ? goal : rewards(stop.reward)}<strong>${open ? '' : icon('lock')}${action}</strong></span>
        </span>`,
          'port-stop' + (open && !score ? ' current' : ''),
          `${label}. ${stop.mission} ${detail}. ${mastered(p, stop) ? "무도구 메달 획득. " : ""}${action}`,
          !open,
        )
      })
      .join('')}
    <p class="note">${trip === master ? '무도구 메달: 힌트·되돌리기·한 수 연습 없이 목표 대기 달성. ' : ''}힌트와 되돌리기는 무료예요. ${expert ? '판마다 따로 저장해요. 도장과 별만 모으며 노선도 별점은 그대로예요.' : (trip === harbor ? '부두' : trip.place) + '마다 따로 저장되고 첫 배송에만 도장과 보상을 받아요.'}</p>
  </div>`
}

function district(places: Destination[], index: number) {
  const [title, lesson] = districts[index]
  const starsEarned = places.reduce((sum, d) => sum + d.score, 0)
  return `<section class="district zone-${index}">
    <div class="panorama">
      <h3>${title}</h3>
      <small>${lesson}</small>
      <b>${icon('star')}${starsEarned}/24</b>
      ${skyline(index)}
    </div>
    <div class="map">${places.map(({ action, score, open, resume, name }, i) => {
      const num = index * 8 + i + 1
      const caption = resume ? '진행 중' : !open ? '잠김' : score ? '최고 별 ' + score + '개' : '다음 배송'
      const marker = !open ? icon('lock') : resume ? '진행 중' : score ? stars(score) : '출발'
      return btn(action, `${num}<small>${marker}</small>`, open && (resume || !score) ? 'primary' : '',
        `${title} ${name}, ${caption}${resume && score ? ', 최고 별 ' + score + '개' : ''}`, !open)
    }).join('')}</div>
  </section>`
}

function reviewRow(place: Destination) {
  const { action, name, route, par, score, resume } = place
  return btn(action,
    `<span><b>${name} · ${route}</b><small>${resume ? '이어하기' : '별 3개 목표'} · 대기 ${par}회</small></span>
    ${stars(score)}${icon('play')}`, 'review-row',
    `${name} ${route}, 내 최고 별 ${score}개, 목표 대기 ${par}회, ${resume ? '이어하기' : '다시 도전'}`)
}

function stageMap(p: Progress, reviewing: boolean) {
  const { campaign, cleared, count, stars, next, review } = atlas(p)
  const skyStars = observatory.stops.reduce((sum, s) => sum + best(p, s), 0)
  const skyAction = observatory.stops.some((s) => checkpoint(p, s)) ? '이어하기'
    : observatory.stops.every((s) => best(p, s)) ? '다시 도전' : '무료 3판'
  const masterStars = master.stops.reduce((sum, s) => sum + best(p, s), 0)
  const medals = masteryCount(p)
  const masterAction = master.stops.some((s) => checkpoint(p, s)) ? '이어하기'
    : master.stops.every((s) => best(p, s)) ? '다시 도전' : `무료 ${master.stops.length}판`
  const filter = reviewing && review.length > 0
  const launch = next
    ? `<span><small>${next.route}</small><b>${next.name}</b></span><strong>${next.resume ? '이어하기' : next.score ? '별 모으기' : '다음 배송'}</strong>`
    : `<b>별 ${stars}개 완성!</b><strong>주간 배송</strong>`
  const toggle = review.length ? btn('review', filter ? '전체 노선' : `별 더 모으기 · ${review.length}곳`, 'filter') : ''
  return `<section class="page atlas">
    <header>${round('home', 'back', '홈으로')}<h2>노선도</h2>
      <div class="mileage" role="img" aria-label="배송 ${count}곳 중 ${cleared}곳 완료, 별 ${count * 3}개 중 ${stars}개">${cleared} / ${count}곳<span>${icon('star')}${stars} / ${count * 3}</span></div>
    </header>
    <div class="scroll">
      ${filter ? '' : `<div class="connections">
        ${btn('recommend', icon('play') + launch, 'primary recommend')}
        <div class="specials">${tripEntry(p, island)}${tripEntry(p, harbor)}${tripEntry(p, frost)}${weeklyEntry(p)}
          ${btn('observatory', `<span>${stamp('혜성', skyStars === 9)}별빛 관측소</span><small>고급 · ${skyAction} · 별 ${skyStars}/9</small>`, 'port-entry sky-entry')}
          ${btn('master', `<span>${stamp('관제탑', masterStars === master.stops.length * 3)}미궁 물류센터</span><small>${masterAction === '이어하기' ? '이어하기' : masterStars === master.stops.length * 3 ? '메달 ' + medals + '/' + master.stops.length : '마스터'} · 별 ${masterStars}/${master.stops.length * 3}</small>`, 'port-entry maze-entry', `미궁 물류센터, 마스터 ${masterAction}, 별 ${masterStars}/${master.stops.length * 3}, 무도구 메달 ${medals}/${master.stops.length}`)}
        </div>
      </div>`}
      <div class="map-label"><h3>${filter ? '놓친 별 ' + review.reduce((n, d) => n + 3 - d.score, 0) + '개' : '기본 노선'}</h3>${toggle}</div>
      ${filter ? `<p>내 최고 별점이에요. 임시 칸 없이 대기 목표를 맞추면 별 3개를 받아요.</p>${review.map(reviewRow).join('')}`
        : `<div class="districts">${districts.map((_, i) => district(campaign.slice(i * 8, i * 8 + 8), i)).join('')}</div>`}
    </div>
  </section>`
}
function tasks(p: Progress) {
  return missions(p)
    .map(
      (m) => `<section class="row task"><div><b>${m.title}</b>
    <span class="bar"><i style="width:${(m.count / m.goal) * 100}%"></i></span>
    <small>${m.count} / ${m.goal}</small>${rewards(m.reward)}</div>
    ${btn('claim:' + m.id, m.claimed ? '받음' : m.count === m.goal ? '받기' : '진행 중', 'primary', '', m.claimed || m.count < m.goal)}</section>`,
    )
    .join('')
}
const facility = ['해변 하역장', '컨테이너 창고', '범선 선착장', '줄무늬 등대']
function hub(p: Progress) {
  const cost = hubCost(p)
  return `<div class="scene">${scene(p)}</div>
    <section class="card"><h2>${p.hub}단계 · ${facility[p.hub - 1]}</h2>
    <div class="steps">${facility.map((name, i) => `<span class="${i < p.hub ? 'built' : ''}" aria-label="${name}">${i + 1}</span>`).join('')}</div>
    ${
      cost
        ? `<p>${facility[p.hub]} 건설을 마치면<br>첫 화면의 항구에 새 시설이 생겨요.</p>
      ${btn('upgrade', `${token('coins', cost)} 건설하기`, 'primary wide')}`
        : '<p>마지막 등대까지 세웠어요!<br>이제 밤에도 항구를 찾을 수 있어요.</p>'
    }
    </section>${btn('wardrobe', '트럭과 작업장 꾸미기', 'wide')}`
}
const effects = [
  '다음에 꺼낼 줄을 알려 줘요.',
  '소포 하나를 꺼내기 전으로 돌아가요.',
  '이번 판에만 대기 칸을 하나 늘려요.',
]
function store(p: Progress, tab: Tab) {
  const tabs = { tools: '도구', skins: '꾸미기', mock: '모의 스토어' }
  return (
    `<nav class="tabs">${Object.entries(tabs)
      .map(([id, t]) => btn(id, t, id === tab ? 'chosen' : ''))
      .join('')}</nav>` +
    (tab === 'mock'
      ? `<p class="notice">모두 모의 거래예요. 실제 결제나 광고 재생 없이 결과를 직접 고를 수 있어요.</p>
    ${[...packs, { id: 'ad', title: '선택형 광고 보상', reward: adReward, won: 0 }]
      .map(
        (it) => `<section class="row">
      <div><b>${it.title}</b>${rewards(it.reward)}</div>
      ${btn('pack:' + it.id, it.won ? `${it.won.toLocaleString('ko-KR')}원` : '모의 시청', 'primary')}</section>`,
      )
      .join('')}
      <p class="note">표시된 가격은 모의 가격입니다. 구성품은 모두 확정 지급됩니다.</p>`
      : `<p class="note">배송과 미션으로 코인과 보석을 모으세요.</p>` +
        items
          .map(({ id, title, price, currency, theme, variant }, i) => {
            if ((tab === 'skins') !== !!theme) return ''
            const v = variant ?? 0
            const own = theme && p.owned[theme].includes(v),
              selected = theme && p.skin[theme] === v
            const preview =
              theme === 'truck'
                ? truck(1, v, 1)
                : theme === 'box'
                  ? parcel(1, v)
                  : theme === 'workshop'
                    ? `<span class="swatch" style="background:${sky[v]}">${icon('hub')}</span>`
                    : icon(id)
            return `<section class="row ${!theme ? 'supply' : ''}"><div class="demo">${preview}</div><div><b>${title}</b>
        ${!theme ? `<small>보유 ${p.tools[id as keyof typeof p.tools]}개</small>` : ''}</div>
        ${btn(
          'buy:' + id,
          own ? (selected ? '사용 중' : '적용') : token(currency, price),
          'primary',
          title + ' ' + (own ? (selected ? '사용 중' : '적용') : `${price}${words[currency]} 구매`),
          selected,
        )}
        ${!theme ? `<p>${effects[i]}</p>` : ''}</section>`
          })
          .join('') +
        (tab === 'tools'
          ? '<p class="note">임시 칸을 쓰면 이번 판에는 별을 최대 2개까지 받을 수 있어요.</p>'
          : ''))
  )
}
function settings(p: Progress) {
  const toggle = (id: string, name: string, on: boolean) => `<section class="row"><b>${name}</b>
    ${btn(id, on ? '켜짐' : '꺼짐', on ? 'aqua' : '', `${name} ${on ? '켜짐' : '꺼짐'}`)}</section>`
  return (
    toggle('sound', '게임 소리', sound.enabled) +
    toggle('music', '배경 음악', sound.music) +
    `<p class="note">게임 소리를 끄면 배경 음악과 효과음이 모두 꺼져요.</p>` +
    toggle('contrast', '소포 기호 고대비', !!p.settings.contrast) +
    toggle('motion', '움직임 효과', p.settings.motion) +
    toggle('haptics', '진동', p.settings.haptics) +
    `<p class="note">기기의 동작 줄이기 설정을 따릅니다. 진동은 지원하는 기기에서만 작동합니다.</p>
    ${btn('help', `${icon('help')} 배송 방법`, 'wide')}
    <section class="card"><h3>기기에 자동 저장</h3><p>이 브라우저에 진행 기록과 모의 구매 내역을 저장해요. 사이트 데이터를 지우면 기록도 사라져요.</p>
    ${btn('reset', '저장 기록 초기화', 'danger wide')}</section>`
  )
}
export function page(
  p: Progress,
  name: Exclude<Page, 'game' | 'home' | 'weekly'>,
  tab: Tab,
  reviewing: boolean,
  fromMap: boolean,
) {
  if (name === 'levels') return stageMap(p, reviewing)
  if (name !== 'settings' && name !== 'missions' && name !== 'shop' && name !== 'hub') {
    const trip = allTrips.find((t) => t.id === name)!
    return `<section class="page port ${name}"><header>${fromMap ? round('levels', 'back', '노선도로') : round('home', 'back', '홈으로')}<h2>${trip.title}</h2>${wallet(p)}</header>
    <div class="scroll">${tripMap(p, trip)}</div></section>`
  }
  const title = name === 'settings' ? '설정' : nav[name]
  return `<section class="page"><header>${round('home', 'back', '홈으로')}<h2>${title}</h2>${name === 'settings' ? btn('offline', '오프라인 플레이', 'offline-link') : wallet(p)}</header>
    <div class="scroll">${name === 'missions' ? tasks(p) : name === 'hub' ? hub(p) : name === 'shop' ? store(p, tab) : settings(p)}</div></section>`
}
export function modal(title: string, content: string, allowClose = true) {
  return `<div class="shade"><section class="modal" role="dialog" aria-modal="true" aria-label="${title}" tabindex="-1">
    <h2>${title}</h2>${content}${allowClose ? btn('close', '닫기', 'wide') : ''}</section></div>`
}
export function resultModal(title: string, recap: string, actions: string) {
  return modal(title, `<div class="recap">${recap}</div><div class="result-actions">${actions}</div>`, false)
}

function masterInstructions(stop: Stop) {
  const { parcels, number, ticket, cold } = ruleExamples(stop)
  const glass = parcels.find(q => q.fragile)!
  const { locks, splitParking, par } = stop.level
  return modal(stop.title + ' 배송 방법', `
    <div class="manual master-guide" role="region" aria-label="배송 규칙" tabindex="0">
      <p>맨 위 소포를 눌러요. 같은 기호 3개면 출발! 대기 소포는 차례가 오면 자동으로 실려요.</p>
      <p class="ticket-rule">${parcel(ticket.kind, 0, ticket)}<span><b>${number}번 표</b>가 붙은 ${symbols[ticket.kind]} 소포는 ${number}번 트럭에만 실어요.</span></p>
      <p class="ticket-rule chilled">${parcel(cold.kind, 0, cold)}<span><b>눈꽃</b>은 대기시킨 뒤 두 수 안에 실어요. 생각할 때는 녹지 않아요.</span></p>
      <p class="ticket-rule">${parcel(glass.kind, 0, glass)}<span><b>유리잔</b>은 대기할 수 없어요. 맞는 트럭에 바로 실어요.</span></p>
      ${locks.some(Boolean) ? `<p class="ticket-rule">${icon('lock')}<span><b>자물쇠</b>에 적힌 대수만큼 트럭이 떠나면 그 줄이 열려요.</span></p>` : ''}
      ${splitParking ? '<p class="ticket-rule chilled"><span><b>전용 대기 칸</b>은 일반과 냉장(눈꽃) 한 칸씩이에요. 바꿔 쓸 수 없어요.</span></p>' : ''}
      <p>자동 위험 예고는 없어요. <b>대기 ${par}회</b>면 별 3개! 새 판에서 힌트·되돌리기·한 수 연습 없이 달성하면 <b>무도구 메달</b>도 받아요. 도움말은 언제든 봐도 돼요.</p>
    </div>`)
}

export function instructions(stop?: Stop) {
  const trip = stop && tripFor(stop)
  if (stop && trip === master) return masterInstructions(stop)
  if (trip === frost)
    return modal(
      '눈꽃 창고 배송 방법',
      `<div class="manual frost-guide">
        <p class="ticket-rule">${parcel(1, 0, { cold: true })}<b>눈꽃이 붙은 냉장 소포</b><br>줄에 있으면 녹지 않아요. 대기 칸에 놓은 뒤 두 수 안에 맞는 트럭이 와야 해요.</p>
        <p>소포를 하나 꺼낼 때마다 한 수가 줄어요. 생각하는 시간이나 막힌 줄을 누른 횟수는 세지 않아요.</p>
        <p><b>한 수가 남았다면</b><br>이번 수에 트럭이 와서 자동으로 실려도 성공이에요. 두 대가 연달아 떠나도 한 수예요.</p>
        <p>대기 목표를 지키면 별 3개예요. 힌트와 되돌리기는 무료예요. 되돌리면 남은 수도 돌아와요.</p>
      </div>`,
    )
  if (trip === observatory)
    return modal(
      trip.title + ' 배송 방법',
      `<div class="manual island-guide">
        <p>맨 위 소포를 눌러 같은 기호 세 개를 실으면 트럭이 떠나요. 다른 기호는 대기 칸에 뒀다가 자동으로 실어요.</p>
        <p class="ticket-rule">${parcel(3, 0, { ticket: 1 })}<b>노란 번호표</b><br>같은 번호의 트럭에만 실어요. 기호가 같아도 다음 트럭으로 미룰 수 없어요.</p>
        <p class="ticket-rule">${parcel(0, 0, { cold: true })}<b>눈꽃 소포</b><br>대기시킨 뒤 두 수 안에 실어야 해요. 생각하는 동안에는 녹지 않아요.</p>
        <p class="ticket-rule">${parcel(2, 0, { fragile: true })}<b>유리잔 소포</b><br>대기 칸에 둘 수 없어요. 맞는 트럭이 오면 바로 실으세요.</p>
        <p>빗금과 느낌표가 보이면 그 줄을 누를 때 번호표를 놓치거나 냉장 기한을 넘겨요. 자물쇠에 적힌 대수만큼 트럭을 보내면 줄이 열려요. 대기 목표를 지키면 별 3개예요.</p>
      </div>`,
    )
  if (trip === island)
    return modal(
      '섬 우편선 배송 방법',
      `<div class="manual island-guide">
        <p class="ticket-rule">${parcel(0, 0, { ticket: 3 })}<b>노란 번호표</b><br>3번 소포는 3번 트럭에만 실어요. 대기 칸에 둘 수 없어요. 트럭을 놓쳤다면 한 수 되돌리세요.</p>
        <p>줄을 누르면 맨 위 소포가 나와요. 기호가 맞으면 바로 싣고, 다르면 대기 칸에서 다음 차례를 기다려요. 세 개를 실으면 트럭이 떠나요.</p>
        <p>유리잔 표시가 있으면 바로 실어야 해요. 자물쇠에 적힌 대수만큼 트럭을 보내면 길이 열려요.</p>
        <p>대기 횟수가 목표 이내면 별 3개예요. 힌트와 되돌리기는 몇 번이든 무료예요.</p>
      </div>`,
    )
  return modal(
    '배송 방법',
    `<div class="legend">${symbols.map((s, i) => `<span>${badge(i)}${s}</span>`).join('')}</div>
    <div class="manual">
    <p><b>1. 줄을 눌러 소포 꺼내기</b><br>맨 위 소포가 트럭과 같은 기호면 바로 실려요. 3개씩 실어서 모든 트럭을 보내세요.</p>
    <p><b>2. 대기 칸 비워 두기</b><br>기호가 다르면 대기 칸을 써요. 알맞은 트럭이 오면 자동으로 옮겨 실어요.</p>
    <p><b>3. 뒤에 있는 소포까지 살피기</b><br>자물쇠에 적힌 만큼 트럭을 보내면 줄이 열려요. 유리잔 표시가 있는 소포는 대기할 수 없어요.</p>
    ${trip ? `<p><b>${trip.title}</b><br>부두마다 첫 배송을 마치면 도장을 받아요. 힌트와 되돌리기는 몇 번이든 무료예요. 임시 칸은 쓰지 않아요.</p>` : ''}
    <p><b>별 3개 받기</b><br>대기 칸에 보낼 때마다 1회로 세요. 임시 칸 없이 목표 이내면 별 3개, 목표보다 2회까지 더 쓰면 별 2개, 그 밖에는 별 1개예요. 임시 칸을 쓰면 최대 2개예요.</p></div>`,
  )
}
export function checkout(id: string) {
  const pack = packs.find((it) => it.id === id)
  return modal(
    pack ? '모의 구매' : '모의 광고',
    `<p>${pack ? `${pack.title} · ${pack.won.toLocaleString('ko-KR')}원` : '선택형 광고 보상'}</p>
    ${rewards(pack?.reward ?? adReward)}
    <p>실제 결제나 광고 재생은 없습니다.<br>모의 거래 결과를 고르세요.</p>
    ${btn('outcome:success', '성공', 'primary wide')}<div class="pair">${btn('outcome:fail', '실패')}${btn('outcome:cancel', '취소')}</div>`,
    false,
  )
}

export function offlineDialog() {
  return modal(
    '오프라인 플레이',
    `<p>배송지 60곳과 별빛 관측소, 오늘의 배송, 주간 배송, 배경 음악과 효과음을 함께 받아요. (약 0.6MB)</p>
    <p id="offline-status" role="status"></p>
    ${btn('download', '오프라인 파일 받기', 'primary wide')}
    <p>홈 화면에 추가하려면 브라우저의 메뉴나 공유 버튼을 누르세요. 앱과 브라우저의 기록은 따로 저장될 수 있어요.</p>
    ${btn('removeFiles', '오프라인 파일 삭제', 'plain wide')}`,
  )
}
