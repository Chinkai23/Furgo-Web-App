importScripts('./public-image-manifest.js');
const CACHE_NAME = 'furgo-pages-v18-ios-safe-area';
const IMAGE_CACHE = `furgo-images-${self.FURGO_IMAGE_REVISION}`;
function publicImage(url) {
  const scope = new URL(self.registration.scope);
  if (url.origin !== scope.origin || url.search || !url.pathname.startsWith(scope.pathname)) return;
  try { const key = decodeURIComponent(url.pathname.slice(scope.pathname.length)); return Object.hasOwn(self.FURGO_PUBLIC_IMAGES, key) ? self.FURGO_PUBLIC_IMAGES[key] : undefined; } catch { return; }
}
function cacheable(response) {
  return response.ok && !response.redirected && (response.type === 'basic' || response.type === 'cors') &&
    !/private|no-store/i.test(response.headers.get('cache-control') || '') && !/cookie|authorization|\*/i.test(response.headers.get('vary') || '');
}
const shell = ['./', './index.html', './styles.css', './js/registration.css', './js/legal.css', './js/beta-ui/home.css', './js/startup-shell.js', './js/page-chrome.js'];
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
  // Seed only the unchanged startup brand image so the HTML splash works offline.
  const logo = new URL('./Image/Icon/Logo%202.png', self.registration.scope);
  const asset = publicImage(logo);
  const response = await fetch(logo, { credentials: 'omit', cache: 'reload' });
  if (cacheable(response)) {
    const images = await caches.open(IMAGE_CACHE);
    logo.searchParams.set('furgo-image', asset.version);
    await images.put(logo.href, response);
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(prepareShell());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames
      .filter((name) => (name.startsWith('furgo-pages-') && name !== CACHE_NAME) || (name.startsWith('furgo-images-') && name !== IMAGE_CACHE))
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
  let imageURL = url;
  const scope = new URL(self.registration.scope);
  if (url.origin === scope.origin && !url.search && url.pathname.startsWith(scope.pathname)) {
    try {
      const legacy = decodeURIComponent(url.pathname.slice(scope.pathname.length));
      const target = Object.hasOwn(self.FURGO_IMAGE_ALIASES || {}, legacy) ? self.FURGO_IMAGE_ALIASES[legacy] : undefined;
      if (target) imageURL = new URL(target.split('/').map(encodeURIComponent).join('/'), scope);
    } catch { /* Malformed/private paths are not aliases. */ }
  }
  const image = publicImage(imageURL);
  if (image) {
    event.respondWith((async () => {
      const cache = await caches.open(IMAGE_CACHE);
      const key = new URL(imageURL);
      key.searchParams.set('furgo-image', image.version);
      const hit = await cache.match(key.href);
      if (hit) return hit;
      // Fingerprinted cache key + reload on miss prevents a replaced same-name
      // image from coming from an older browser HTTP cache. No image precache storm.
      const response = await fetch(new Request(imageURL.href, { headers: request.headers, cache: 'reload', credentials: 'omit' }));
      if (cacheable(response)) await cache.put(key.href, response.clone()).catch(() => {});
      return response;
    })());
    return;
  }
  // Images outside the generated public allowlist never enter either cache.
  if (/\.(png|jpe?g|svg|webp|gif|avif|ico)$/i.test(url.pathname)) return;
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
      if (cacheable(response)) {
        await cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    } catch {
      return await cache.match(request) || Response.error();
    }
  })());
});
