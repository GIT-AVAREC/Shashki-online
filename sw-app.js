// Режим «хранить в браузере»: приложение открывается из памяти, обновление скачивается в фоне.
const CACHE = 'bz-app-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

async function update(cache, path) {
  const res = await fetch(path, {cache: 'no-cache'});
  if (!res.ok) return res;
  const old = await cache.match(path), text = await res.clone().text();
  const changed = old && (await old.text()) !== text;
  await cache.put(path, res.clone());
  if (changed) for (const c of await self.clients.matchAll({type: 'window'})) c.postMessage('updated');
  return res;
}

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  // библиотеки Firebase не меняются: берём из памяти
  if (url.host === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/')) {
    e.respondWith(caches.open(CACHE).then(async c => (await c.match(req)) || fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; })));
    return;
  }
  const scope = new URL(self.registration.scope).pathname;
  const page = url.origin === self.location.origin && !url.searchParams.has('speed') &&
    (url.pathname === scope || url.pathname === scope + 'index.html');
  if (!page) return;
  const work = caches.open(CACHE).then(async c => {
    const saved = await c.match(url.pathname);
    const fresh = update(c, url.pathname);
    return {saved, fresh};
  });
  e.respondWith(work.then(({saved, fresh}) => saved || fresh));
  e.waitUntil(work.then(({fresh}) => fresh).catch(() => {}));
});
