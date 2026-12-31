/* Офлайн-режим: сначала сеть, а без связи открывается сохранённая копия. */
const CACHE = 'bazar-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  // кэшируем только свои файлы и библиотеки Firebase, не данные базы
  if (u.origin !== location.origin && !u.href.startsWith('https://www.gstatic.com/firebasejs/')) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(r);
      if (res.ok) e.waitUntil(cache.put(r, res.clone()));
      return res;
    } catch (err) {
      const saved = await cache.match(r, {ignoreSearch: r.mode === 'navigate'});
      if (saved) return saved;
      throw err;
    }
  })());
});
