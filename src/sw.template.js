// Cache-first for the app shell. A new deploy installs a new cache and takes over
// once every open copy of the app has been closed.
const CACHE = 'cricket-__VERSION__'
const FILES = __FILES__

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(FILES.map((url) => new Request(url, { cache: 'reload' })))),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('cricket-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return
  const key = request.mode === 'navigate' ? '/index.html' : request
  event.respondWith(
    caches.open(CACHE).then((cache) => cache.match(key, { ignoreVary: true }).then((hit) => hit || fetch(request))),
  )
})
