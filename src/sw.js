// Vite prepends release = { base, version, hashes } to this classic worker.
const scope = new URL(release.base, self.location.origin).href
const prefix = 'parcel-parade:' + release.base
const name = prefix + release.version
const assets = new Map(Object.entries(release.hashes).map(([path, hash]) => [scope + path, hash]))
const entry = scope + 'index.html'

function isApp(url = '') {
  const path = url.split(/[?#]/)[0]
  return path === scope || path === entry
}

async function windows() {
  const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  return clients.filter((client) => isApp(client.url))
}

async function complete(shellOnly = false) {
  if (!(await caches.has(name))) return false
  const files = await (await caches.open(name)).keys()
  const saved = new Set(files.map((file) => file.url))
  const required = [...assets.keys()].filter((url) => !shellOnly || /\.(html|js|css)$/.test(url))
  return required.every((url) => saved.has(url))
}

// Fetch one release only. A stale CDN response or a fallback HTML page must
// fail installation before it can displace the current playable version.
async function download() {
  const cache = await caches.open(name)
  const pages = await windows()
  let done = 0
  for (const [url, hash] of assets) {
    const response = await fetch(url, {
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
      signal: AbortSignal.timeout?.(20000),
    })
    if (response.status !== 200) throw Error('Incomplete release')
    const digest = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer())
    const actual = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
    if (actual !== hash) throw Error('Mixed release')
    await cache.put(url, response)
    done++
    for (const page of pages) page.postMessage({ type: 'parcel-progress', done, total: assets.size })
  }
  if (!(await complete())) throw Error('Missing files')
}

self.addEventListener('install', (event) => {
  if (self.registration.scope !== scope) throw Error('Unexpected scope')
  event.waitUntil(
    download().catch(async (error) => {
      await caches.delete(name)
      throw error
    }),
  )
})

async function clean(keepCurrent) {
  for (const key of await caches.keys())
    if (
      (!keepCurrent || key !== name) &&
      key.startsWith(prefix) &&
      /^[a-f0-9]{64}$/.test(key.slice(prefix.length))
    )
      await caches.delete(key)
}

self.addEventListener('activate', (event) => {
  event.waitUntil(
    self.clients
      .claim()
      .then(() => clean(true))
      .catch(() => {}),
  )
})

async function serve(request, url) {
  try {
    // Don't hand out a stale shell if the browser evicted its dependencies.
    if (request.mode !== 'navigate' || (await complete(true))) {
      const saved = await caches.match(url, { cacheName: name })
      if (saved) return saved
    }
  } catch {
    // Cache Storage may become unavailable after installation.
  }
  return fetch(request)
}

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET' || request.headers.has('Range')) return
  const url = request.mode === 'navigate' && isApp(request.url) ? entry : request.url
  if (assets.has(url)) event.respondWith(serve(request, url))
})

async function respond(command, clientId) {
  if (command === 'status') return (await complete()) ? 'ready' : 'missing'
  if (command === 'repair') {
    await download()
    return 'ready'
  }
  if ((await windows()).some((page) => page.id !== clientId)) return 'tabs'
  if (command === 'remove') {
    await self.registration.unregister()
    await clean(false)
    return 'removed'
  }
  if (command === 'apply') {
    if (!(await complete())) return 'missing'
    await self.skipWaiting()
    return 'applying'
  }
  return 'failed'
}

self.addEventListener('message', (event) => {
  const port = event.ports[0]
  if (!port || !event.source || !isApp(event.source.url)) return
  event.waitUntil(
    respond(event.data, event.source.id).then(
      (result) => port.postMessage(result),
      () => port.postMessage('failed'),
    ),
  )
})
