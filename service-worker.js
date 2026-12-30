const CACHE_NAME = 'furgo-pages-v6-wp11-personalization';

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames
      .filter((name) => name.startsWith('furgo-pages-') && name !== CACHE_NAME)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('push', (event) => {
  let payload = {};
  try { payload = event.data?.json() || {}; } catch { payload = { body: event.data?.text() || '' }; }
  event.waitUntil(self.registration.showNotification(payload.title || 'Furgo', {
    body: payload.body || 'You have a new Furgo update.',
    icon: payload.icon || 'Image/Icon/Logo.png',
    badge: payload.badge || 'Image/Icon/Logo.png',
    tag: payload.tag || undefined,
    renotify: false,
    data: payload.data || {},
  }));
});

self.addEventListener('pushsubscriptionchange', (event) => {
  // Refresh needs the signed-in page's token. The worker never keeps one.
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    .then((clients) => clients.forEach((client) => client.postMessage({ type: 'furgo-push-subscription-changed' }))));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const requested = String(event.notification.data?.url || '#home');
  const route = /^#[A-Za-z0-9/?=&%_-]+$/.test(requested) ? requested : '#home';
  const target = new URL(route, self.registration.scope).href;
  event.waitUntil((async () => {
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of clients) {
      if (new URL(client.url).origin === self.location.origin) {
        await client.focus();
        if ('navigate' in client) await client.navigate(target);
        return;
      }
    }
    await self.clients.openWindow(target);
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      // Revalidate with GitHub Pages on each request so updates replace stale browser copies.
      // `no-cache` can return a raw 304 response here. Service workers cannot
      // safely hand that response to the page, which can leave the app blank.
      // `reload` bypasses the HTTP cache and gives this worker a full response.
      const response = await fetch(new Request(request, { cache: 'reload' }));
      if (response.ok && response.type === 'basic') {
        await cache.put(request, response.clone());
      }
      return response;
    } catch {
      return await cache.match(request) || Response.error();
    }
  })());
});
