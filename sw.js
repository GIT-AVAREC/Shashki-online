// Сохраняет приложение в телефоне: открывается из памяти, обновляется в фоне
const CACHE = 'bazar-v1';
const SDK = ['app', 'auth', 'database'].map(n => `https://www.gstatic.com/firebasejs/11.6.1/firebase-${n}.js`);
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await Promise.all(SDK.map(u => c.add(u).catch(() => {})));
  for (const w of await clients.matchAll({includeUncontrolled:true})) await c.add(w.url.split(/[?#]/)[0]).catch(() => {});
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('bazar-') && k !== CACHE) await caches.delete(k);
  await clients.claim();
})()));
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url);
  const page = u.origin === location.origin, lib = u.href.startsWith('https://www.gstatic.com/firebasejs/');
  if (q.method !== 'GET' || (!page && !lib)) return;
  const key = q.mode === 'navigate' ? u.origin + u.pathname : q;
  const saved = caches.match(key);
  const fresh = saved.then(async hit => {
    if (hit && lib) return hit; // библиотеки с номером версии не меняются
    const res = await fetch(q, page ? {cache:'no-cache'} : undefined);
    if (res.ok) {
      const tag = r => r.headers.get('etag') || r.headers.get('last-modified');
      const changed = hit && page && u.pathname.match(/(\.html|\/)$/) && tag(hit) !== tag(res);
      await (await caches.open(CACHE)).put(key, res.clone());
      if (changed) for (const w of await clients.matchAll()) w.postMessage('updated');
    }
    return res;
  });
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(saved.then(hit => hit || fresh));
});
