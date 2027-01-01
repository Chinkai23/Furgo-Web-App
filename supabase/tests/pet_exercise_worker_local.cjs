const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname,'../..');
const scope = 'https://example.invalid/furgo/';
const handlers = new Map();
const cached = new Map();
const self = {
  location: { origin:new URL(scope).origin }, registration:{scope},
  addEventListener: (type,cb) => handlers.set(type,cb),
};
const cache = {
  async put(request,response) { cached.set(typeof request === 'string' ? request : request.href || request.url,response); },
  async match(request) { return cached.get(request.url); },
};
const context = vm.createContext({
  importScripts(file) { vm.runInContext(fs.readFileSync(path.join(root,decodeURIComponent(file.split('?')[0])),'utf8'),context); },
  self, URL, Request, Response, caches: { open:async()=>cache },
  fetch: async url => {
    assert.ok(url.href.startsWith(scope));
    const file = url.href.slice(scope.length) || 'index.html';
    const response = new Response(fs.readFileSync(path.join(root,decodeURIComponent(file.split('?')[0]))));
    Object.defineProperty(response,'type',{value:'basic'});
    return response;
  },
});
vm.runInContext(fs.readFileSync(path.join(root,'service-worker.js'),'utf8'),context);
(async () => {
  let install;
  handlers.get('install')({ waitUntil(job) { install = job; } });
  await install;
  for (const file of ['index.html','js/app.js','js/pages/exercise-controller.js',
    'js/pages/exercise-ui.js','js/pages/exercise-store.js','js/vendor/qrcode-generator.mjs',
    'supabase/functions/_shared/furgo-ai-language.js','styles.css']) assert.ok(cached.has(scope + file),file);
  for (const url of ['https://example.supabase.co/rest/v1/app_data','https://tile.openstreetmap.org/1/1/1.png',
    scope+'?code=redacted',scope+'js/app.js?token=redacted',scope+'api/profile']) {
    handlers.get('fetch')({request:new Request(url),respondWith(){assert.fail('Unexpected cache interception');}});
  }
  handlers.get('fetch')({request:new Request(scope+'js/app.js',{headers:{Authorization:'synthetic'}}),
    respondWith(){assert.fail('Authorization must bypass caching');}});
  context.fetch = async () => { throw Error('Offline'); };
  let result;
  handlers.get('fetch')({request:new Request(scope+'js/vendor/qrcode-generator.mjs'),respondWith(job){result=job;}});
  assert.match(await (await result).text(),/qrcode/);
  handlers.get('fetch')({request:new Request(scope+'supabase/functions/_shared/furgo-ai-language.js'),respondWith(job){result=job;}});
  assert.match(await (await result).text(),/explicitLanguage/);
  handlers.get('fetch')({request:new Request(scope+'js/pages/exercise-store.js'),respondWith(job){result=job;}});
  assert.match(await (await result).text(),/indexedDB.open/);
  console.log('Offline shell and cache boundaries passed across',cached.size,'assets');
})().catch(error=>{console.error(error);process.exitCode=1;});
