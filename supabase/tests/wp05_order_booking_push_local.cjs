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
let preferences = {};
let sendCount = 0;
const queued = new Set();
const subscription = { id: 'subscription-1', endpoint: 'https://fcm.googleapis.com/fcm/send/device', p256dh: 'key', auth: 'auth' };

class Query {
  constructor(table) { this.table = table; this.operation = 'select'; this.payload = null; }
  select() { return this; }
  eq() { return this; }
  is() { return this; }
  in() { return this; }
  insert(payload) { this.operation = 'insert'; this.payload = payload; return this; }
  update(payload) { this.operation = 'update'; this.payload = payload; return this; }
  async maybeSingle() {
    if (this.table === 'portal_notification_preferences') return { data: { preferences }, error: null };
    if (this.table === 'portal_push_delivery_queue' && this.operation === 'insert') {
      const key = `${this.payload.notification_id}:${this.payload.subscription_id}`;
      if (queued.has(key)) return { data: null, error: { code: '23505' } };
      queued.add(key);
      return { data: { id: `queue-${queued.size}` }, error: null };
    }
    return { data: null, error: null };
  }
  then(resolve, reject) {
    const data = this.table === 'portal_push_subscriptions' ? [subscription] : null;
    return Promise.resolve({ data, error: null }).then(resolve, reject);
  }
}

const context = vm.createContext({
  Deno: { env: { get: () => 'configured' }, serve: (callback) => { handler = callback; } },
  Response: { json: (body, options = {}) => ({ body, status: options.status || 200 }) },
  createClient: () => ({ from: (table) => new Query(table), rpc: async () => ({ error: { code: 'PGRST202' } }) }),
  webpush: { setVapidDetails: () => {}, sendNotification: async () => { sendCount += 1; } },
  Date,
  URL,
  console,
});
vm.runInContext(source, context, { filename: 'notification-push/index.ts' });

const request = (table, record) => ({
  method: 'POST',
  headers: { get: () => 'configured' },
  text: async () => JSON.stringify({ table, type: 'INSERT', record }),
});
const personalOrder = { id: 'order-event', recipient_user_id: 'customer-1',
  category: 'marketplace_orders', source_type: 'marketplace_order' };
const personalBooking = { id: 'booking-event', recipient_user_id: 'customer-1',
  category: 'service_bookings', source_type: 'hotel_booking' };

(async () => {
  preferences = { orders_services: { browser: true }, marketplace_orders: { browser: false },
    service_bookings: { browser: true } };
  let result = await handler(request('portal_notification_personal', personalOrder));
  assert.equal(result.body.sent, 0, 'Marketplace override must beat legacy combined setting');
  result = await handler(request('portal_notification_personal', personalBooking));
  assert.equal(result.body.sent, 1, 'Service Booking setting must deliver independently');
  assert.equal(sendCount, 1);
  result = await handler(request('portal_notification_personal', personalBooking));
  assert.equal(result.body.duplicate, 1, 'Webhook replay must not resend the same device alert');
  assert.equal(sendCount, 1);

  preferences = { orders_services: { browser: true }, marketplace_orders: { website: false } };
  result = await handler(request('portal_notification_personal', { ...personalOrder, id: 'partial-choice-event' }));
  assert.equal(result.body.sent, 1, 'An absent new browser value inherits the old combined choice');

  preferences = { orders_services: { browser: false }, marketplace_orders: { browser: true } };
  result = await handler(request('portal_notification_personal', personalOrder));
  assert.equal(result.body.sent, 1, 'New Marketplace choice must override legacy false');
  result = await handler(request('portal_notifications', { id: 'legacy-booking',
    recipient_user_id: 'customer-1', event_type: 'service_booking_update' }));
  assert.equal(result.body.sent, 0, 'Old combined choice must still govern unmigrated Service Bookings');

  preferences = { orders_services: { browser: true } };
  result = await handler(request('portal_notifications', { id: 'legacy-order',
    recipient_user_id: 'customer-1', event_type: 'marketplace_order_status' }));
  assert.equal(result.body.sent, 1, 'Existing hosted event path remains supported');
  result = await handler(request('portal_notifications', { id: 'legacy-order',
    recipient_user_id: 'customer-1', event_type: 'marketplace_order_status' }));
  assert.equal(result.body.duplicate, 1, 'Legacy webhook replay is deduplicated after WP05.3');
  result = await handler(request('portal_notification_personal', { ...personalOrder,
    id: 'old-event', created_at: new Date(Date.now() - 25 * 60 * 60_000).toISOString() }));
  assert.equal(result.body.stale, true, 'A replay cannot resend after one-day delivery cleanup');
  console.log('WP05.4 push category and duplicate handling: pass');
})().catch((error) => { console.error(error); process.exitCode = 1; });
