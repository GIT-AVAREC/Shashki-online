// Кэш сайта: открывается из памяти телефона, обновляется в фоне.
const CACHE = 'site-v1';
const PAGE = new URL('index.html', self.registration.scope).href;
const ROOT = new URL('./', self.registration.scope).pathname;

// копия без признака перенаправления, иначе браузер не откроет страницу из кэша
const clean = async r => new Response(await r.blob(), {status: r.status, statusText: r.statusText, headers: r.headers});

self.addEventListener('install', e => e.waitUntil((async () => {
  const r = await fetch(PAGE, {cache: 'no-cache'});
  if (!r.ok) throw new Error('page ' + r.status);
  await (await caches.open(CACHE)).put(PAGE, await clean(r));
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('site-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const same = url.origin === location.origin;
  const lib = url.href.startsWith('https://www.gstatic.com/firebasejs/');
  if (!same && !lib) return; // базу данных не кэшируем: она работает в реальном времени
  const isPage = same && (url.pathname === ROOT || url.href.split('?')[0] === PAGE);
  const key = isPage ? PAGE : req;

  const opened = caches.open(CACHE);
  const saved = opened.then(c => c.match(key));
  if (lib) { // библиотеки с номером версии не меняются
    e.respondWith(saved.then(async hit => {
      if (hit) return hit;
      const r = await fetch(req);
      if (r.ok) await (await opened).put(key, r.clone());
      return r;
    }));
    return;
  }

  const fresh = (async () => {
    const old = await saved;
    const before = isPage && old ? await old.clone().text() : null;
    let r = await fetch(isPage ? PAGE : req, {cache: 'no-cache'});
    if (r.status !== 200) return r;
    if (r.redirected) r = await clean(r);
    const copy = r.clone(), text = isPage ? await r.clone().text() : null;
    await (await opened).put(key, copy);
    if (before !== null && before !== text)
      for (const c of await self.clients.matchAll()) c.postMessage('updated');
    return r;
  })();
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(saved.then(hit => hit || fresh));
});
