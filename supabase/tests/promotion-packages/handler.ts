// Local handler regression tests. Calls use real ZIP parsing and WASM.
// HTTP is stubbed for Auth, PostgREST and Storage. Run without --allow-net.
import { handlePackage } from '../../functions/furgo-promotion-package/index.ts';
import { unzipSync, zipSync } from 'npm:fflate@0.8.2';
const example = await Deno.readFile('docs/promotion-packages/examples/spring-wellness.zip');
const files = unzipSync(example);

Deno.env.set('SUPABASE_URL', 'http://localhost:54321');
Deno.env.set('SUPABASE_ANON_KEY', 'sample');
Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'local-test');

globalThis.fetch = async (input, options) => {
  const path = String(input).split('54321')[1];

  if (path.endsWith('/user')) return Response.json({ id: crypto.randomUUID() });
  if (path.includes('portal_level')) return Response.json(3);
  if (path.includes('/storage/')) {
    if (new Uint8Array(options?.body as ArrayBuffer)[0] !== 255) throw Error('compression');
    return Response.json({});
  }
  if (path.includes('promotion_packages') && options?.method === 'POST') {
    return Response.json([{ id: 'local' }]);
  }
  return Response.json([]);
};
async function upload(bytes: Uint8Array) {
  const response = await handlePackage(
    new Request('http://localhost/import', {
      method: 'POST',
      headers: { authorization: 'Bearer mock' },
      body: Uint8Array.from(bytes),
    }),
  );
  const result = await response.json();
  console.log(response.status, result.message || result.error || result.imported);
  return response.status;
}
if (await upload(example) !== 200) throw Error('example');
const template = Object.fromEntries(
  ['manifest.json', 'landing.json', 'assets/banner.png', 'assets/banner-mobile.png'].map(
    (name) => [name, Deno.readFileSync('docs/promotion-packages/template/' + name)],
  ),
);
if (await upload(zipSync(template)) !== 200) throw Error('template');
if (await upload(zipSync({ ...files, '../bad.png': new Uint8Array([1]) })) !== 400) throw Error('traversal');

const encode = (data: unknown) => new TextEncoder().encode(JSON.stringify(data));
for (
  const [name, bytes] of Object.entries({
    'manifest.json': encode({ schemaVersion: 5 }),
    'assets/bad.svg': new TextEncoder().encode('<svg/>'),
    'assets/fake.jpg': new Uint8Array([1, 2, 3]),
    'assets/video.mp4': new Uint8Array(6),
    'assets/bomb.png': new Uint8Array(2 * 1024 * 1024),
    'landing.json': encode({ sections: [{ type: 'cta', label: 'go', destination: 'javascript:alert(1)' }] }),
  })
) {
  if ((await upload(zipSync({ ...files, [name]: bytes }))) !== 400) throw Error(name);
}
for (
  const block of [{ type: 'text', html: '<script/>' }, { type: 'hero', onload: 'unsafe' }, {
    type: 'cta',
    destination: '#admin',
  }, { type: 'cta', destination: 'data:text/html,hi' }]
) {
  if (await upload(zipSync({ ...files, 'landing.json': encode({ sections: [block] }) })) !== 400) {
    throw Error('unsafe block');
  }
}
const forged = zipSync(files);
new DataView(forged.buffer).setUint32(22, 0xffffffff, true);
if (await upload(forged) !== 400) throw Error('forged');
if (await upload(new Uint8Array(10485761)) !== 400) throw Error('limit');
let level: unknown = 1;
let failUpload = false;
let failCommit = false;
let failRemoval = true;
let live = false;
const path = 'campaigns/demo/11111111-1111-4111-8111-111111111111/assets/banner.png';
let deletions = 0, acks = 0, reserved = false;
globalThis.fetch = async (input, init) => {
  const url = String(input);
  if (url.endsWith('/user')) return Response.json({ id: crypto.randomUUID() });
  if (url.includes('portal_level')) return Response.json(level);
  if (url.endsWith('_cleanup') && url.includes('rpc')) {
    return Response.json([{ path }, { path: 'campaigns/../other' }]);
  }
  if (url.includes('cleanup?path=')) {
    acks++;
    return Response.json({});
  }
  if (url.includes('package_cleanup')) {
    reserved = true;
    return Response.json([]);
  }
  if (url.includes('/storage/')) {
    if (init?.method === 'DELETE') {
      const names = JSON.parse(String(init.body)).prefixes;
      if (names.length !== 1 || names[0] !== path || !url.endsWith('promotion-packages')) {
        throw Error('wrong asset');
      }
      deletions++;
      return Response.json([], { status: failRemoval ? 503 : 200 });
    }
    if (init?.method === 'POST') {
      if (!reserved) throw Error('unreserved write');
      if (failUpload) throw Error('interrupted');
      return Response.json({});
    }
    return new Response(new Uint8Array([255, 216]));
  }
  if (init?.method === 'POST' && failCommit) throw Error('response lost');
  if (url.includes('slug=eq.demo')) {
    return Response.json([{
      state: live ? 'live' : 'draft',
      title: 'Demo',
      manifest: { banners: {} },
      landing_page: { sections: [] },
      asset_paths: [path],
    }]);
  }
  return Response.json([]);
};
async function check(query: string, expected: number, action = '') {
  const r = await handlePackage(
    new Request('http://localhost/?slug=demo' + query, {
      method: action ? 'POST' : 'GET',
      headers: { authorization: 'Bearer mock', 'x-package-action': action },
    }),
  );
  if (r.status !== expected || !r.headers.get('Cache-Control')?.includes('no-store')) {
    throw Error(query + ' ' + r.status);
  }
}
await check('', 404);
await check('&asset=assets/banner.png', 404);
await check('&preview=1', 403);
await check('', 403, 'delete');
level = null;
await check('', 403, 'import');
level = 2;
await check('&preview=1', 200);
await check('&preview=1&asset=assets/banner.png', 200);
live = true;
await check('', 200);
await check('&asset=assets/banner.png', 200);
live = false;
await check('', 404);
await check('&asset=assets/banner.png', 404);
await check('', 503, 'cleanup');
if (acks || deletions !== 1) throw Error('bad retry');
failRemoval = false;
await check('', 200, 'cleanup');
if (Number(acks) !== 1 || Number(deletions) !== 2) throw Error('bad retry ack');
reserved = false;
failUpload = true;
if (await upload(example) === 200) throw Error('interruption');
if (!reserved) throw Error('no recovery reservation');
failUpload = false;
failCommit = true;
if (await upload(example) === 200) throw Error('commit failure');
if (Number(deletions) !== 2) throw Error('unsafe eager delete');
console.log('Access, caching, interruption and retry checks passed');
