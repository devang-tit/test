// Swarnika branding: this change makes browsers refresh the cached offline page
self.addEventListener('install', (e) =>
  e.waitUntil(caches.open('gk-static-v1').then((c) => c.add('/offline.html'))),
)
self.addEventListener('fetch', (e) => {
  if (e.request.method === 'GET' && e.request.mode === 'navigate')
    e.respondWith(fetch(e.request).catch(() => caches.match('/offline.html')))
})
