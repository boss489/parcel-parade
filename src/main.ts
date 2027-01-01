import { atlas, personalBest, turningPoint, type Lesson } from './atlas.ts'
import { beginWeekly, finishLeg, monday, weeklyBoard } from './weekly.ts'
import { weeklyHelp, weeklyPage, weeklyResult } from './weekly-view.ts'
import { beginStop, checkpoint, finishStop, isMaster, markAssisted, tripFor, allTrips } from './trips.ts'
import { sound } from './sound.ts'
import './style.css'
import './landscape.css'
import { parcel, truck } from './art.ts'
import { bayFor, parkingBay, blocked, masterFailed, move, solve, won } from './puzzle.ts'
import { load, save, reset, saveIssue } from './save.ts'
import {
  applyReceipt,
  buy,
  claim,
  consume,
  finish,
  items,
  missions,
  MockAd,
  MockBilling,
  unlocked,
  upgrade,
  type Outcome,
  type Receipt,
  type BillingProvider,
  type AdProvider,
} from './progress.ts'
import { label, rating, resolve, today, type Board, type Run } from './run.ts'
import { checkFiles, initOffline, manageFiles, paintOffline } from './offline.ts'
import { btn, lobby, offlineDialog, instructions, tactics, checkout, modal, page, type Tab, type Page } from './lobby.ts'
import { blockText, practice } from './practice.ts'
import { departure, floor, loss, practiceDialog, win } from './floor.ts'

const app = document.querySelector<HTMLElement>('#app')!
const toast = document.querySelector<HTMLElement>('#toast')!
const announcement = document.querySelector<HTMLElement>('#departure')!
const truckGap = 300
const arrivalDelay = (count: number) => 260 + (count - 1) * truckGap
const initial = load()
let p = initial.progress
let route: Page = 'home'
let tab: Tab = 'tools'
let reviewing = false
let mapSource = ''
let guideHidden = false
// Just the last comparison in this tab. Replays never change the v1 save format.
let lesson: Lesson | undefined
let opener = ''
let board: Board | null = null
let dialog = ''
let status = initial.status
let nextKey: Run['key'] = 1
let sku = ''
let lastReceipt: Receipt | undefined
let busy = false
let lastDay = today()
let selectedWeek: string | undefined
let toastId: number
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const motion = () => p.settings.motion && !reduced.matches
const $ = (sel: string) => app.querySelector<HTMLElement>(sel)
const act = (name: string) => $(`[data-act="${name}"]`)

function say(message: string) {
  clearTimeout(toastId)
  toast.textContent = message
  toastId = window.setTimeout(() => (toast.textContent = ''), 2350)
}
function vibrate(ms: number | number[]) {
  if (!p.settings.haptics) return
  try {
    navigator.vibrate?.(ms)
  } catch {
    /* Optional in browsers and embedded views. */
  }
}
function commit() {
  if (save(p)) status = 'ok'
  else if (saveIssue(p) !== 'conflict') status = saveIssue(p) === 'damaged' ? 'damaged' : 'unavailable'
}
function warning() {
  if (saveIssue(p) === 'conflict') return '다른 탭에서 기록이 바뀌었어요. 이 탭은 저장하지 않아요.'
  if (status === 'damaged') return '기존 저장을 읽지 못해 임시로 플레이 중입니다.'
  if (status === 'unavailable') return '기기 저장을 확인할 수 없어요. 탭을 닫지 마세요.'
  return ''
}

// The live region survives board renders. On a win the focused dialog
// owns the explanation instead, so it is announced only once.
function showDeparture(delivery?: ReturnType<typeof departure>) {
  announcement.textContent = dialog ? '' : delivery?.description ?? ''
  if (!delivery) return
  if ($('.complete')) {
    $('.shade')!.style.setProperty('--arrival', arrivalDelay(delivery.count) + 'ms')
    $('.recap')!.insertAdjacentHTML('afterbegin',
      `<span id="last-delivery" hidden>${delivery.description}</span>${delivery.ribbon}`)
    $('.modal')!.setAttribute('aria-describedby', 'last-delivery')
  } else if (delivery.automatic && !dialog) {
    const badge = document.createElement('span')
    badge.className = delivery.count > 1 ? 'transfer chain' : 'transfer'
    badge.textContent = delivery.count > 1 ? `${delivery.count}대 연쇄 출발` : '자동 적재 +' + delivery.automatic
    $('.road')!.append(badge)
  }
}

function render(keep = false, delivery?: ReturnType<typeof departure>) {
  const scroll = keep ? $('.scroll')?.scrollTop : 0
  const focus = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.act : ''
  document.body.classList.toggle('still', !motion())
  document.body.classList.toggle('contrast', !!p.settings.contrast)
  document.body.dataset.skin = String(p.skin.workshop)
  const html = route === 'home' ? lobby(p)
    : route === 'game' ? floor(board!, p, { guideHidden, reviewing, lesson })
    : route === 'weekly' ? weeklyPage(p, selectedWeek ?? monday(), !!mapSource)
    : page(p, route, tab, reviewing, !!mapSource)
  const error = warning()
  const banner = error ? btn('storage', '저장 중단 · 자세히 보기', 'warning', error) : ''
  app.innerHTML = `<div class="screen" ${dialog ? 'inert' : ''}>${banner}${html}</div>${dialog}`
  showDeparture(delivery)
  if (route === 'home' || route === 'settings') paintOffline()
  syncBackButton()
  const area = $('.scroll')
  if (area && scroll) area.scrollTop = scroll
  if (dialog) $('.modal')?.focus({ preventScroll: true })
  else if (keep) {
    const target = act(opener || focus || '')
    opener = ''
    if (target?.matches(':disabled') && board)
      ($('.lane.lit') ?? $('.lane:enabled'))?.focus({ preventScroll: true })
    else target?.focus({ preventScroll: true })
  }
}
function open(text: string) {
  if (text && !dialog && document.activeElement instanceof HTMLElement)
    opener = document.activeElement.dataset.act ?? ''
  toast.textContent = ''
  dialog = text
  render(true)
}
function go(to: Page, week?: string) {
  if (to === 'weekly') selectedWeek = week === monday() ? undefined : week
  const previous = board?.dispatch ? 'weekly' : board?.stop ? tripFor(board.stop).id : route
  route = to
  opener = ''
  if (to === 'levels' && mapSource.startsWith('level:') && typeof board?.run.key === 'number')
    mapSource = 'level:' + board.run.key
  if (to === 'levels' && reviewing && !atlas(p).review.length) reviewing = false
  if (to === 'home') {
    mapSource = ''
    reviewing = false
  }
  dialog = ''
  board = null
  if (to === 'shop') tab = 'tools'
  toast.textContent = ''
  render()
  if (to === 'levels') {
    const anchor = act(mapSource) ?? act('recommend') ?? act('review')
    if (mapSource) anchor?.scrollIntoView({ block: 'nearest' })
    anchor?.focus({ preventScroll: true })
    mapSource = ''
  }
  if (to === 'home') act(previous === 'game' ? 'start' : previous)?.focus({ preventScroll: true })
}
function currentBoard() {
  if (board?.dispatch) return weeklyBoard(p, board.dispatch.week)
  return board?.stop ? checkpoint(p, board.stop) : resolve(p.active, unlocked(p))
}
function refreshBoard() {
  showBoard(currentBoard())
}
function visitWeek(
  restart: 'leg' | 'series' | 'resume' = 'resume',
  week = board?.dispatch?.week ?? selectedWeek ?? monday(),
) {
  const saved = p.weekly?.[week]?.attempt
  const next = beginWeekly(p, week, restart)
  if (!next) {
    go('weekly')
    say('이번 주 코스가 바뀌었어요.')
    return
  }
  toast.textContent = ''
  if (saved !== p.weekly?.[week]?.attempt) commit()
  showBoard(next)
}
function visitStop(key: string, restart = false) {
  const stop = allTrips.flatMap((t) => t.stops).find((s) => s.key === key)
  if (!stop) return
  const saved = p.stops?.[key]?.run
  const next = beginStop(p, tripFor(stop), stop, restart)
  if (!next) return
  toast.textContent = ''
  if (next.run !== saved) commit()
  showBoard(next)
}
// Optional master boards report actual mechanical failure rather than
// exposing the solver after every choice. All other boards keep their coach.
function stuck({ level, state, stop }: Board) {
  if (won(level, state)) return false
  return isMaster(stop) ? masterFailed(level, state) : !solve(level, state)
}
function showBoard(next: Board | null) {
  board = next
  if (!board) {
    go('home')
    say('이 판을 이어갈 수 없어요. 새 판을 시작하세요.')
    return
  }
  route = 'game'
  dialog = stuck(board) ? loss(board, p) : ''
  render(true)
}
function begin(key: Run['key'], force = false) {
  toast.textContent = ''
  const saved = resolve(p.active, unlocked(p))
  if (!force && saved) {
    if (saved.run.key === key) {
      refreshBoard()
      return
    }
    if (saved.run.path.length || saved.run.extra || saved.run.tip !== undefined) {
      nextKey = key
      open(
        modal(
          '새 판을 시작할까요?',
          `<p>${label(saved.run.key)}에서 진행하던 판은 사라져요. 받은 보상과 별은 유지돼요.</p>${btn('switch', '새 판 시작', 'primary wide')}`,
        ),
      )
      return
    }
  }
  p.active = { key, path: [], extra: 0 }
  commit()
  refreshBoard()
}

// Animations never gate game state. The resolved tap and reward are persisted first.
function fly(html: string, from: DOMRect, to: DOMRect, delay = 0) {
  const piece = document.createElement('div')
  piece.className = 'fly'
  piece.innerHTML = html
  piece.style.cssText =
    'left:' + from.x + 'px;top:' + from.y + 'px;width:' + from.width + 'px;height:' + from.height + 'px;'
  $('.screen')!.append(piece)
  const x = to.x + to.width * 0.4 - from.x - from.width * 0.5,
    y = to.y + to.height * 0.5 - from.y - from.height * 0.5
  const flight = piece.animate(
    [
      { transform: 'scale(1)', opacity: 1 },
      { transform: `translate(${x * 0.5}px,${y * 0.5 - 16}px) rotate(-8deg) scale(.92)`, offset: 0.45 },
      { transform: `translate(${x}px,${y}px) scale(.32)`, opacity: 0.2 },
    ],
    { duration: 215, delay, fill: 'both', easing: 'ease-out' },
  )
  flight.onfinish = () => piece.remove()
}
function burst(x: number, y: number, count: number, delay = 0) {
  const screen = $('.screen')!
  for (let i = 0; i < count; i++) {
    const fleck = document.createElement('i')
    fleck.className = 'fleck'
    fleck.style.cssText = `left:${x}px;top:${y}px;background:${['#ffbd32', '#ff7569', '#26c7a3', '#6ccfff'][i % 4]}`
    screen.append(fleck)
    const ang = (2 * Math.PI * i) / count,
      d = count > 10 ? 105 + Math.random() * 80 : 28
    fleck.animate(
      [
        { transform: 'scale(0)' },
        {
          transform: `translate(${Math.cos(ang) * d}px,${Math.sin(ang) * d + 20}px) rotate(${i * 97}deg)`,
          opacity: 0,
        },
      ],
      { duration: count > 10 ? 840 : 370, delay, fill: 'backwards', easing: 'ease-out' },
    ).onfinish = () => fleck.remove()
  }
}
function tap(i: number) {
  if (!board || won(board.level, board.state)) return
  const { level: l, state: s, run } = board
  const lane = act('lane:' + i)!
  const denied = blocked(l, s, i)
  if (denied) {
    sound.play('tick')
    vibrate([15, 15, 15])
    if (motion())
      lane.animate(
        [{ transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }],
        { duration: 155 },
      )
    say(denied === 'locked' ? `트럭 ${l.locks[i] - s.truck}대를 더 보내면 열려요.` : blockText[denied])
    return
  }
  toast.textContent = ''
  const next = move(l, s, i)!
  const from = lane.querySelector('.piece')!.getBoundingClientRect()
  const bays = [...app.querySelectorAll('.bay')].map((b) => b.getBoundingClientRect())
  const current = l.lanes[i][s.cursor[i]]
  const parked = next.parks > s.parks
  const destinationBay = parkingBay(l, s, current)
  const delivery = departure(l, s, next, i)
  const end = won(l, next)
  run.path.push(i)
  delete run.tip
  board.state = next
  if (end) {
    if (board.dispatch) {
      const result = finishLeg(p, board)
      if (!result) {
        go('weekly')
        say('코스 기록을 확인할 수 없어요.')
        return
      }
      dialog = weeklyResult(result)
    } else {
      const previous = personalBest(p, board)
      const reward = board.stop ? finishStop(p, tripFor(board.stop), board) : finish(p, run.key, rating(l, next))
      lesson = turningPoint(board)
      dialog = win(board, reward, previous, reviewing, lesson)
    }
  } else if (stuck(board)) dialog = loss(board, p)
  commit()
  sound.play(parked ? 'paper' : 'box', i)
  if (delivery) sound.play(end ? 'finish' : 'score')
  vibrate(end ? [22, 35, 35] : delivery ? 24 : 10)
  render(true, delivery)
  if (!motion()) return
  // Measure the fresh dock, never the previous truck midway through its entrance.
  const target = $('.road .truck')!.getBoundingClientRect()
  fly(parcel(current.kind, p.skin.box, current), from, parked ? bays[destinationBay] : target)
  if (delivery) {
    const remaining = [...next.parked]
    let delay = 85
    s.parked.forEach((kind, j) => {
      const at = remaining.indexOf(kind)
      if (at >= 0) remaining.splice(at, 1)
      else {
        fly(parcel(kind, p.skin.box, { cold: !!s.chill?.[j] }), bays[bayFor(l, s, j)], target, delay)
        delay += 45
      }
    })
    for (let index = s.truck; index < next.truck; index++) {
      const van = document.createElement('div')
      van.className = 'fly'
      van.style.cssText = `top:${target.y}px;left:${target.x}px;width:${target.width}px;height:${target.height}px`
      const follow = index > s.truck
      van.innerHTML = truck(l.order[index], p.skin.truck, 3)
      $('.screen')!.append(van)
      van.animate(
        [
          { transform: follow ? 'translateX(-65%) scale(.8)' : 'none', opacity: follow ? 0 : 1 },
          { transform: follow ? 'translateY(-6px) rotate(-5deg) scale(1.08)' : 'translateY(-3px)', opacity: 1, offset: 0.35 },
          { transform: 'translateX(12%)', opacity: 1, offset: 0.55 },
          { transform: 'translateX(150%)', opacity: 0 },
        ],
        { delay: (index - s.truck) * truckGap, duration: 340, fill: 'backwards' },
      ).onfinish = () => van.remove()
    }
  }
  if (end) {
    burst(innerWidth / 2, innerHeight * 0.4, 28, arrivalDelay(next.truck - s.truck))
    return
  }
  if (dialog) return
  const belt = act('lane:' + i)!.querySelector('.belt')!
  belt.animate([{ transform: `translateY(${from.height}px)` }, { transform: 'none' }], {
    duration: 165,
    easing: 'ease-out',
  })
  if (delivery) {
    const stagger = (delivery.count - 1) * truckGap
    $('.road .truck')!.animate([{ transform: 'translateX(-150%)' }, { transform: 'none' }], {
      duration: 320, delay: stagger, fill: 'backwards',
      easing: 'ease-out',
    })
    burst(target.x + target.width * 0.5, target.y + target.height * 0.5, 9, stagger)
  } else {
    const dest = parked ? app.querySelectorAll('.bay')[destinationBay] : $('.road .truck')!
    dest.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'none' }], {
      delay: 130,
      duration: 150,
    })
  }
}
function useTool(tool: 'undo' | 'hint' | 'slot', undoFrom?: number) {
  if (!board) return
  const { run, level, state } = board
  const free = board.stop || board.dispatch
  if (free && tool === 'slot') return
  if (!free && !p.tools[tool]) {
    say('도구가 없어요. 미션과 배송으로 모을 수 있어요.')
    return
  }
  if (tool === 'undo') {
    const turn = undoFrom ?? run.path.length
    if (!turn) return
    markAssisted(board)
    run.path.length = turn - 1
    delete run.tip
  } else if (tool === 'hint') {
    const best = solve(level, state, board.dispatch ? { last: run.path.at(-1) } : undefined)
    if (!best && isMaster(board.stop)) {
      if (markAssisted(board)) commit()
      open(loss(board, p))
      return
    }
    if (!best || run.tip !== undefined) return
    markAssisted(board)
    if (board.dispatch) board.dispatch.attempt.assisted = true
    run.tip = best.path[0]
  } else {
    if (run.extra || !solve(level, { ...state, extra: 1 })) return
    run.extra = 1
    delete run.tip
  }
  if (!free) consume(p, tool)
  commit()
  refreshBoard()
}

async function transact(outcome: Outcome) {
  if (busy) return
  busy = true
  try {
    const id = crypto.randomUUID?.() ?? Date.now() + '-' + Math.random()
    const ads: AdProvider = new MockAd(outcome)
    const billing: BillingProvider = new MockBilling(outcome)
    lastReceipt = sku === 'ad' ? await ads.watch(id) : await billing.purchase(sku, id)
    receipt(lastReceipt)
  } catch {
    open(modal('모의 거래 오류', '<p>처리 결과를 확인하지 못했어요.</p>'))
  } finally {
    busy = false
  }
}
function receipt(r: Receipt) {
  const result = applyReceipt(p, r)
  if (result === 'success') commit()
  const msg = {
    success: '보상을 받았어요',
    fail: '처리에 실패했어요',
    cancel: '거래를 취소했어요',
    duplicate: '이미 받은 보상이에요',
  }[result]
  open(
    modal(
      msg,
      `<p>모의 거래 · 실제 청구 없음</p>
    ${result === 'success' ? btn('duplicate', '같은 거래 다시 확인', 'wide') : '<p>재화는 바뀌지 않았어요.</p>'}`,
    ),
  )
}
function handle(key: string) {
  if (busy) return
  const [id, arg] = key.split(':')
  if (route === 'levels' && !dialog && ['level', 'stop', 'recommend', 'island', 'harbor', 'frost', 'observatory', 'master', 'weekly'].includes(id))
    mapSource = key
  switch (id) {
    case 'master':
    case 'observatory':
    case 'frost':
    case 'harbor':
    case 'island':
      if (reviewing) {
        mapSource = id
        reviewing = false
      }
      go(id)
      return
    case 'home':
    case 'levels':
    case 'missions':
    case 'shop':
    case 'hub':
    case 'settings':
      go(id)
      return
    case 'weekly':
      go('weekly', board?.dispatch?.week)
      return
    case 'archive':
      if (Object.hasOwn(p.weekly ?? {}, arg)) go('weekly', arg)
      return
    case 'dispatch':
      visitWeek('resume', arg)
      return
    case 'continueLeg':
      visitWeek()
      return
    case 'resetSeries':
      open(modal(
        '첫 구간부터 다시 할까요?',
        `<p>이번 도전의 점수는 사라져요. 이전에 세운 최고 기록은 그대로예요.</p>${btn('again:' + arg, '세 판 다시 시작', 'primary wide')}`,
      ))
      return
    case 'again':
      visitWeek('series', arg)
      return
    case 'review':
      reviewing = !reviewing
      render()
      act('review')?.focus()
      return
    case 'guide':
      guideHidden = !guideHidden
      render(true)
      return
    case 'start':
    case 'recommend': {
      const { active, next } = atlas(p)
      if (id === 'start' && active) begin(active.key)
      else if (!next) go('weekly')
      else {
        const [kind, target] = next.action.split(':')
        if (kind === 'level') begin(Number(target))
        else visitStop(target)
      }
      return
    }
    case 'daily':
      begin(today())
      return
    case 'tactics': {
      const trip = allTrips.find(t => t.id === route)
      if (trip) open(tactics(p, trip))
      return
    }
    case 'pin':
    case 'stop':
      visitStop(arg)
      return
    case 'level':
      begin(Number(arg))
      return
    case 'switch':
      begin(nextKey, true)
      return
    case 'next':
      begin(board!.level.id + 1, true)
      return
    case 'retry':
      if (board?.dispatch) visitWeek('leg')
      else if (board?.stop) visitStop(board.stop.key, true)
      else begin(board!.run.key, true)
      return
    case 'restart': {
      const message = board?.dispatch
        ? '이번 구간만 다시 시작해요. 앞 구간 점수는 그대로예요.'
        : board?.stop
          ? '이 판만 다시 시작해요. 모은 도장과 별은 그대로예요.'
          : '이번 판만 다시 시작해요. 이미 쓴 도구는 돌아오지 않아요.'
      open(modal('처음부터 할까요?', `<p>${message}</p>${btn('retry', '다시 시작', 'primary wide')}`))
      return
    }
    case 'practice':
    case 'try': {
      if (!board || board.dispatch) return
      const panel = practiceDialog(board, p.skin.box, id === 'try' ? Number(arg) : undefined)
      if (panel) {
        if (markAssisted(board)) commit()
        open(panel)
      }
      if (id === 'try') act(key)?.focus({ preventScroll: true })
      return
    }
    case 'lane':
      tap(Number(arg))
      return
    case 'help':
      open(board?.dispatch || route === 'weekly' ? weeklyHelp() : instructions(board?.stop))
      return
    case 'rewind': {
      const turn = board && practice(board)?.failure?.turn
      if (turn) useTool('undo', turn)
      return
    }
    case 'undo':
    case 'hint':
      useTool(id)
      return
    case 'slot':
      if (!p.tools.slot) {
        say('임시 칸이 없어요. 배송이나 미션으로 모아 보세요.')
        return
      }
      open(
        modal(
          '임시 칸을 열까요?',
          `<p>이번 판의 대기 칸이 하나 늘어나요.<br>별은 최대 2개까지 받을 수 있어요.</p>${btn('addSlot', '임시 칸 1개 사용', 'primary wide')}`,
        ),
      )
      return
    case 'addSlot':
      useTool('slot')
      return
    case 'claim':
      if (claim(p, arg)) say(missions(p).find((m) => m.id === arg)!.title + ' 보상을 받았어요.')
      break
    case 'upgrade':
      say(upgrade(p) ? '새 시설이 생겼어요!' : '코인이 부족해요. 배송을 더 해 보세요.')
      break
    case 'wardrobe':
      route = 'shop'
      tab = 'skins'
      render()
      return
    case 'tools':
    case 'skins':
    case 'mock':
      tab = id
      toast.textContent = ''
      render()
      return
    case 'buy': {
      const item = items.find((it) => it.id === arg)!
      const ok = buy(p, arg)
      say(
        ok
          ? `${item.title} ${item.theme ? '적용 완료' : '구매 완료'}`
          : item.currency === 'coins'
            ? '코인이 부족해요.'
            : '보석이 부족해요.',
      )
      break
    }
    case 'pack':
      sku = arg
      open(checkout(arg))
      return
    case 'outcome':
      void transact(arg as Outcome)
      return
    case 'duplicate':
      if (lastReceipt) receipt(lastReceipt)
      return
    case 'sound':
    case 'music':
      sound.toggle(id)
      render(true)
      return
    case 'contrast':
    case 'motion':
    case 'haptics':
      p.settings[id] = !p.settings[id]
      if (id === 'haptics') vibrate(28)
      break
    case 'offline':
      checkFiles()
      open(offlineDialog())
      return
    case 'download': {
      const panel = $('#offline-status')
      void manageFiles('download', () => route === 'settings' && panel === $('#offline-status') && !warning())
      return
    }
    case 'removeFiles':
      open(modal(
        '오프라인 파일을 지울까요?',
        `<p>다음에 게임을 열려면 인터넷에 연결해야 해요. 진행 기록과 설정은 그대로 남아요.</p>${btn('confirmRemove', '파일만 삭제', 'danger wide')}`,
      ))
      return
    case 'confirmRemove':
      open(offlineDialog())
      void manageFiles('remove')
      return
    case 'reset':
      open(
        modal(
          '모든 기록을 지울까요?',
          `<p>이 브라우저에 저장한 별, 재화, 구매 내역과 진행 기록을 모두 지웁니다. 되돌릴 수 없어요.</p>${btn('confirmReset', '모두 지우기', 'danger wide')}`,
        ),
      )
      return
    case 'confirmReset':
      if (!reset()) {
        say('초기화에 실패했어요. 브라우저의 저장 권한을 확인하세요.')
        return
      }
      p = load().progress
      status = 'new'
      guideHidden = false
      lesson = undefined
      lastReceipt = undefined
      go('home')
      say('기록을 초기화했어요.')
      return
    case 'storage':
      open(
        modal(
          '저장이 중단됐어요',
          `<p>${warning()}</p>` +
            (saveIssue(p) === 'conflict'
              ? `<p>다른 탭의 기록을 불러오면 저장되지 않은 이 탭의 진행은 사라져요.</p>${btn('reload', '다른 기록 불러오기', 'wide')}`
              : `<p>저장 공간과 권한을 확인하세요. 읽을 수 없는 사본은 덮어쓰지 않아요.</p>${btn('resave', '저장 다시 시도', 'wide')}`),
        ),
      )
      return
    case 'reload':
      location.reload()
      return
    case 'resave':
      commit()
      if (board && !won(board.level, board.state)) refreshBoard()
      else open('')
      say(warning() ? '저장을 다시 시도했지만 실패했어요.' : '저장했어요.')
      return
    case 'close':
      if ($('#offline-status') || act('confirmRemove')) {
        open('')
        act('offline')?.focus()
        return
      }
      if (board && !won(board.level, board.state)) refreshBoard()
      else open('')
      if (route === 'levels') mapSource = ''
      return
  }
  commit()
  render(true)
}
// Give the decoder a head start on touch. Click also covers keyboard activation
// and browsers that only allow audio once a pointer has been released.
function actionFor(event: Event) {
  const button = (event.target as Element).closest<HTMLButtonElement>('button[data-act]')
  if (!button || button.disabled || button.closest('[inert]')) return
  const key = button.dataset.act!
  if (
    key === 'start' ||
    key === 'recommend' ||
    key === 'daily' ||
    key.startsWith('dispatch:') ||
    key.startsWith('level:') ||
    key.startsWith('pin:') ||
    key.startsWith('stop:') ||
    key.startsWith('lane:')
  )
    sound.unlock()
  return key
}
app.addEventListener('pointerdown', actionFor, { passive: true })
app.addEventListener('click', (event) => {
  const key = actionFor(event)
  if (key) handle(key)
})
// Use the platform close request where supported (including Android Back).
// Home owns no watcher and doesn't add history entries that trap the user.
type Watcher = EventTarget & { destroy(): void }
const CloseRequest = (window as Window & { CloseWatcher?: new () => Watcher }).CloseWatcher
let watcher: Watcher | undefined
function back() {
  if (busy) return
  if (act('close')) handle('close')
  else if (dialog && !board) open('')
  else if (board?.dispatch) go('weekly', board.dispatch.week)
  else if (route === 'weekly' && selectedWeek && selectedWeek !== monday()) go('weekly')
  else if (mapSource && route !== 'levels' && (!board?.stop || mapSource.startsWith('stop:'))) go('levels')
  else if (route === 'levels' && reviewing && act('review')) handle('review')
  else if (route !== 'home') go(board?.stop ? tripFor(board.stop).id : 'home')
}
function syncBackButton() {
  if (route === 'home' && !dialog) {
    watcher?.destroy()
    watcher = undefined
  } else if (CloseRequest && !watcher) {
    watcher = new CloseRequest()
    watcher.addEventListener('close', () => {
      watcher = undefined
      back()
    })
  }
}
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !watcher) back()
  if (dialog || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  const focused = document.activeElement
  const arrows: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 }
  if (focused instanceof HTMLButtonElement && Object.hasOwn(arrows, event.key)) {
    const delta = arrows[event.key]
    const action = focused.dataset.act ?? ''
    if (action.startsWith('level:') && !reviewing) {
      event.preventDefault()
      act('level:' + (Number(action.slice(6)) + delta))?.focus()
    } else if (action.startsWith('lane:') && Math.abs(delta) === 1) {
      event.preventDefault()
      const lanes = [...app.querySelectorAll<HTMLButtonElement>('.lane:enabled')]
      lanes[(lanes.indexOf(focused) + delta + lanes.length) % lanes.length]?.focus()
    }
  }
  if (board && !event.repeat && /^[1-4]$/.test(event.key)) {
    const lane = act('lane:' + (Number(event.key) - 1))
    lane?.focus({ preventScroll: true })
    lane?.click()
  }
})
let midnight: number
function refreshDate() {
  clearTimeout(midnight)
  if (document.hidden) return
  const now = new Date()
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  midnight = window.setTimeout(refreshDate, tomorrow.getTime() - now.getTime())
  const day = today(now)
  if (day === lastDay) return
  lastDay = day
  if (route === 'home' || route === 'weekly' || route === 'levels') render(true)
}
function resume() {
  sound.sync()
  refreshDate()
  if (document.hidden) return
  if (status === 'unavailable') {
    commit()
    render(true)
  }
}
window.addEventListener('pageshow', resume)
window.addEventListener('pagehide', () => sound.sync(true))
document.addEventListener('visibilitychange', resume)
window.addEventListener('storage', (event) => {
  if (sound.storageChanged(event.key)) {
    render(true)
    return
  }
  if (event.key && !event.key.startsWith('parcel-parade:')) return
  if (status === 'unavailable' || saveIssue(p) || busy) return
  const other = load()
  if (other.status === 'ok' || other.status === 'new') {
    lesson = undefined
    p = other.progress
    status = other.status
    // A different trip or daily checkpoint can change without closing this board.
    // Rebind to the newly loaded run so the next tap saves both tabs' progress.
    if (board && !dialog) {
      const next = currentBoard()
      if (next && JSON.stringify(next.run) === JSON.stringify(board.run) &&
          JSON.stringify(next.dispatch?.scores) === JSON.stringify(board.dispatch?.scores)) {
        board = next
        render(true)
        return
      }
    }
    go('home')
    say('다른 탭에서 변경한 기록을 불러왔어요.')
  }
})
reduced.addEventListener('change', () => {
  document.body.classList.toggle('still', !motion())
  if (!motion()) {
    document.querySelectorAll('.fly, .fleck').forEach((el) => el.remove())
    for (const animation of app.getAnimations({ subtree: true })) animation.cancel()
  }
})
if (status === 'recovered') {
  commit()
  say('예비 사본에서 진행 기록을 복구했어요.')
}
if (p.active && !resolve(p.active, unlocked(p)))
  say('진행 중이던 판을 읽지 못했어요. 별과 재화는 유지됩니다.')
render()
initOffline()
