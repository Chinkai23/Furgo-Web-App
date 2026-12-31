const CACHE_NAME = 'furgo-pages-v10-promotions';
const shell = ['./', './index.html', './styles.css', './js/registration.css', './js/legal.css', './js/beta-ui/home.css'];
const leaflet = ['https://unpkg.com/leaflet@1.9.4/dist/leaflet.css', 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'];
function staticAsset(url) {
  const scope = new URL(self.registration.scope);
  const relative = url.pathname.slice(scope.pathname.length);
  return url.origin === scope.origin && !url.search && url.pathname.startsWith(scope.pathname) &&
    (url.pathname === scope.pathname || relative === 'supabase/functions/_shared/furgo-ai-language.js' ||
      /^(index\.html|styles\.css|manifest\.webmanifest|js\/[\w./-]+\.(m?js|css)|Image\/.+\.(png|jpe?g|svg|webp|gif))$/i.test(relative));
}

// Warm the public module graph only. No customer data, tokens or map tiles.
async function prepareShell() {
  const cache = await caches.open(CACHE_NAME);
  const seen = new Set();
  async function warm(url) {
    if (seen.has(url.href)) return;
    seen.add(url.href);
    const response = await fetch(url, { credentials: 'omit', cache: 'reload' });
    if (!response.ok || response.type !== 'basic') throw Error('Shell unavailable');
    await cache.put(url, response.clone());
    if (!/\.m?js$/.test(url.pathname)) return;
    const source = await response.text();
    const dependencies = [];
    for (const match of source.matchAll(/(?:from\s*|import\s*\(?\s*)['"]([.][^'"]+\.m?js)['"]/g)) {
      const child = new URL(match[1], url);
      if (staticAsset(child)) dependencies.push(warm(child));
    }
    await Promise.all(dependencies);
  }
  await Promise.all([...shell, './js/app.js', './js/marketplace-legacy-recovery.js', './js/legal-pages.js']
    .map(path => warm(new URL(path, self.registration.scope))));
}

self.addEventListener('install', (event) => {
  event.waitUntil(prepareShell());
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
        if ('navigate' in client && !client.url.includes('#pet-exercise')) await client.navigate(target);
        return;
      }
    }
    await self.clients.openWindow(target);
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || request.headers.has('Authorization')) return;
  const library = leaflet.includes(url.href) || (url.origin === 'https://esm.sh' &&
    /^\/@supabase\/[\w.-]+@[\w.-]+(\/[\w./-]+)?$/.test(url.pathname));
  if (!staticAsset(url) && !library) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      // Revalidate with GitHub Pages on each request so updates replace stale browser copies.
      // `no-cache` can return a raw 304 response here. Service workers cannot
      // safely hand that response to the page, which can leave the app blank.
      // `reload` bypasses the HTTP cache and gives this worker a full response.
      const response = await fetch(new Request(request, { cache: 'reload' }));
      if (response.ok && (response.type === 'basic' || response.type === 'cors') &&
          !/private|no-store/i.test(response.headers.get('cache-control') || '')) {
        await cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    } catch {
      return await cache.match(request) || Response.error();
    }
  })());
});
