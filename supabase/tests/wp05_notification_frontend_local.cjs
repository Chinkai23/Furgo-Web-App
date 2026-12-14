const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../../js/portal-notifications.js'), 'utf8')
  .replace(/^import .*;\n/gm, '')
  .replace(/^export /gm, '');
const calls = [];
let firstSave = true;
let saveConflict = { code: 'PT409', message: 'This device has another account subscription.' };
let oldUnsubscribed = false;
let newSubscribed = false;
let ownershipResult = null;
const oldSubscription = {
  endpoint: 'https://push.example/old',
  toJSON: () => ({ endpoint: 'https://push.example/old', keys: { p256dh: 'A'.repeat(50), auth: 'B'.repeat(20) } }),
  unsubscribe: async () => { oldUnsubscribed = true; },
};
const replacement = {
  endpoint: 'https://push.example/new',
  toJSON: () => ({ endpoint: 'https://push.example/new', keys: { p256dh: 'C'.repeat(50), auth: 'D'.repeat(20) } }),
  unsubscribe: async () => {},
};
const registration = {
  pushManager: {
    getSubscription: async () => oldSubscription,
    subscribe: async () => { newSubscribed = true; return replacement; },
  },
};
const supabase = {
  auth: { getUser: async () => ({ data: { user: { id: 'customer-b' } } }) },
  functions: { invoke: async () => ({ data: { vapidPublicKey: 'AQID' } }) },
  rpc: async (name, args) => {
    calls.push([name, args]);
    if (name === 'wp05_current_push_subscription' && ownershipResult !== null) {
      return ownershipResult;
    }
    if (name === 'save_portal_push_subscription' && firstSave) {
      firstSave = false;
      return { error: saveConflict };
    }
    return { error: null };
  },
};
const context = vm.createContext({
  supabase,
  escapeHTML: (value) => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;'),
  navigator: { userAgent: 'local-test', serviceWorker: { ready: Promise.resolve(registration), getRegistration: async () => registration } },
  window: { PushManager: function PushManager() {}, isSecureContext: true },
  atob,
  console,
});
vm.runInContext(source, context, { filename: 'portal-notifications.js' });
context.navigator.userAgent = 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_4 like Mac OS X) AppleWebKit Safari';
assert.match(vm.runInContext('pushDeviceGuidance()', context), /Add to Home Screen/);
context.navigator.userAgent = 'local-test';

const html = vm.runInContext('notificationPreferencesMarkup("customer")', context);
assert.match(html, /data-notification-master/);
const categoryNames = [...html.matchAll(/data-notification-preference="([^"]+)"/g)].map((match) => match[1]);
assert.deepEqual(categoryNames, [
  'marketplace_orders', 'service_bookings', 'pet_care_reminders', 'help_centre_enquiries',
  'promotions_offers', 'furgo_updates',
]);
const oldPreferences = {
  orders_services: { website: false, browser: true },
  pet_reminders: { website: true, browser: false },
  pet_health_reminders: { website: false, browser: true },
};
context.oldPreferences = oldPreferences;
assert.equal(vm.runInContext('getNotificationPreference(oldPreferences,"marketplace_order_status").website', context), false);
assert.equal(vm.runInContext('getNotificationPreference(oldPreferences,"service_booking_update").browser', context), true);
const splitPreferences = {
  ...oldPreferences,
  marketplace_orders: { website: true, browser: false },
  service_bookings: { website: false, browser: true },
};
context.splitPreferences = splitPreferences;
assert.equal(vm.runInContext('getNotificationPreference(splitPreferences,"marketplace_order_status").website', context), true);
assert.equal(vm.runInContext('getNotificationPreference(splitPreferences,"marketplace_order_status").browser', context), false);
assert.equal(vm.runInContext('getNotificationPreference(splitPreferences,"service_booking_update").website', context), false);
assert.equal(vm.runInContext('getNotificationPreference(splitPreferences,"service_booking_update").browser', context), true);
const partialPreferences = { orders_services: { website: false, browser: true },
  marketplace_orders: { website: true } };
context.partialPreferences = partialPreferences;
assert.equal(vm.runInContext('getNotificationPreference(partialPreferences,"marketplace_order_status").website', context), true);
assert.equal(vm.runInContext('getNotificationPreference(partialPreferences,"marketplace_order_status").browser', context), true);
assert.equal(vm.runInContext('getNotificationPreference(oldPreferences,"pet_reminder","health:owned:record:date:7").website', context), false);
assert.equal(vm.runInContext('getNotificationPreference(oldPreferences,"pet_reminder","custom:owned:reminder:date").website', context), false);
context.disabledPreferences = { ...oldPreferences, __master: { enabled: false } };
assert.equal(vm.runInContext('getNotificationPreference(disabledPreferences,"marketplace_order_status").browser', context), false);

(async () => {
  const result = await vm.runInContext('subscribeForPush("customer-b")', context);
  assert.equal(result.enabled, true);
  assert.equal(oldUnsubscribed, true);
  assert.equal(newSubscribed, true);
  assert.deepEqual(calls.filter(([name]) => name === 'save_portal_push_subscription').map(([, args]) => args.p_endpoint),
    ['https://push.example/old', 'https://push.example/new']);

  await vm.runInContext('unsubscribeFromPush("customer-b")', context);
  assert.equal(calls.at(-1)[0], 'remove_portal_push_subscription');
  firstSave = true;
  saveConflict = { code: 'PT410', message: 'This device needs a fresh push subscription.' };
  const renewed = await vm.runInContext('subscribeForPush("customer-c")', context);
  assert.equal(renewed.enabled, true, 'Confirmed invalid subscriptions get a fresh browser endpoint');
  oldUnsubscribed = false;
  ownershipResult = { data: false, error: null };
  await vm.runInContext('reconcileExistingPushSubscription("customer-b")', context);
  assert.equal(oldUnsubscribed, true, 'An account switch removes an unowned browser subscription');
  oldUnsubscribed = false;
  ownershipResult = { data: true, error: null };
  await vm.runInContext('reconcileExistingPushSubscription("customer-b")', context);
  assert.equal(oldUnsubscribed, false, 'The current account retains its owned subscription');
  const dialogActions = {};
  let activeDialog;
  context.document = {
    body: { append: (dialog) => { activeDialog = dialog; } },
    createElement: () => ({
      setAttribute: () => {},
      querySelector: (selector) => ({
        addEventListener: (type, action) => { dialogActions[selector] = action; },
      }),
      addEventListener: (type, action) => { dialogActions[type] = action; },
      showModal: () => {},
      close: () => {},
      remove: () => {},
    }),
  };
  let confirmation = vm.runInContext('confirmNotificationMasterOff()', context);
  assert.match(activeDialog.innerHTML, /Turn Off Notifications\?/);
  assert.match(activeDialog.innerHTML, /Previous promotions and Furgo announcements/);
  dialogActions['[data-notification-cancel]']();
  assert.equal(await confirmation, false, 'Cancel keeps the master switch enabled');
  confirmation = vm.runInContext('confirmNotificationMasterOff()', context);
  dialogActions['[data-notification-confirm]']();
  assert.equal(await confirmation, true, 'Explicit confirmation permits disabling');
  console.log('WP05 notification frontend compatibility: pass');
})().catch((error) => { console.error(error); process.exitCode = 1; });
