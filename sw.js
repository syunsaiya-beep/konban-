const CACHE = 'konban-recipe-v6';
const OLD_CACHES = new Set(['konban-v3', 'konban-recipe-v4', 'konban-recipe-v5']);
const BASE = self.registration.scope;
const HOME = new URL('index.html', BASE).href;
const ASSETS = ['./manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];
const MARKER = '<meta name="konban-recipe-revision" content="2026-12-food-safety-v6">';

async function verifiedPage() {
  const response = await fetch(HOME, {cache: 'reload'});
  if (!response.ok || !(await response.clone().text()).includes(MARKER)) {
    throw new Error('Updated recipe page is unavailable');
  }
  return response;
}

self.addEventListener('install', event => event.waitUntil((async () => {
  const page = await verifiedPage();
  const cache = await caches.open(CACHE);
  await cache.addAll(ASSETS);
  await cache.put(HOME, page);
  await self.skipWaiting();
})()));

self.addEventListener('activate', event => event.waitUntil((async () => {
  const names = await caches.keys();
  await Promise.all(names.filter(name => OLD_CACHES.has(name)).map(name => caches.delete(name)));
  await self.clients.claim();
})()));

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || !url.href.startsWith(BASE)) return;
  if (request.mode === 'navigate' && (url.pathname === new URL(BASE).pathname || url.pathname === new URL(HOME).pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const page = await verifiedPage();
        try { await cache.put(HOME, page.clone()); } catch {}
        return page;
      } catch {
        return (await cache.match(HOME)) || new Response(
          '<!doctype html><meta charset="utf-8"><p>最新の献立を表示できません。ネットに接続して開き直してください。</p>',
          {status: 503, headers: {'Content-Type': 'text/html; charset=UTF-8'}}
        );
      }
    })());
  } else if (ASSETS.some(asset => new URL(asset, BASE).href === url.href)) {
    event.respondWith(caches.open(CACHE).then(async cache => (await cache.match(request)) || fetch(request)));
  }
});
