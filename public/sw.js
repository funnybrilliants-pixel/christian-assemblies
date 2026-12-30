const CACHE_NAME = 'church-os-static-v1'
const APP_SHELL = ['/', '/church.svg', '/art/chapel.webp', '/art/scripture.webp', '/art/valley.webp']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((key) => key.startsWith('church-os-static-') && key !== CACHE_NAME)
        .map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('/')))
    return
  }
  if (!url.pathname.startsWith('/assets/') && !url.pathname.startsWith('/art/') && url.pathname !== '/church.svg') return
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request)
      try {
        const response = await fetch(request)
        if (response.ok) cache.put(request, response.clone())
        return response.ok || !cached ? response : cached
      } catch (error) {
        if (cached) return cached
        throw error
      }
    })
  )
})
