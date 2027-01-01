const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const handlers = new Map();
const shown = [];
const opened = [];
const messages = [];
const scope = 'https://furgo.example/customer/';
const self = {
  location: { origin: 'https://furgo.example' },
  registration: { scope, showNotification: async (title, options) => { shown.push({ title, options }); } },
  clients: {
    matchAll: async () => [{ url: `${scope}#home`, focus: async () => {},
      navigate: async (url) => { opened.push(url); }, postMessage: (message) => messages.push(message) }],
    openWindow: async (url) => { opened.push(url); },
    claim: async () => {},
  },
  skipWaiting: async () => {},
  addEventListener: (name, handler) => handlers.set(name, handler),
};
const source = fs.readFileSync(path.join(__dirname, '../../service-worker.js'), 'utf8');
vm.runInNewContext(source, { importScripts() { self.FURGO_IMAGE_REVISION = 'test'; self.FURGO_PUBLIC_IMAGES = {}; }, self, caches: { keys: async () => [], open: async () => ({}) },
  fetch: async () => {}, Request, Response, URL, Promise });

(async () => {
  assert.ok(handlers.has('fetch'), 'Existing fetch and caching integration remains installed');
  let pending;
  handlers.get('push')({ data: { json: () => ({ title: 'Furgo', body: 'An update',
    tag: 'event-1', data: { url: '#orders' } }) }, waitUntil: (promise) => { pending = promise; } });
  await pending;
  assert.equal(shown[0].options.tag, 'event-1');
  assert.equal(shown[0].options.renotify, false);

  handlers.get('notificationclick')({ notification: { data: { url: '#orders' }, close: () => {} },
    waitUntil: (promise) => { pending = promise; } });
  await pending;
  assert.equal(opened.at(-1), `${scope}#orders`, 'Clicks retain a subpath deployment scope');

  handlers.get('notificationclick')({ notification: { data: { url: 'https://evil.example/' }, close: () => {} },
    waitUntil: (promise) => { pending = promise; } });
  await pending;
  assert.equal(opened.at(-1), `${scope}#home`, 'External notification targets are rejected');

  handlers.get('pushsubscriptionchange')({ waitUntil: (promise) => { pending = promise; } });
  await pending;
  assert.equal(messages[0].type, 'furgo-push-subscription-changed');
  console.log('WP05.5 service worker push and navigation: pass');
})().catch((error) => { console.error(error); process.exitCode = 1; });
