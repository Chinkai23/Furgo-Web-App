// Synthetic in-memory regression; no network or database connection.
const { test, afterEach } = require('node:test');
const harnesses = [];
afterEach(() => { for (const h of harnesses.splice(0)) h.testApi.stopCloudAppData(); });
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function harness({ legacy = true } = {}) {
  let source = fs.readFileSync(require('node:path').join(__dirname, '../../js/app-data-sync.js'), 'utf8');
  source = source.replace(/^import .*;\n/gm, '').replace(/^export /gm, '');
  const recovery = fs.readFileSync(require('node:path').join(__dirname, '../../js/sync-recovery.js'), 'utf8').replace(/^export /gm, '');
  const orders = fs.readFileSync(require('node:path').join(__dirname, '../../js/marketplace-order-reconciliation.js'), 'utf8').replace(/^export /gm, '');
  const help = fs.readFileSync(require('node:path').join(__dirname, '../../js/help-content.js'), 'utf8')
    .replace(/^import .*;\n/gm, '').replace(/^export /gm, '');
  const helpModule = `const { refreshHelpContent, resetHelpContent } = (() => {
    ${help}
    return { refreshHelpContent, resetHelpContent };
  })();`;
  source = recovery + '\n' + orders + '\n' + helpModule + '\n' + source;
  source += '\n;globalThis.testApi = { ready: () => { legacyReady = true; }, loadMarketplaceSupplierContacts, createSupplierContactsSaver, loadVersionedFavorites, saveFavorite, loadVersionedAddresses, createAddressSaver, loadVersionedCart, createCartSaver, loadMaskedPaymentMethods, createMaskedPaymentSaver, loadSubscriptionPreviews, createSubscriptionPreviewSaver, loadVersionedPetCare, createPetCareSaver, deletePetWithCare, applyLegacyRows, reconcileMarketplaceOrders, readMarketplaceOrderCache, cacheSyncedRecords, saveDedicatedBooking, saveOrderRecords, loadCloudAppData, captureCloudSession, installStorageMirror, stopCloudAppData, createSharedAppDataSaver, loadSharedSettings, readSharedAppData, reconcile: () => scheduleSharedSettingsRefresh(sharedSession), refreshMarketplaceCatalogFromDatabase, setOwner: owner => { marketplaceCacheOwner = owner; }, setChannel: channel => { realtimeChannel = channel; }, state: () => ({ activeUserId, activeRole, dedicatedTablesReady, marketplaceCacheOwner }) };';
  class Storage {
    constructor() { this.values = new Map(); }
    getItem(key) { return this.values.has(key) ? this.values.get(key) : null; }
    setItem(key, value) { this.values.set(key, String(value)); }
    removeItem(key) { this.values.delete(key); }
  }
  const calls = [];
  const emitted = [];
  const supabase = {
    removeChannel: channel => { calls.push(['remove', channel]); return Promise.resolve(); },
    from: table => ({ upsert: async payload => { calls.push(['upsert', table, payload]); return { error: null }; } }),
  };
  const context = { document: { hidden: false, addEventListener() {}, removeEventListener() {} }, navigator: { onLine: true }, setInterval: (...args) => { const timer = setInterval(...args); timer.unref(); return timer; }, clearInterval, Storage, localStorage: new Storage(), supabase, structuredClone, console, setTimeout, clearTimeout, Event, window: { dispatchEvent(event) { emitted.push(event); }, addEventListener() {}, removeEventListener() {} },
    CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options.detail; } },
    StorageEvent: class {}, uploadMarketplaceLegacySnapshots() {} };
  vm.runInNewContext(source, context);
  if (legacy) context.testApi.ready();
  const result = { ...context, calls, emitted };
  harnesses.push(result);
  return result;
}

test('stopping a session removes its channel and prevents subsequent mirror writes', async () => {
  const h = harness();
  h.testApi.installStorageMirror('synthetic-user', 'customer');
  h.testApi.setChannel('synthetic-channel');
  h.testApi.stopCloudAppData();
  h.localStorage.setItem('furgo-demo-addresses', '[]');
  await Promise.resolve();
  assert.deepEqual(h.calls, [['remove', 'synthetic-channel']]);
  assert.equal(h.testApi.state().activeUserId, '');
  assert.equal(h.testApi.state().marketplaceCacheOwner, '');
  h.testApi.stopCloudAppData();
  assert.equal(h.calls.length, 1);
});

test('a new session cannot mirror a contained service snapshot', async () => {
  const h = harness();
  h.testApi.installStorageMirror('first', 'customer');
  h.testApi.stopCloudAppData();
  h.testApi.installStorageMirror('second', 'customer');
  h.testApi.ready();
  h.localStorage.setItem('furgo-demo-check-in-tokens', '{}');
  await Promise.resolve();
  assert.equal(h.calls.length, 0);
  assert.ok(h.emitted.some(event => /temporarily unavailable/.test(event.detail)));
});


test('a late catalog response cannot populate a different account cache', async () => {
  const h = harness();
  let resolveQuery;
  h.supabase.from = () => ({ select() { return this; }, eq() { return this; }, is() { return this; }, maybeSingle() { return new Promise(resolve => { resolveQuery = resolve; }); } });
  h.testApi.setOwner('first');
  const pending = h.testApi.refreshMarketplaceCatalogFromDatabase({ expectedOwner: 'first' });
  h.testApi.setOwner('second');
  resolveQuery({ data: { payload: [{ id: 'synthetic-product' }] }, error: null });
  assert.equal(await pending, null);
  assert.equal(h.localStorage.getItem('furgo-demo-marketplace-products'), null);
});

test('out-of-order catalog refresh responses do not replace a newer response', async () => {
  const h = harness();
  const pending = [];
  h.supabase.from = () => ({ select() { return this; }, eq() { return this; }, is() { return this; }, maybeSingle() { return new Promise(resolve => pending.push(resolve)); } });
  h.testApi.setOwner('first');
  const older = h.testApi.refreshMarketplaceCatalogFromDatabase({ expectedOwner: 'first' });
  const newer = h.testApi.refreshMarketplaceCatalogFromDatabase({ expectedOwner: 'first' });
  pending[1]({ data: { payload: [{ id: 'new' }] }, error: null });
  await newer;
  pending[0]({ data: { payload: [{ id: 'old' }] }, error: null });
  assert.equal(await older, null);
  assert.equal(h.localStorage.getItem('furgo-demo-marketplace-products'), '[{"id":"new"}]');
});


test('explicit generic catalog save rejects instead of reporting success', async () => {
  const h = harness();
  h.testApi.installStorageMirror('director', 'director');
  await assert.rejects(h.testApi.createSharedAppDataSaver('furgo-demo-marketplace-products')([]), /catalog controls/);
  assert.equal(h.calls.length, 0);
});

const key = 'furgo-demo-help-center-details';
const firstVersion = '10000000-0000-4000-8000-000000000001';
const nextVersion = '10000000-0000-4000-8000-000000000002';
const sharedRow = (version, payload) => ({
  record_id: `shared:${key}:shared`, scope: 'shared', storage_key: key,
  owner_id: null, sync_version: version, payload,
});

test('save submits the rendered baseline and updates the view only after confirmed persistence', async () => {
  const h = harness();
  h.testApi.installStorageMirror('director', 'director');
  h.testApi.loadSharedSettings([sharedRow(firstVersion, { old: true })]);
  const save = h.testApi.createSharedAppDataSaver(key);
  let resolveRpc;
  h.supabase.rpc = (rpc, args) => {
    assert.equal(rpc, 'save_versioned_shared_app_data');
    assert.equal(args.p_expected_version, firstVersion);
    assert.equal(args.p_actor, 'director');
    return new Promise(resolve => { resolveRpc = resolve; });
  };
  const pending = save({ new: true });
  assert.equal(h.testApi.readSharedAppData(key), '{"old":true}');
  resolveRpc({ data: nextVersion, error: null });
  await pending;
  assert.equal(h.testApi.readSharedAppData(key), '{"new":true}');
});

test('a server conflict rejects the save and preserves the baseline', async () => {
  const h = harness();
  h.testApi.installStorageMirror('director', 'director');
  h.testApi.loadSharedSettings([sharedRow(firstVersion, { old: true })]);
  h.supabase.rpc = async () => ({ error: { code: 'PT409' } });
  await assert.rejects(h.testApi.createSharedAppDataSaver(key)({ stale: true }), /Reload to review/);
  assert.equal(h.testApi.readSharedAppData(key), '{"old":true}');
});

test('a desktop editor never silently substitutes a version loaded after rendering', async () => {
  const h = harness();
  h.testApi.installStorageMirror('director', 'director');
  h.testApi.loadSharedSettings([sharedRow(firstVersion, { old: true })]);
  const save = h.testApi.createSharedAppDataSaver(key);
  h.testApi.loadSharedSettings([sharedRow(nextVersion, { other: true })]);
  let writes = 0;
  h.supabase.rpc = async () => { writes += 1; return { data: nextVersion }; };
  await assert.rejects(save({ stale: true }), /changed while you were editing/);
  assert.equal(writes, 0);
});

test('a lost save response requires reload and does not resend the draft', async () => {
  const h = harness();
  h.testApi.installStorageMirror('director', 'director');
  h.testApi.loadSharedSettings([sharedRow(firstVersion, { old: true })]);
  const save = h.testApi.createSharedAppDataSaver(key);
  let writes = 0;
  h.supabase.rpc = async () => { writes += 1; throw Error('synthetic connection loss'); };
  await assert.rejects(save({ proposed: true }), /could not be confirmed/);
  await assert.rejects(save({ proposed: true }), /Reload when connected/);
  assert.equal(writes, 1);
  assert.equal(h.testApi.readSharedAppData(key), '{"old":true}');
});

test('a prior session draft cannot submit or cache a response after an account switch', async () => {
  const h = harness();
  h.testApi.installStorageMirror('first', 'director');
  h.testApi.loadSharedSettings([sharedRow(firstVersion, { old: true })]);
  const save = h.testApi.createSharedAppDataSaver(key);
  let resolveRpc;
  let writes = 0;
  h.supabase.rpc = () => { writes += 1; return new Promise(resolve => { resolveRpc = resolve; }); };
  const pending = save({ proposed: true });
  h.testApi.stopCloudAppData();
  h.testApi.installStorageMirror('second', 'director');
  h.testApi.loadSharedSettings([sharedRow(nextVersion, { other: true })]);
  resolveRpc({ data: nextVersion });
  await assert.rejects(pending, /session changed/);
  await assert.rejects(save({ proposed: true }), /session changed/);
  assert.equal(writes, 1);
  assert.equal(h.testApi.readSharedAppData(key), '{"other":true}');
});

test('legacy browser data and failed version reads never seed a setting', async () => {
  const h = harness();
  h.localStorage.values.set(key, '{"legacy":true}');
  h.testApi.installStorageMirror('director', 'director');
  h.localStorage.setItem(key, '{"attempt":true}');
  h.localStorage.removeItem(key);
  assert.equal(h.localStorage.getItem(key), '{"legacy":true}');
  assert.equal(h.testApi.readSharedAppData(key), null);
  h.testApi.loadSharedSettings([sharedRow(undefined, { original: true })]);
  assert.equal(h.testApi.readSharedAppData(key), '{"original":true}');
  await assert.rejects(h.testApi.createSharedAppDataSaver(key)({ stale: true }), /Online settings are unavailable/);
  assert.deepEqual(h.calls, []);
});

test('duplicate refresh requests coalesce and a missed notification is reconciled by a cloud read', async () => {
  const h = harness();
  h.testApi.installStorageMirror('customer', 'customer');
  h.testApi.loadSharedSettings([sharedRow(firstVersion, { old: true })]);
  const reconciled = new Promise(resolve => {
    h.window.dispatchEvent = resolve;
  });
  let reads = 0;
  h.supabase.from = () => ({
    select() { return this; },
    async in() { reads += 1; return { data: [sharedRow(nextVersion, { fresh: true })] }; },
  });
  h.testApi.reconcile();
  h.testApi.reconcile();
  await reconciled;
  assert.equal(reads, 1);
  assert.equal(h.testApi.readSharedAppData(key), '{"fresh":true}');
});

test('Pet Taxi save form displays the conflict and does not run its success audit', async () => {
  const h = harness();
  const taxiKey = 'furgo-demo-pet-taxi-settings';
  h.testApi.installStorageMirror('director', 'director');
  h.testApi.loadSharedSettings([{
    ...sharedRow(firstVersion, {}), record_id: `shared:${taxiKey}:shared`, storage_key: taxiKey,
  }]);
  h.supabase.rpc = async () => ({ error: { code: 'PT409' } });
  const source = fs.readFileSync(require('node:path').join(__dirname, '../../js/pages/admin-pet-taxi.js'), 'utf8')
    .replace(/^import .*;\n/gm, '').replace(/^export /gm, '');
  const handlers = new Map();
  const feedback = {};
  const route = { querySelector: (selector) => ({
    value: { '[data-taxi-area]': 'Synthetic', '[data-taxi-outlet]': 'Fixture', '[data-taxi-fare]': '15' }[selector],
  }) };
  const form = {
    querySelector: (selector) => ({
      '[data-taxi-schedule-list]': { querySelectorAll: () => [] },
      '[data-taxi-route-list]': { querySelectorAll: (sel) => sel === '.admin-pet-taxi-route-row' ? [route] : [] },
      '[data-admin-pet-taxi-feedback]': feedback,
    }[selector]),
    querySelectorAll: () => [{ value: '10:00' }],
    addEventListener: (event, handler) => handlers.set(event, handler),
    reportValidity: () => true,
  };
  let audits = 0;
  vm.runInNewContext(source + '\nsetupAdminPetTaxi();', {
    document: { querySelector: () => form }, petTaxiSettingsKey: taxiKey,
    loadGroomingSettings: () => ({ outlets: [] }), loadPetTaxiSettings: () => ({}),
    createSharedAppDataSaver: h.testApi.createSharedAppDataSaver,
    recordAdminAction: () => { audits += 1; },
  });
  await handlers.get('submit')({ preventDefault() {} });
  assert.match(feedback.textContent, /Reload to review/);
  assert.doesNotMatch(feedback.textContent, /settings saved/);
  assert.equal(audits, 0);
});

test('business storage excludes legacy disk data and drops the previous account view', () => {
  const h = harness();
  const key = 'furgo-demo-hotel-bookings';
  h.localStorage.values.set(key, '[{"private":"old disk"}]');
  h.testApi.installStorageMirror('first', 'customer');
  assert.equal(h.localStorage.getItem(key), null);
  h.testApi.cacheSyncedRecords(key, [{private:'first session'}], {notify:false});
  assert.match(h.localStorage.getItem(key), /first session/);
  h.testApi.stopCloudAppData();
  h.testApi.installStorageMirror('second', 'customer');
  assert.equal(h.localStorage.getItem(key), null);
  assert.match(h.localStorage.values.get(key), /old disk/);
});

test('permission failure on app_data loads no disk fallback and prevents unconfirmed writes', async () => {
  const h = harness({ legacy: false });
  const key = 'furgo-demo-check-in-tokens';
  h.localStorage.values.set(key, '{"private":"legacy"}');
  const reads = [];
  h.supabase.from = (table) => {
    reads.push(table);
    const result = (data, error = null, status = 200) => ({ data, error, status });
    return {
      select() { return this; }, eq() { return this; }, order() { return this; }, is() { return this; },
      maybeSingle() { return Promise.resolve(result(null)); },
      in() { return Promise.resolve(result([])); },
      range() { return Promise.resolve({ data: [], count: 0 }); },
      not() { return Promise.resolve(result(null, { code: '42501', message: 'synthetic private detail' }, 403)); },
      then(resolve) { resolve(result([])); },
      upsert() { throw Error('unconfirmed cloud record was written'); },
    };
  };
  h.supabase.channel = () => ({ on() { return this; }, subscribe() { return this; } });
  h.supabase.rpc = async () => ({ data: [] });
  await h.testApi.loadCloudAppData('second', 'customer');
  assert.equal(h.localStorage.getItem(key), null);
  assert.ok(reads.includes('grooming_bookings'));
  assert.ok(h.emitted.some(event => /could not access/.test(event.detail)));
  assert.ok(!h.emitted.some(event => /synthetic private/.test(event.detail)));
  h.localStorage.setItem(key, '[]');
  await Promise.resolve();
  assert.ok(h.emitted.some(event => /temporarily unavailable/i.test(event.detail)));
});

test('contained service writes emit visible unavailable guidance', async () => {
  const h = harness();
  h.testApi.installStorageMirror('current', 'customer');
  h.supabase.from = () => ({ upsert: async () => ({ error: { code: '42501' } }) });
  h.localStorage.setItem('furgo-demo-check-in-tokens', '{}');
  await new Promise(resolve => setImmediate(resolve));
  assert.ok(h.emitted.some(event => event.type === 'furgo-sync-status' && /temporarily unavailable/.test(event.detail)));
});

test('signed-out cart starts empty and stays separate from authenticated cart data', () => {
  const h = harness();
  const key = 'furgo-demo-marketplace-cart';
  h.localStorage.values.set(key, '["legacy cart"]');
  assert.equal(h.localStorage.getItem(key), null);
  h.localStorage.setItem(key, '["guest cart"]');
  assert.equal(h.localStorage.getItem(key), '["guest cart"]');
  h.testApi.stopCloudAppData();
  h.testApi.installStorageMirror('new-user', 'customer');
  assert.equal(h.localStorage.getItem(key), null);
  assert.equal(h.localStorage.values.get(key), '["legacy cart"]');
});

test('a failed snapshot and a late overlapping read leave the confirmed Marketplace cache intact', async () => {
  const h = harness();
  const key = 'furgo-demo-marketplace-orders';
  h.testApi.installStorageMirror('first', 'customer');
  h.testApi.setOwner('first');
  h.testApi.cacheSyncedRecords(key, [
    { id: 'a', _orderVersion: 1, items: [{ allocation: 'original' }] },
    { id: 'b', _orderVersion: 4, paymentStatus: 'Paid' },
  ]);
  let oldRead;
  let failReturns = false;
  let orderReads = 0;
  const order = (version) => ({ id: 'a', order_version: version, payment_status: 'Paid' });
  h.supabase.from = (table) => ({
    select() { return this; }, eq() { return this; }, in() { return this; }, order() { return this; },
    range() {
      if (table === 'marketplace_orders') {
        if (++orderReads === 1) return new Promise(resolve => { oldRead = resolve; });
        return Promise.resolve({ data: [order(3)], count: 1 });
      }
      if (table === 'marketplace_item_returns' && failReturns) return Promise.resolve({ error: Error('partial result') });
      if (table === 'marketplace_item_returns') {
        return Promise.resolve({ data: [{ order_id: 'a', line_number: 1, id: 'return-a', status: 'Requested' }], count: 1 });
      }
      return Promise.resolve({ data: [{ order_id: 'a', line_number: 1, item: { allocation: 'confirmed' } }], count: 1 });
    },
  });
  const older = h.testApi.reconcileMarketplaceOrders('first', 'customer', ['a']);
  assert.equal(await h.testApi.reconcileMarketplaceOrders('first', 'customer', ['a']), true);
  oldRead({ data: [order(2)], count: 1 });
  assert.equal(await older, false);
  const confirmed = h.testApi.readMarketplaceOrderCache();
  const changed = confirmed.find((row) => row.id === 'a');
  assert.equal(changed._orderVersion, 3);
  assert.equal(changed.paymentStatus, 'Paid');
  assert.equal(changed.items[0].allocation, 'confirmed');
  assert.equal(changed.items[0].returnRequest.id, 'return-a');
  assert.equal(confirmed.find((row) => row.id === 'b').paymentStatus, 'Paid');
  failReturns = true;
  await assert.rejects(h.testApi.reconcileMarketplaceOrders('first', 'customer'), /partial result/);
  assert.deepEqual(h.testApi.readMarketplaceOrderCache(), confirmed);
});


test('supplier contacts require an authoritative baseline and storage hydration never writes', async () => {
  const h = harness(); h.testApi.installStorageMirror('manager', 'manager');
  h.localStorage.setItem('furgo-demo-marketplace-suppliers', '[{"name":"cached"}]');
  h.localStorage.removeItem('furgo-demo-marketplace-suppliers');
  await assert.rejects(h.testApi.createSupplierContactsSaver()([]), /not ready/);
  assert.equal(h.calls.length, 0);
  h.supabase.from = () => ({ select() { return this; }, eq() { return this; }, async maybeSingle() { return { error: new Error('offline') }; } });
  await assert.rejects(h.testApi.loadMarketplaceSupplierContacts('manager'), /offline/);
  await assert.rejects(h.testApi.createSupplierContactsSaver()([]), /not ready/);
});

test('supplier contacts send the loaded version and conflict disables retry', async () => {
  const h = harness(); h.testApi.installStorageMirror('manager', 'manager');
  h.supabase.from = () => ({ select() { return this; }, eq() { return this; }, async maybeSingle() { return { data: { contacts: [{ name: 'server' }], sync_version: 'v1' } }; } });
  await h.testApi.loadMarketplaceSupplierContacts('manager');
  h.supabase.rpc = async (name, args) => { assert.equal(name, 'save_versioned_supplier_contacts'); assert.equal(args.p_actor, 'manager'); assert.equal(args.p_expected_version, 'v1'); return { error: { code: 'PT409' } }; };
  await assert.rejects(h.testApi.createSupplierContactsSaver()([{ name: 'edit' }]), /changed/);
  await assert.rejects(h.testApi.createSupplierContactsSaver()([{ name: 'edit' }]), /not ready/);
  assert.match(h.localStorage.getItem('furgo-demo-marketplace-suppliers'), /server/);
});

test('supplier contacts discard delayed loads after account switch', async () => {
  const h = harness(); h.testApi.installStorageMirror('first', 'manager');
  let resolve; h.supabase.from = () => ({ select() { return this; }, eq() { return this; }, maybeSingle() { return new Promise(r => { resolve = r; }); } });
  const pending = h.testApi.loadMarketplaceSupplierContacts('manager');
  h.testApi.stopCloudAppData(); h.testApi.installStorageMirror('second', 'manager');
  resolve({ data: { contacts: [{ name: 'old' }], sync_version: 'v1' } }); await pending;
  assert.equal(h.localStorage.getItem('furgo-demo-marketplace-suppliers'), null);
  await assert.rejects(h.testApi.createSupplierContactsSaver()([]), /not ready/);
});

test('supplier contacts cache only confirmed explicit saves', async () => {
  const h = harness(); h.testApi.installStorageMirror('manager', 'manager');
  h.supabase.from = () => ({ select() { return this; }, eq() { return this; }, async maybeSingle() { return { data: null }; } });
  await h.testApi.loadMarketplaceSupplierContacts('manager');
  h.supabase.rpc = async (name, args) => { assert.equal(args.p_expected_version, null); return { data: 'v2' }; };
  await h.testApi.createSupplierContactsSaver()([{ name: 'new' }]);
  assert.match(h.localStorage.getItem('furgo-demo-marketplace-suppliers'), /new/);
});

test('supplier contact drafts cannot adopt a later refreshed version', async () => {
  const h = harness(); h.testApi.installStorageMirror('manager', 'manager');
  let version = 'v1';
  h.supabase.from = () => ({ select() { return this; }, eq() { return this; }, async maybeSingle() { return { data: { contacts: [], sync_version: version } }; } });
  await h.testApi.loadMarketplaceSupplierContacts('manager');
  const saveDraft = h.testApi.createSupplierContactsSaver();
  version = 'v2'; await h.testApi.loadMarketplaceSupplierContacts('manager');
  await assert.rejects(saveDraft([{ name: 'stale' }]), /not ready/);
});


test('favorites hydration is read only and an intentional save awaits confirmation', async () => {
  const h = harness(); const key = 'furgo-demo-marketplace-favorites'; h.testApi.installStorageMirror('buyer', 'customer');
  h.supabase.from = () => ({ select() { return this; }, eq() { return this; }, async in() { return { data: [{ record_id: `customer:${key}:buyer`, storage_key: key, payload: ['old'], sync_version: 'v1' }] }; } });
  await h.testApi.loadVersionedFavorites('buyer'); assert.equal(h.localStorage.getItem(key), '["old"]'); assert.equal(h.calls.length, 0);
  let resolve; h.supabase.rpc = (name, args) => { assert.equal(name, 'save_versioned_favorites'); assert.equal(args.p_actor, 'buyer'); assert.equal(args.p_expected_version, 'v1'); return new Promise(r => { resolve = r; }); };
  const pending = h.testApi.saveFavorite(key, ['new'], '["old"]'); assert.equal(h.localStorage.getItem(key), '["old"]'); resolve({ data: 'v2' }); await pending;
  assert.equal(h.localStorage.getItem(key), '["new"]');
});

test('favorite save failure or conflict preserves cache and prevents retry without reload', async () => {
  const h = harness(); const key = 'furgo-demo-local-finder-favorites'; h.testApi.installStorageMirror('buyer', 'customer');
  h.supabase.from = () => ({ select() { return this; }, eq() { return this; }, async in() { return { data: [] }; } });
  await h.testApi.loadVersionedFavorites('buyer'); h.supabase.rpc = async () => ({ error: { code: 'PT409' } });
  await assert.rejects(h.testApi.saveFavorite(key, ['x'], '[]'), /changed elsewhere/);
  assert.equal(h.localStorage.getItem(key), '[]'); await assert.rejects(h.testApi.saveFavorite(key, ['x'], '[]'), /not ready/);
});

test('favorite stale reads and responses cannot cross account changes', async () => {
  const h = harness(); const key = 'furgo-demo-marketplace-favorites'; h.testApi.installStorageMirror('a', 'customer');
  let resolve; h.supabase.from = () => ({ select() { return this; }, eq() { return this; }, in() { return new Promise(r => { resolve = r; }); } });
  const pending = h.testApi.loadVersionedFavorites('a'); h.testApi.stopCloudAppData(); h.testApi.installStorageMirror('b', 'customer');
  resolve({ data: [{ record_id: `customer:${key}:a`, storage_key: key, payload: ['old'], sync_version: 'v1' }] }); await pending;
  assert.equal(h.localStorage.getItem(key), null); await assert.rejects(h.testApi.saveFavorite(key, ['x'], '[]'), /not ready/);
});

test('favorites ignore cache writes and rejected or stale baselines', async () => {
  const h = harness(); const key = 'furgo-demo-marketplace-favorites'; h.testApi.installStorageMirror('a', 'customer');
  h.localStorage.setItem(key, '["cache"]'); await Promise.resolve(); assert.equal(h.calls.length, 0);
  h.supabase.from = () => ({ select() { return this; }, eq() { return this; }, async in() { return { error: new Error('offline') }; } });
  await assert.rejects(h.testApi.loadVersionedFavorites('a'), /offline/); await assert.rejects(h.testApi.saveFavorite(key, ['x'], '["cache"]'), /not ready/);
});

test('late favorite save response cannot publish into another session', async () => {
  const h = harness(); const key = 'furgo-demo-marketplace-favorites'; h.testApi.installStorageMirror('a', 'customer');
  h.supabase.from = () => ({ select() { return this; }, eq() { return this; }, async in() { return { data: [] }; } });
  await h.testApi.loadVersionedFavorites('a'); let resolve; h.supabase.rpc = () => new Promise(r => { resolve = r; });
  const pending = h.testApi.saveFavorite(key, ['x'], '[]'); h.testApi.stopCloudAppData(); h.testApi.installStorageMirror('b', 'customer'); resolve({ data: 'v' });
  await assert.rejects(pending, /session changed/); assert.equal(h.localStorage.getItem(key), null);
});


test('address hydration is cache-only and saves await the versioned document RPC', async () => {
  const h = harness(); const key = 'furgo-demo-addresses'; h.testApi.installStorageMirror('buyer', 'customer');
  h.supabase.from = () => ({ select() { return this; }, eq() { return this; }, async maybeSingle() { return { data: { record_id: `customer:${key}:buyer`, payload: [{ street: 'old' }], sync_version: 'v1' } }; } });
  await h.testApi.loadVersionedAddresses('buyer'); assert.equal(h.calls.length, 0);
  let resolve; h.supabase.rpc = (name, args) => { assert.equal(name, 'save_versioned_customer_document'); assert.equal(args.p_actor, 'buyer'); assert.equal(args.p_expected_version, 'v1'); return new Promise(r => { resolve = r; }); };
  const pending = h.testApi.createAddressSaver()([{ street: 'new' }]); assert.match(h.localStorage.getItem(key), /old/); resolve({ data: 'v2' }); await pending;
  assert.match(h.localStorage.getItem(key), /new/);
});
test('address failure and conflicts preserve the prior cache and invalidate the draft', async () => {
  const h = harness(); const key = 'furgo-demo-addresses'; h.testApi.installStorageMirror('buyer', 'customer');
  h.supabase.from = () => ({ select() { return this; }, eq() { return this; }, async maybeSingle() { return { data: null }; } });
  await h.testApi.loadVersionedAddresses('buyer'); const save = h.testApi.createAddressSaver(); h.supabase.rpc = async () => ({ error: { code: 'PT409' } });
  await assert.rejects(save([{ street: 'draft' }]), /changed elsewhere/); assert.equal(h.localStorage.getItem(key), '[]');
  await assert.rejects(save([{ street: 'draft' }]), /unavailable/);
});
test('address reads and writes never cross account changes', async () => {
  const h = harness(); const key = 'furgo-demo-addresses'; h.testApi.installStorageMirror('a', 'customer');
  let resolve; h.supabase.from = () => ({ select() { return this; }, eq() { return this; }, maybeSingle() { return new Promise(r => { resolve = r; }); } });
  const load = h.testApi.loadVersionedAddresses('a'); h.testApi.stopCloudAppData(); h.testApi.installStorageMirror('b', 'customer');
  resolve({ data: { record_id: `customer:${key}:a`, payload: [{ street: 'a' }], sync_version: 'v1' } }); await load;
  assert.equal(h.localStorage.getItem(key), null); await assert.rejects(h.testApi.createAddressSaver()([]), /unavailable/);
});
test('an address draft cannot adopt a newer loaded version', async () => {
  const h = harness(); const key = 'furgo-demo-addresses'; h.testApi.installStorageMirror('buyer', 'customer'); let version = 'v1';
  h.supabase.from = () => ({ select() { return this; }, eq() { return this; }, async maybeSingle() { return { data: { record_id: `customer:${key}:buyer`, payload: [], sync_version: version } }; } });
  await h.testApi.loadVersionedAddresses('buyer'); const save = h.testApi.createAddressSaver(); version = 'v2'; await h.testApi.loadVersionedAddresses('buyer');
  await assert.rejects(save([{ street: 'stale' }]), /changed/);
});
test('storage mutation and failed address reads never send address writes', async () => {
  const h = harness(); h.testApi.installStorageMirror('buyer', 'customer'); h.localStorage.setItem('furgo-demo-addresses', '[]');
  h.supabase.from = () => ({ select() { return this; }, eq() { return this; }, async maybeSingle() { return { error: new Error('offline') }; } });
  await assert.rejects(h.testApi.loadVersionedAddresses('buyer'), /offline/); await assert.rejects(h.testApi.createAddressSaver()([]), /unavailable/); assert.equal(h.calls.length, 0);
});


test('cart hydration is read only and saves wait for version confirmation', async () => {
  const h = harness(); const key = 'furgo-demo-marketplace-cart'; h.testApi.installStorageMirror('buyer', 'customer');
  h.supabase.from = () => ({ select() { return this; }, eq() { return this; }, async maybeSingle() { return { data: { record_id: `customer:${key}:buyer`, payload: [{ productId: 'old' }], sync_version: 'v1' } }; } });
  await h.testApi.loadVersionedCart('buyer'); let resolve; h.supabase.rpc = (name, args) => { assert.equal(name, 'save_versioned_marketplace_cart'); assert.equal(args.p_actor, 'buyer'); assert.equal(args.p_expected_version, 'v1'); return new Promise(r => { resolve = r; }); };
  const pending = h.testApi.createCartSaver()([{ productId: 'new' }]); assert.match(h.localStorage.getItem(key), /old/); resolve({ data: 'v2' }); await pending; assert.match(h.localStorage.getItem(key), /new/);
});
test('cart conflicts keep the cache and prevent replay until reload', async () => {
  const h = harness(); h.testApi.installStorageMirror('buyer', 'customer');
  h.supabase.from = () => ({ select() { return this; }, eq() { return this; }, async maybeSingle() { return { data: null }; } });
  await h.testApi.loadVersionedCart('buyer'); h.supabase.rpc = async () => ({ error: { code: 'PT409' } });
  await assert.rejects(h.testApi.createCartSaver()([{ productId: 'x' }]), /changed elsewhere/); assert.equal(h.localStorage.getItem('furgo-demo-marketplace-cart'), '[]');
  await assert.rejects(h.testApi.createCartSaver()([]), /unavailable/);
});
test('late cart confirmation does not write into a new account', async () => {
  const h = harness(); h.testApi.installStorageMirror('a', 'customer');
  h.supabase.from = () => ({ select() { return this; }, eq() { return this; }, async maybeSingle() { return { data: null }; } });
  await h.testApi.loadVersionedCart('a'); let resolve; h.supabase.rpc = () => new Promise(r => { resolve = r; });
  const pending = h.testApi.createCartSaver()([{ productId: 'x' }]); h.testApi.stopCloudAppData(); h.testApi.installStorageMirror('b', 'customer'); resolve({ data: 'v2' });
  await assert.rejects(pending, /session changed/); assert.equal(h.localStorage.getItem('furgo-demo-marketplace-cart'), null);
});
test('cart cache writes never sync implicitly and guest saves stay local', async () => {
  const h = harness(); h.testApi.installStorageMirror('a', 'customer'); h.localStorage.setItem('furgo-demo-marketplace-cart', '[]'); assert.equal(h.calls.length, 0);
  h.testApi.stopCloudAppData(); await h.testApi.createCartSaver()([{ productId: 'guest' }]); assert.match(h.localStorage.getItem('furgo-demo-marketplace-cart'), /guest/); assert.equal(h.calls.length, 0);
});

test('late address confirmation cannot populate a different account', async () => {
  const h = harness(); h.testApi.installStorageMirror('a', 'customer');
  h.supabase.from = () => ({ select() { return this; }, eq() { return this; }, async maybeSingle() { return { data: null }; } });
  await h.testApi.loadVersionedAddresses('a'); let resolve; h.supabase.rpc = () => new Promise(r => { resolve = r; });
  const pending = h.testApi.createAddressSaver()([{ street: 'private' }]); h.testApi.stopCloudAppData(); h.testApi.installStorageMirror('b', 'customer'); resolve({ data: 'v2' });
  await assert.rejects(pending, /session changed/); assert.equal(h.localStorage.getItem('furgo-demo-addresses'), null);
});


test('Pet Care hydration never writes and intentional saves await version confirmation', async () => {
  const h = harness(); const key = 'furgo-demo-pet-records'; h.testApi.installStorageMirror('owner', 'customer');
  h.supabase.from = () => ({ select() { return this; }, eq() { return this; }, async in() { return { data: [{ record_id: `customer:${key}:owner`, storage_key:key, payload: {pet:[{date:'old'}]}, sync_version:'v1' }] }; } });
  await h.testApi.loadVersionedPetCare('owner'); assert.equal(h.calls.length, 0);
  let resolve; h.supabase.rpc = (name, args) => { assert.equal(name, 'save_versioned_customer_document'); assert.equal(args.p_actor, 'owner'); assert.equal(args.p_expected_version, 'v1'); return new Promise(r => { resolve = r; }); };
  const pending = h.testApi.createPetCareSaver(key)({ pet: [{date:'new'}] }); assert.match(h.localStorage.getItem(key), /old/); resolve({data:'v2'}); await pending; assert.match(h.localStorage.getItem(key), /new/);
});
test('Pet Care failed loads and conflicts cannot seed or replay', async () => {
  const h = harness(); const key = 'furgo-demo-pet-reminders'; h.testApi.installStorageMirror('owner', 'customer');
  h.localStorage.setItem(key, '{}'); assert.equal(h.calls.length, 0);
  h.supabase.from = () => ({ select() { return this; }, eq() { return this; }, async in() { return {error: new Error('offline')}; } });
  await assert.rejects(h.testApi.loadVersionedPetCare('owner'), /offline/); await assert.rejects(h.testApi.createPetCareSaver(key)({pet:{}}), /unavailable/);
  h.supabase.from = () => ({ select() { return this; }, eq() { return this; }, async in() { return {data: []}; } });
  await h.testApi.loadVersionedPetCare('owner'); h.supabase.rpc = async () => ({error: {code:'PT409'}});
  await assert.rejects(h.testApi.createPetCareSaver(key)({pet:{}}), /changed elsewhere/); await assert.rejects(h.testApi.createPetCareSaver(key)({pet:{}}), /unavailable/);
});
test('a late Pet Care response cannot populate or write a switched account', async () => {
  const h = harness(); const key = 'furgo-demo-pet-assistant-preferences'; h.testApi.installStorageMirror('a', 'customer');
  h.supabase.from = () => ({ select() { return this; }, eq() { return this; }, async in() { return {data: []}; } });
  await h.testApi.loadVersionedPetCare('a'); let resolve; h.supabase.rpc = () => new Promise(r => {resolve = r;});
  const pending = h.testApi.createPetCareSaver(key)({selectedPetId:'p'}); h.testApi.stopCloudAppData(); h.testApi.installStorageMirror('b','customer'); resolve({data:'v2'});
  await assert.rejects(pending, /session changed/); assert.equal(h.localStorage.getItem(key), null);
});
test('Pet Care drafts cannot use a newer refreshed version', async () => {
  const h = harness(); const key = 'furgo-demo-pet-records'; h.testApi.installStorageMirror('a','customer'); let version='v1';
  h.supabase.from = () => ({ select(){return this;}, eq(){return this;}, async in(){return {data:[{record_id:`customer:${key}:a`, storage_key:key, payload:{}, sync_version:version}]};} });
  await h.testApi.loadVersionedPetCare('a'); const save = h.testApi.createPetCareSaver(key); version='v2'; await h.testApi.loadVersionedPetCare('a');
  await assert.rejects(save({pet:[]}), /changed/);
});


test('pet deletion sends all baselines to one RPC and keeps cache on failure', async () => {
  const h = harness(); h.testApi.installStorageMirror('a','customer');
  h.supabase.from = () => ({ select(){return this;}, eq(){return this;}, async in(){return {data:[]};} });
  await h.testApi.loadVersionedPetCare('a'); h.supabase.rpc = async (name,args) => { assert.equal(name,'delete_pet_with_care'); assert.equal(args.p_actor,'a'); assert.equal(Object.keys(args.p_expected_versions).length,3); return {error:{code:'PT409'}}; };
  await assert.rejects(h.testApi.deletePetWithCare('pet','pet-version'), /could not be confirmed/);
  assert.equal(h.localStorage.getItem('furgo-demo-pet-records'), '{}');
});
test('pet deletion blocks legacy data without an authoritative record', async () => {
  const h = harness(); h.testApi.installStorageMirror('a','customer');
  h.localStorage.setItem('furgo-pet-records-pet','[{"date":"old"}]');
  h.supabase.from = () => ({ select(){return this;}, eq(){return this;}, async in(){return {data:[]};} });
  await h.testApi.loadVersionedPetCare('a');
  await assert.rejects(h.testApi.deletePetWithCare('pet','pet-version'), /Legacy/); assert.equal(h.calls.length,0);
});

test('late Pet Care hydration is discarded after switching accounts', async () => {
  const h = harness(); const key='furgo-demo-pet-records'; h.testApi.installStorageMirror('a','customer'); let resolve;
  h.supabase.from = () => ({select(){return this;},eq(){return this;},in(){return new Promise(r=>{resolve=r;});}});
  const pending=h.testApi.loadVersionedPetCare('a'); h.testApi.stopCloudAppData(); h.testApi.installStorageMirror('b','customer');
  resolve({data:[{record_id:`customer:${key}:a`,storage_key:key,payload:{pet:[{date:'private'}]},sync_version:'v1'}]}); await pending;
  assert.equal(h.localStorage.getItem(key),null); await assert.rejects(h.testApi.createPetCareSaver(key)({}),/unavailable/);
});
test('tampered Pet Care cache cannot become an authoritative save baseline', async () => {
  const h = harness(); const key='furgo-demo-pet-records'; h.testApi.installStorageMirror('a','customer');
  h.supabase.from = () => ({select(){return this;},eq(){return this;},async in(){return {data:[]};}});
  await h.testApi.loadVersionedPetCare('a'); h.localStorage.setItem(key,'{"pet":[]}');
  await assert.rejects(h.testApi.createPetCareSaver(key)({pet:[]}),/changed/); assert.equal(h.calls.length,0);
});

test('chat history loads as cache-only and preserves other pets on explicit save', async () => {
  const h=harness(); const key='furgo-pet-assistant-preview-history'; h.testApi.installStorageMirror('owner','customer');
  h.supabase.from=()=>({select(){return this;},eq(){return this;},async in(){return {data:[{record_id:`customer:${key}:owner`,storage_key:key,payload:{other:[{text:'keep'}]},sync_version:'v1'}]};}});
  await h.testApi.loadVersionedPetCare('owner'); assert.equal(h.calls.length,0);
  h.supabase.rpc=async (name,args)=>{assert.equal(args.p_key,key);assert.equal(args.p_expected_version,'v1');assert.equal(args.p_payload.other[0].text,'keep');return {data:'v2'};};
  const payload=JSON.parse(h.localStorage.getItem(key));payload.pet=[{text:'new'}];await h.testApi.createPetCareSaver(key)(payload);
  assert.match(h.localStorage.getItem(key),/keep/);assert.match(h.localStorage.getItem(key),/new/);
});
test('chat history conflict and account switch fail closed', async () => {
  const h=harness(); const key='furgo-pet-assistant-preview-history';h.testApi.installStorageMirror('a','customer');
  h.supabase.from=()=>({select(){return this;},eq(){return this;},async in(){return {data:[]};}});await h.testApi.loadVersionedPetCare('a');
  h.supabase.rpc=async()=>({error:{code:'PT409'}});await assert.rejects(h.testApi.createPetCareSaver(key)({pet:[]}),/changed elsewhere/);
  await h.testApi.loadVersionedPetCare('a');let resolve;h.supabase.rpc=()=>new Promise(r=>{resolve=r;});const pending=h.testApi.createPetCareSaver(key)({pet:[]});h.testApi.stopCloudAppData();h.testApi.installStorageMirror('b','customer');resolve({data:'v2'});await assert.rejects(pending,/session changed/);assert.equal(h.localStorage.getItem(key),null);
});

test('confirmed pet deletion calls atomic RPC and retains Storage objects', async () => {
  const h=harness();h.testApi.installStorageMirror('a','customer');let storageCalls=0;
  h.supabase.storage={from(){storageCalls++;throw Error('Storage must be retained');}};
  h.supabase.from=()=>({select(){return this;},eq(){return this;},async in(){return {data:[]};}});
  await h.testApi.loadVersionedPetCare('a');h.supabase.rpc=async (name,args)=>{assert.equal(name,'delete_pet_with_care');assert.equal(args.p_expected_pet_version,'v1');return {data:'pet'};};
  await h.testApi.deletePetWithCare('pet','v1');assert.equal(storageCalls,0);
});


test('masked payment hydration is read-only and intentional saves await confirmation', async () => {
  const h=harness(); const key='furgo-demo-payment-methods';h.testApi.installStorageMirror('a','customer');
  const card={type:'card',brand:'Visa',lastFour:'1234',default:true};
  h.supabase.from=()=>({select(){return this;},eq(){return this;},async maybeSingle(){return {data:{record_id:`customer:${key}:a`,payload:[card],sync_version:'v1'}};}});
  await h.testApi.loadMaskedPaymentMethods('a');assert.equal(h.calls.length,0);let resolve;
  h.supabase.rpc=(name,args)=>{assert.equal(name,'save_versioned_customer_document');assert.equal(args.p_actor,'a');assert.equal(args.p_expected_version,'v1');return new Promise(r=>{resolve=r;});};
  const pending=h.testApi.createMaskedPaymentSaver()([]);assert.match(h.localStorage.getItem(key),/1234/);resolve({data:'v2'});await pending;assert.equal(h.localStorage.getItem(key),'[]');
});
test('payment loader rejects sensitive legacy fields without publishing them', async()=>{
  const h=harness();const key='furgo-demo-payment-methods';h.testApi.installStorageMirror('a','customer');
  h.supabase.from=()=>({select(){return this;},eq(){return this;},async maybeSingle(){return {data:{record_id:`customer:${key}:a`,payload:[{type:'card',brand:'Visa',lastFour:'1234',default:false,number:'sensitive'}],sync_version:'v1'}};}});
  await assert.rejects(h.testApi.loadMaskedPaymentMethods('a'),/needs review/);assert.equal(h.localStorage.getItem(key),null);await assert.rejects(h.testApi.createMaskedPaymentSaver()([]),/unavailable/);
});
test('payment conflict and account switch never publish a failed save', async()=>{
  const h=harness();const key='furgo-demo-payment-methods';h.testApi.installStorageMirror('a','customer');h.supabase.from=()=>({select(){return this;},eq(){return this;},async maybeSingle(){return {data:null};}});
  await h.testApi.loadMaskedPaymentMethods('a');h.supabase.rpc=async()=>({error:{code:'PT409'}});await assert.rejects(h.testApi.createMaskedPaymentSaver()([]),/changed elsewhere/);
  await h.testApi.loadMaskedPaymentMethods('a');let resolve;h.supabase.rpc=()=>new Promise(r=>{resolve=r;});const pending=h.testApi.createMaskedPaymentSaver()([]);h.testApi.stopCloudAppData();h.testApi.installStorageMirror('b','customer');resolve({data:'v2'});await assert.rejects(pending,/session changed/);assert.equal(h.localStorage.getItem(key),null);
});

test('payment saver rejects sensitive fields and never sends them', async()=>{
  const h=harness();h.testApi.installStorageMirror('a','customer');h.supabase.from=()=>({select(){return this;},eq(){return this;},async maybeSingle(){return {data:null};}});await h.testApi.loadMaskedPaymentMethods('a');let writes=0;h.supabase.rpc=async()=>{writes++;return {data:'v2'};};
  const unsafe={type:'card',brand:'Visa',lastFour:'1234',default:false,cvc:'123'};await assert.rejects(h.testApi.createMaskedPaymentSaver()([unsafe]),/unavailable/);assert.equal(writes,0);
});


test('trusted check-in hydration caches an object without an implicit cloud write', () => {
  const h=harness();h.testApi.installStorageMirror('a','customer');h.testApi.cacheSyncedRecords('furgo-demo-check-in-tokens',{token:{orderId:'1'}},{notify:false});
  assert.match(h.localStorage.getItem('furgo-demo-check-in-tokens'), /orderId/);assert.equal(h.calls.length,0);
});


test('credit and pass snapshots cannot be mutated or mirrored by browser storage', async()=>{
  const h=harness();h.testApi.installStorageMirror('a','customer');
  for(const key of ['furgo-demo-credit-balance','furgo-demo-credit-transactions','furgo-demo-daycare-passes']) {h.localStorage.setItem(key,'[]');h.localStorage.removeItem(key);assert.equal(h.localStorage.getItem(key),null);}
  await Promise.resolve();assert.equal(h.calls.length,0);assert.ok(h.emitted.some(event=>/secure server operation/.test(event.detail)));
});

test('subscription previews hydrate read-only and save both documents only after confirmation', async () => {
  const h=harness(), cart='furgo-demo-marketplace-subscription-cart', active='furgo-demo-marketplace-active-subscriptions';
  h.testApi.installStorageMirror('a','customer');
  h.supabase.from=()=>({select(){return this;},eq(){return this;},async in(){return {data:[{record_id:`customer:${cart}:a`,storage_key:cart,payload:[{id:'old'}],sync_version:'v1'},{record_id:`customer:${active}:a`,storage_key:active,payload:[],sync_version:'v2'}]};}});
  await h.testApi.loadSubscriptionPreviews('a');assert.equal(h.calls.length,0);let resolve;
  h.supabase.rpc=(name,args)=>{assert.equal(name,'save_subscription_previews');assert.equal(args.p_actor,'a');assert.equal(args.p_expected_cart,'v1');assert.equal(args.p_expected_active,'v2');return new Promise(r=>{resolve=r;});};
  const pending=h.testApi.createSubscriptionPreviewSaver()([],[{id:'new'}]);assert.match(h.localStorage.getItem(cart),/old/);resolve({data:{[cart]:'v3',[active]:'v4'}});await pending;
  assert.equal(h.localStorage.getItem(cart),'[]');assert.match(h.localStorage.getItem(active),/new/);
});

test('subscription conflicts and stale drafts cannot overwrite newer previews', async () => {
  const h=harness(), cart='furgo-demo-marketplace-subscription-cart', active='furgo-demo-marketplace-active-subscriptions';h.testApi.installStorageMirror('a','customer');let version='v1';
  h.supabase.from=()=>({select(){return this;},eq(){return this;},async in(){return {data:[{record_id:`customer:${cart}:a`,storage_key:cart,payload:[{id:version}],sync_version:version}]};}});
  await h.testApi.loadSubscriptionPreviews('a');const stale=h.testApi.createSubscriptionPreviewSaver();version='v2';await h.testApi.loadSubscriptionPreviews('a');await assert.rejects(stale([] ,[]),/changed/);
  h.supabase.rpc=async()=>({error:{code:'PT409'}});await assert.rejects(h.testApi.createSubscriptionPreviewSaver()([],[]),/could not be confirmed/);assert.match(h.localStorage.getItem(cart),/v2/);assert.equal(h.localStorage.getItem(active),'[]');await assert.rejects(h.testApi.createSubscriptionPreviewSaver()([],[]),/unavailable/);
});

test('subscription saves and hydration cannot cross account changes', async () => {
  const h=harness(),cart='furgo-demo-marketplace-subscription-cart';h.testApi.installStorageMirror('a','customer');
  h.supabase.from=()=>({select(){return this;},eq(){return this;},async in(){return {data:[]};}});await h.testApi.loadSubscriptionPreviews('a');let resolve;
  h.supabase.rpc=()=>new Promise(r=>{resolve=r;});const pending=h.testApi.createSubscriptionPreviewSaver()([{id:'private'}],[]);h.testApi.stopCloudAppData();h.testApi.installStorageMirror('b','customer');resolve({data:{[cart]:'v1','furgo-demo-marketplace-active-subscriptions':'v2'}});await assert.rejects(pending,/session changed/);assert.equal(h.localStorage.getItem(cart),null);
});


test('contained service cache changes, deletes and explicit saves never write remotely', async () => {
  const h=harness(); h.testApi.installStorageMirror('owner','customer');
  const keys=['furgo-demo-grooming-bookings','furgo-demo-hotel-bookings','furgo-demo-daycare-bookings','furgo-demo-daycare-orders','furgo-demo-check-in-tokens','furgo-demo-driver-locations'];
  for(const key of keys) { h.localStorage.setItem(key,'[]'); h.localStorage.removeItem(key); assert.equal(h.localStorage.getItem(key),null); }
  assert.equal(h.calls.length,0); assert.ok(h.emitted.every(event=>/temporarily unavailable/.test(event.detail)));
});


test('explicit service booking paths fail before writes even after session switching', async () => {
 const h=harness();h.testApi.installStorageMirror('first','customer');const booking={id:'one'};
 await assert.rejects(h.testApi.saveDedicatedBooking('furgo-demo-hotel-bookings',booking,[booking]),/temporarily unavailable/);
 h.testApi.stopCloudAppData();h.testApi.installStorageMirror('second','customer');
 await assert.rejects(h.testApi.saveOrderRecords('furgo-demo-grooming-bookings',booking,[booking]),/temporarily unavailable/);
 assert.equal(h.calls.length,0);assert.equal(h.localStorage.getItem('furgo-demo-hotel-bookings'),null);
});


test('legacy service aliases stay isolated from disk and other accounts', () => {
 const h=harness(),key='furgo-demo-pet-hotel-bookings';h.localStorage.values.set(key,'[{"private":"disk"}]');
 h.testApi.installStorageMirror('a','customer');assert.equal(h.localStorage.getItem(key),null);
 h.testApi.cacheSyncedRecords(key,[{private:'account a'}],{notify:false});assert.match(h.localStorage.getItem(key),/account a/);
 h.testApi.stopCloudAppData();h.testApi.installStorageMirror('b','customer');assert.equal(h.localStorage.getItem(key),null);assert.match(h.localStorage.values.get(key),/disk/);
});

test('HTTP 200 with an unversioned cloud row blocks writes and stays visible through unrelated refresh', async () => {
  const h = harness({ legacy: false });
  const owner = 'customer';
  const key = 'furgo-demo-marketplace-favorites';
  const recordId = 'customer:' + key + ':' + owner;
  const events = new Map();
  let syncVersion = null;
  let refreshComplete;
  h.window.dispatchEvent = event => {
    h.emitted.push(event);
    if (event.type === 'furgo-cloud-reconciled' && refreshComplete) {
      const done = refreshComplete;
      // Successful reads need not emit status when a newer unrelated issue exists.
      setTimeout(() => { if (refreshComplete === done) { done(); refreshComplete = undefined; } }, 0);
    }
    if (event.type === 'furgo-sync-status' && refreshComplete) {
      refreshComplete();
      refreshComplete = undefined;
    }
  };
  h.supabase.from = () => ({
    select() { return this; }, eq() { return this; }, is() { return this; }, order() { return this; },
    maybeSingle: async () => ({ data: null, status: 200 }),
    in: async (field, ids) => ({
      data: field === 'record_id' && ids.includes(recordId)
        ? [{ record_id: recordId, storage_key: key, sync_version: syncVersion, payload: ['existing'] }] : [],
      status: 200,
    }),
    range: async () => ({ data: [], count: 0 }),
    not: async () => ({ data: [], status: 200 }),
    then(resolve) { resolve({ data: [], status: 200 }); },
  });
  h.supabase.channel = () => ({
    on(_event, { table }, callback) { events.set(table, callback); return this; },
    subscribe() { return this; },
  });
  h.supabase.rpc = async name => {
    assert.equal(name, 'get_marketplace_legacy_history', 'a save must never reach the server without a baseline');
    return { data: [] };
  };
  const status = () => h.emitted.filter(event => event.type === 'furgo-sync-status').at(-1)?.detail;
  const refresh = async (table, change = {}) => {
    const complete = new Promise(resolve => { refreshComplete = resolve; });
    events.get(table)(change);
    await complete;
  };
  await h.testApi.loadCloudAppData(owner, 'customer');
  assert.match(status(), /missing required sync versions/);
  assert.equal(h.localStorage.getItem(key), null);
  await assert.rejects(h.testApi.saveFavorite(key, ['attempt'], '[]'), /not ready/);

  await refresh('grooming_bookings');
  assert.match(status(), /missing required sync versions/);

  syncVersion = firstVersion;
  await refresh('app_data', { new: { record_id: recordId } });
  assert.equal(status(), '');
  assert.equal(h.localStorage.getItem(key), '["existing"]');
  // A newer, unrelated failure must remain visible even if its text happens
  // to equal this reader's previous failure message.
  syncVersion = undefined;
  await refresh('app_data', { new: { record_id: recordId } });
  const unrelatedMessage = status();
  h.reportSyncIssue(unrelatedMessage);
  syncVersion = firstVersion;
  await refresh('app_data', { new: { record_id: recordId } });
  assert.equal(status(), unrelatedMessage);
  h.testApi.stopCloudAppData();
});
