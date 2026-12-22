/* Only the public application shell and static assets are cached. Records stay in localStorage. */
const CACHE = 'form-shell-v4';
self.addEventListener('message', event => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const response = await fetch('/', { cache: 'reload' });
    if (!response.ok) throw new Error('Shell unavailable');
    const html = await response.clone().text();
    const assets = [...new Set([...html.matchAll(/(?:src|href)="([^"\s]+)"/g)].map(m => m[1].replace(/&amp;/g, '&')).filter(path => path.startsWith('/_next/static/')))];
    await cache.addAll([...assets, '/icons/form-192.png', '/icons/form-512.png']);
    await cache.put('/', response);
    // Exercise details are available offline after installation, including on another tab.
    const catalog = await fetch('/exercise-assets.json');
    if (catalog.ok) await cache.addAll(await catalog.json());
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await Promise.all((await caches.keys()).filter(key => key.startsWith('form-shell-') && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok && url.pathname === '/') { const cache = await caches.open(CACHE); await cache.put('/', response.clone()); }
        return response;
      } catch { return await caches.match('/') || Response.error(); }
    })());
  } else if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/exercises/') || url.pathname.startsWith('/icons/')) {
    event.respondWith((async () => {
      const cached = await caches.match(request); if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) { const cache = await caches.open(CACHE); await cache.put(request, response.clone()); }
      return response;
    })());
  }
});
