// Register only after an explicit download. All UI lives outside the game board.
const base = new URL(import.meta.env.BASE_URL, location.origin).href
const script = base + 'sw.js'
function available() {
  try {
    return import.meta.env.PROD && window.isSecureContext && !!navigator.serviceWorker && !!window.caches
  } catch {
    return false
  }
}
const supported = available()
let registration: ServiceWorkerRegistration | undefined
let ready = false
let pending = ''
let note = ''
let progress = ''
const observed = new WeakSet<EventTarget>()

const failure = '파일을 받지 못했어요. 연결과 저장 공간을 확인한 뒤 다시 시도하세요.'
const tabs = '소포 행진곡을 연 다른 탭이나 앱을 닫고 다시 시도하세요.'

function ask(worker: ServiceWorker, command: string) {
  return new Promise<string>((resolve, reject) => {
    const channel = new MessageChannel()
    const timer = setTimeout(
      () => {
        channel.port1.close()
        reject()
      },
      command === 'repair' ? 120000 : 8000,
    )
    channel.port1.onmessage = ({ data }) => {
      clearTimeout(timer)
      channel.port1.close()
      if (data === 'failed') reject()
      else resolve(data)
    }
    worker.postMessage(command, [channel.port2])
  })
}

function statusText() {
  if (!supported) return '이 환경에서는 오프라인 저장을 지원하지 않아요.'
  if (pending || registration?.installing) return (pending || '파일 받는 중') + progress
  if (note) return note
  if (registration?.waiting) return '새 버전을 받았어요. 적용하면 홈이 다시 열려요.'
  if (ready) return '인터넷 없이도 플레이할 수 있어요.'
  if (!navigator.onLine) return '인터넷에 연결한 뒤 파일을 받으세요.'
  if (registration?.active) return '빠진 파일이 있어요. 다시 받아 주세요.'
  return '게임 파일을 이 기기에 저장할 수 있어요.'
}

export function paintOffline() {
  const online = navigator.onLine
  const waiting = registration?.waiting
  const installing = registration?.installing
  const badge = waiting ? '업데이트' : online ? '' : '오프라인'
  const gear = document.querySelector<HTMLElement>('.home [data-act="settings"]')
  if (gear) {
    gear.dataset.badge = badge
    gear.setAttribute('aria-label', badge ? '설정 · ' + badge : '설정 · 오프라인 플레이')
  }
  const link = document.querySelector<HTMLElement>('[data-act="offline"]')
  if (link)
    link.textContent = waiting ? '업데이트 준비 완료' : ready ? '오프라인 준비 완료' : '오프라인 플레이'
  const status = document.getElementById('offline-status')
  if (!status) return
  const action = document.querySelector<HTMLButtonElement>('[data-act="download"]')!
  const remove = document.querySelector<HTMLButtonElement>('[data-act="removeFiles"]')!
  const busy = pending || installing
  status.textContent = (online ? '온라인' : '오프라인') + ' · ' + statusText()
  action.textContent = waiting ? '지금 적용하고 홈 열기' : ready ? '업데이트 확인' : '오프라인 파일 받기'
  action.disabled = !supported || !!busy || (!online && !waiting)
  remove.hidden = !registration?.active
  remove.disabled = !!busy
}

function observe(reg: ServiceWorkerRegistration) {
  registration = reg
  if (!observed.has(reg)) {
    observed.add(reg)
    reg.addEventListener('updatefound', () => {
      progress = ''
      observe(reg)
    })
  }
  const worker = reg.installing ?? reg.waiting ?? reg.active
  if (worker && !observed.has(worker)) {
    let installing = worker.state === 'installing'
    observed.add(worker)
    worker.addEventListener('statechange', () => {
      if (installing && worker.state === 'redundant') note = failure
      installing = worker.state === 'installing'
      if (worker.state === 'installed' || worker.state === 'activated') note = ''
      void inspectOffline()
    })
  }
  paintOffline()
}

async function current() {
  const reg = await navigator.serviceWorker.getRegistration(base)
  if (reg?.scope !== base) return
  // A parent Pages worker must never be updated or removed here.
  if ([reg.active, reg.waiting, reg.installing].some((w) => w && w.scriptURL !== script)) throw Error()
  return reg
}

async function inspectOffline() {
  if (!supported) return
  try {
    const reg = await current()
    if (!reg) {
      registration = undefined
      ready = false
    } else {
      observe(reg)
      const active = reg.active
      const saved = active && (await ask(active, 'status'))
      if (registration === reg && active === reg.active) {
        ready = saved === 'ready'
      }
    }
  } catch {
    note = '오프라인 파일을 확인하지 못했어요. 온라인으로 계속할 수 있어요.'
  }
  paintOffline()
}

export function checkFiles() {
  note = ''
  void inspectOffline()
}

export function initOffline() {
  if (!supported) return
  navigator.serviceWorker.addEventListener('message', ({ data, source }) => {
    if (data?.type !== 'parcel-progress' || !(source instanceof ServiceWorker) || source.scriptURL !== script)
      return
    progress = ` (${data.done}/${data.total})`
    paintOffline()
  })
  window.addEventListener('offline', () => {
    note = ''
    paintOffline()
  })
  window.addEventListener('online', async () => {
    note = ''
    await inspectOffline()
    if (registration?.active && !registration.waiting && !registration.installing && !pending)
      void registration.update().catch(() => {})
  })
  window.addEventListener('pageshow', inspectOffline)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) void inspectOffline()
  })
  void inspectOffline()
}

// skipWaiting() can resolve before the new controller serves navigation.
function activated(worker: ServiceWorker) {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      worker.removeEventListener('statechange', check)
      reject()
    }, 8000)
    function check() {
      if (worker.state !== 'activated' && worker.state !== 'redundant') return
      worker.removeEventListener('statechange', check)
      clearTimeout(timer)
      if (worker.state === 'activated') resolve()
      else reject()
    }
    worker.addEventListener('statechange', check)
    check()
  })
}

export async function manageFiles(command: 'remove' | 'download', canReload?: () => boolean) {
  const remove = command === 'remove'
  if (!supported || pending || registration?.installing) return
  const reg = registration
  const waiting = reg?.waiting
  note = progress = ''
  pending = remove ? '파일 삭제 중' : waiting ? '업데이트 적용 중' : ready ? '확인 중' : '파일 받는 중'
  paintOffline()
  try {
    if (remove) {
      if (!reg?.active) return
      const result = await ask(reg.active, 'remove')
      note = result === 'tabs' ? tabs : '파일을 지웠어요. 진행 기록은 그대로예요.'
    } else if (waiting) {
      if (!canReload?.()) {
        note = '저장 문제를 해결한 뒤 업데이트하세요.'
        return
      }
      const result = await ask(waiting, 'apply')
      if (result === 'tabs') note = tabs
      else if (result === 'missing') {
        if (navigator.onLine) await ask(waiting, 'repair')
        note = '파일을 다시 확인한 뒤 적용하세요.'
      } else {
        await activated(waiting)
        if (canReload()) location.reload()
      }
    } else if (reg?.active) {
      await reg.update()
      if (!reg.installing && !reg.waiting) {
        if ((await ask(reg.active, 'status')) === 'missing') await ask(reg.active, 'repair')
        else note = '최신 버전이에요.'
      }
    } else {
      const installed =
        (await current()) ??
        (await navigator.serviceWorker.register(script, { scope: base, updateViaCache: 'none' }))
      observe(installed)
      // A browser can reuse this page's controller just after unregister().
      if (
        installed.active &&
        !installed.installing &&
        !installed.waiting &&
        (await ask(installed.active, 'status')) === 'missing'
      )
        await ask(installed.active, 'repair')
    }
  } catch {
    note = remove ? '파일 삭제에 실패했어요.' : failure
  } finally {
    pending = ''
    await inspectOffline()
  }
}
