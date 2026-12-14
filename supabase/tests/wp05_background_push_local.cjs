const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../functions/notification-push/index.ts'), 'utf8')
  .replace(/^import .*;\n/gm, '')
  .replace('const categoryByEvent: Record<string, string> =', 'const categoryByEvent =')
  .replace('(eventType: string)', '(eventType)')
  .replace('function allowedPushEndpoint(value: string): boolean', 'function allowedPushEndpoint(value)')
  .replace(/type ClaimedPush = \{[\s\S]*?\};\n/, '')
  .replace("async function deliverClaim(admin: ReturnType<typeof createClient>, claim: ClaimedPush): Promise<'sent' | 'failed'>", 'async function deliverClaim(admin, claim)')
  .replace('let code: string | null = null;', 'let code = null;')
  .replace('let webhook: { action?: string; type?: string; table?: string; record?: Record<string, unknown> };', 'let webhook;')
  .replace('const expiredIds: string[] = [];', 'const expiredIds = [];')
  .replace('let queueId: string | null = null;', 'let queueId = null;')
  .replaceAll('(error as { statusCode?: number })', 'error')
  .replace('claims[0] as ClaimedPush', 'claims[0]')
  .replace('(claim: ClaimedPush)', '(claim)');

let handler;
let claimBatches = [];
let sendFailure = null;
const sent = [];
const completed = [];
const claim = (id, endpoint = 'https://fcm.googleapis.com/fcm/send/device') => ({
  id, token: `token-${id}`, endpoint, p256dh: 'key', auth: 'auth',
  title: 'Marketplace order update', body: 'Your order has an update.',
  url: '#orders', tag: `event-${id}`,
});
const admin = {
  rpc: async (name, args) => {
    if (name === 'wp05_claim_push_deliveries') return { data: claimBatches.shift() || [], error: null };
    if (name === 'wp05_complete_push_delivery') { completed.push(args); return { data: true, error: null }; }
    throw new Error(`Unexpected RPC: ${name}`);
  },
};
const context = vm.createContext({
  Deno: { env: { get: () => 'configured' }, serve: (callback) => { handler = callback; } },
  Response: { json: (body, options = {}) => ({ body, status: options.status || 200 }) },
  createClient: () => admin,
  webpush: {
    setVapidDetails: () => {},
    sendNotification: async (subscription, payload, options) => {
      sent.push({ subscription, payload: JSON.parse(payload), options });
      if (sendFailure) throw sendFailure;
    },
  },
  URL, Date, console,
});
vm.runInContext(source, context, { filename: 'notification-push/index.ts' });
const retryRequest = () => ({ method: 'POST', headers: { get: () => 'configured' },
  text: async () => JSON.stringify({ action: 'retry' }) });

(async () => {
  for (const endpoint of [
    'https://fcm.googleapis.com/fcm/send/device',
    'https://web.push.apple.com/device',
    'https://cloud.notify.windows.com/?token=opaque',
  ]) assert.equal(vm.runInContext(`allowedPushEndpoint(${JSON.stringify(endpoint)})`, context), true);
  for (const endpoint of [
    'http://fcm.googleapis.com/fcm/send/device',
    'https://localhost/private', 'https://127.0.0.1/private',
    'https://fcm.googleapis.com.evil.example/private',
    'https://user@fcm.googleapis.com/private',
  ]) assert.equal(vm.runInContext(`allowedPushEndpoint(${JSON.stringify(endpoint)})`, context), false);

  claimBatches = [[claim('success')], []];
  let result = await handler(retryRequest());
  assert.equal(result.body.sent, 1);
  assert.equal(completed.at(-1).p_result, 'sent');
  assert.equal(sent.at(-1).options.TTL, 3600);
  assert.equal(sent.at(-1).payload.data.url, '#orders');

  sendFailure = { statusCode: 503 };
  claimBatches = [[claim('transient')], []];
  result = await handler(retryRequest());
  assert.equal(result.body.failed, 1);
  assert.equal(completed.at(-1).p_result, 'retry');
  assert.equal(completed.at(-1).p_code, 'http_503');

  sendFailure = { statusCode: 410 };
  claimBatches = [[claim('expired')], []];
  await handler(retryRequest());
  assert.equal(completed.at(-1).p_result, 'invalid');
  assert.equal(completed.at(-1).p_code, 'http_410');

  sendFailure = null;
  const before = sent.length;
  claimBatches = [[claim('unsafe', 'https://localhost/private')], []];
  await handler(retryRequest());
  assert.equal(sent.length, before, 'Unsafe endpoints must never receive an outbound request');
  assert.equal(completed.at(-1).p_code, 'unsafe_endpoint');
  assert.equal(completed.at(-1).p_result, 'invalid');
  console.log('WP05.5 push worker and endpoint validation: pass');
})().catch((error) => { console.error(error); process.exitCode = 1; });
