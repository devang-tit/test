// Only the public offline page and logo are cached. Never cache household data here.
const PREFIX = 'gk-static-'
const CACHE = PREFIX + 'v2'
self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(['/offline.html', '/logo.svg']))
      .then(() => self.skipWaiting()),
  ),
)
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
)
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return
  const url = new URL(e.request.url)
  if (e.request.mode === 'navigate')
    e.respondWith(fetch(e.request).catch(() => caches.match('/offline.html')))
  else if (url.origin === self.location.origin && url.pathname === '/logo.svg')
    e.respondWith(fetch(e.request).catch(() => caches.match('/logo.svg')))
})
