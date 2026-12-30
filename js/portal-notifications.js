import { escapeHTML } from './shared.js';
import { supabase } from './supabase.js';

const notificationCopy = {
  ai_automation: {action:'Review AI monitoring',href:'#admin-ai?tab=9'},
  ai_budget: {action:'Manage AI budgets',href:'#admin-ai?tab=6'},
  ai_fx_failure: {action:'Review AI FX',href:'#admin-ai?tab=4'},
  ai_provider_availability: {action:'Review AI availability',href:'#admin-ai?tab=9'},
  marketplace_product_request: { action: 'Review seller request', href: '#admin-seller-management' },
  marketplace_order: { action: 'Open orders', tab: 'orders' },
  marketplace_product_status: { action: 'View products', tab: 'home' },
  marketplace_order_status: { action: 'View order', href: '#orders' },
  service_booking_update: { action: 'View booking', href: '#orders' },
  pet_reminder: { action: 'View pet care', href: '#pet-profile' },
  pet_care_update: { action: 'View pet profile', href: '#pet-profile' },
  furgo_update: { action: 'Explore Furgo', href: '#home' },
  marketplace_orders: { action: 'View order', href: '#orders' },
  service_bookings: { action: 'View booking', href: '#orders' },
  pet_reminders: { action: 'View pet care', href: '#pet-profile' },
  pet_health_reminders: { action: 'View health records', href: '#pet-profile' },
  pet_care_updates: { action: 'View pet profile', href: '#pet-profile' },
  help_centre_enquiries: { action: 'View enquiries', href: '#help-center' },
  promotions_offers: { action: 'Explore Furgo', href: '#home' },
  furgo_updates: { action: 'Explore Furgo', href: '#home' },
};
const notificationPreferenceEvents = {
  marketplace_product_request: { title: 'Marketplace product requests', description: 'Seller product submissions waiting for Admin review.' },
  marketplace_order: { title: 'New Marketplace orders', description: 'Orders assigned to your Store account.' },
  marketplace_product_status: { title: 'Marketplace listing updates', description: 'Furgo changes to your product listing visibility.' },
};
const customerNotificationCategories = {
  marketplace_orders: { title: 'Marketplace Orders', description: 'Updates about your Marketplace orders.' },
  service_bookings: { title: 'Service Bookings', description: 'Updates about grooming, pet hotel, and daycare bookings.' },
  pet_care_reminders: { title: 'Pet Care Reminders', description: 'Health, medicine, custom, weight, and milestone reminders for your pets.' },
  help_centre_enquiries: { title: 'Help Centre & Enquiries', description: 'Replies to your support enquiries.' },
  promotions_offers: { title: 'Promotions & Offers', description: 'Offers from Furgo.' },
  furgo_updates: { title: 'Furgo Updates', description: 'Announcements and important updates from Furgo.' },
};
const notificationCategoryByEvent = {
  marketplace_order_status: 'marketplace_orders',
  service_booking_update: 'service_bookings',
  pet_reminder: 'pet_care_reminders',
  pet_care_update: 'pet_care_reminders',
  furgo_update: 'furgo_updates',
};
let activeNotificationRoot = null;
let activeNotificationChannel = null;
let activePersonalNotificationChannel = null;
let notificationGeneration = 0;
let activePreferenceRoot = null;
let notificationOutsideClickHandler = null;
let notificationEscapeHandler = null;
let notificationFocusHandler = null;
let notificationVisibilityHandler = null;
const notificationPreferencesByUser = new Map();
const activePushEndpointsByUser = new Map();
let pushWorkerMessageAttached = false;

function pushDeviceGuidance() {
  if (!window.isSecureContext) return 'Browser and phone alerts require a secure Furgo connection.';
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = navigator.standalone === true
    || window.matchMedia?.('(display-mode: standalone)')?.matches === true;
  if (ios && !standalone) return 'On iPhone or iPad, use Share → Add to Home Screen, then open Furgo from its icon to enable phone alerts.';
  if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
    return ios ? 'Phone alerts require a Home Screen web app on iOS or iPadOS 16.4 or later.'
      : 'This browser does not support background alerts. Furgo.app notifications still work.';
  }
  if (Notification.permission === 'denied') return 'Notifications are blocked. Allow Furgo in your browser and device notification settings.';
  if (/Safari/.test(navigator.userAgent) && !/Chrome|Chromium|Edg|CriOS|FxiOS/.test(navigator.userAgent)) {
    return 'On Safari, allow Furgo notifications in Safari Settings and your device notification settings.';
  }
  return 'Allow notifications in your browser and device settings. Background alerts need an active device subscription.';
}

export function notificationPreferencesMarkup(portal = 'customer') {
  const applicableEvents = portal === 'customer'
    ? Object.entries(customerNotificationCategories)
    : portal === 'admin'
    ? Object.entries(notificationPreferenceEvents).filter(([eventType]) => eventType === 'marketplace_product_request')
    : portal === 'supplier'
      ? Object.entries(notificationPreferenceEvents).filter(([eventType]) => eventType === 'marketplace_order' || eventType === 'marketplace_product_status')
      : [[`__default`, { title: portal === 'driver' ? 'Driver route and schedule notifications' : 'Customer order and booking notifications', description: `Choose where notifications sent to your ${portal} portal should appear.` }]];
  const rows = applicableEvents.map(([eventType, event]) => portal === 'customer'
    ? `<div class="portal-notification-preference" data-notification-preference="${escapeHTML(eventType)}"><h3>${escapeHTML(event.title)}</h3><p>${escapeHTML(event.description)}</p><div class="portal-notification-channels"><label><input type="checkbox" data-notification-channel="website" checked /> Furgo.app</label><label><input type="checkbox" data-notification-channel="browser" /> Browser/Phone</label></div></div>`
    : `<fieldset class="portal-notification-preference" data-notification-preference="${escapeHTML(eventType)}"><legend>${escapeHTML(event.title)}</legend><p>${escapeHTML(event.description)}</p><label><input type="checkbox" data-notification-channel="website" checked /> Website inbox</label><label><input type="checkbox" data-notification-channel="browser" /> Browser / phone alerts</label></fieldset>`).join('');
  const pushNote = portal === 'customer'
    ? pushDeviceGuidance()
    : 'Browser alerts require permission and appear while Furgo is open. Background delivery needs push setup.';
  return `<section class="admin-market-panel portal-notification-preferences" data-notification-preferences="${escapeHTML(portal)}"><div class="admin-market-panel-heading"><div>${portal === 'customer' ? '' : '<span>Alerts &amp; preferences</span>'}<h2>Notification Settings</h2></div><p>Choose where each type of notification appears.</p></div>${portal === 'customer' ? '<label class="portal-notification-master"><span>Enable Notifications</span><input type="checkbox" data-notification-master checked /></label>' : ''}<div class="portal-notification-preference-list">${rows}</div><p class="portal-notification-preference-note">${pushNote}</p><p class="portal-notification-preference-feedback" data-notification-preference-feedback role="status" aria-live="polite"></p></section>`;
}

function confirmNotificationMasterOff() {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'account-delete-dialog';
    dialog.setAttribute('aria-labelledby', 'notification-master-off-title');
    dialog.innerHTML = `<h2 id="notification-master-off-title">Turn Off Notifications?</h2><p>You will stop receiving new notifications. Previous promotions and Furgo announcements may no longer be available when you turn notifications back on.</p><div class="account-delete-dialog-actions"><button class="button button-outline" type="button" data-notification-cancel>Cancel</button><button class="button button-primary" type="button" data-notification-confirm>Turn Off Notifications</button></div>`;
    document.body.append(dialog);
    let settled = false;
    const finish = (confirmed) => {
      if (settled) return;
      settled = true;
      dialog.close();
      dialog.remove();
      resolve(confirmed);
    };
    dialog.querySelector('[data-notification-cancel]').addEventListener('click', () => finish(false));
    dialog.querySelector('[data-notification-confirm]').addEventListener('click', () => finish(true));
    dialog.addEventListener('cancel', (event) => { event.preventDefault(); finish(false); });
    dialog.showModal();
  });
}

function getNotificationPreference(preferences, eventType, entityId = '') {
  const category = ['pet_reminders','pet_health_reminders','pet_care_updates'].includes(eventType)
    ? 'pet_care_reminders' : notificationCategoryByEvent[eventType] || eventType;
  const legacy = ['marketplace_orders', 'service_bookings'].includes(category)
    ? preferences.orders_services : null;
  const selected = preferences[category] || {};
  const event = preferences[eventType] || {};
  const fallback = preferences.__default || {};
  const oldCare = category === 'pet_care_reminders'
    ? ['pet_reminders','pet_health_reminders','pet_care_updates'] : [];
  const previous = (channel) => {
    const values = oldCare.map((key) => preferences[key]?.[channel]).filter((value) => value !== undefined);
    return values.length ? values.every(Boolean) : undefined;
  };
  const enabled = preferences.__master?.enabled !== false;
  return { website: enabled && (selected.website ?? previous('website') ?? legacy?.website ?? event.website ?? fallback.website ?? true),
    browser: enabled && (selected.browser ?? previous('browser') ?? legacy?.browser ?? event.browser ?? fallback.browser ?? false) };
}

async function subscribeForPush(userId) {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return { enabled: false, reason: 'This browser does not support background push alerts.' };
  try {
    const { data, error } = await supabase.functions.invoke('notification-config');
    if (error || !data?.vapidPublicKey) return { enabled: false, reason: 'Background push setup is not complete yet.' };
    const registration = await navigator.serviceWorker.ready;
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: decodeVapidKey(data.vapidPublicKey) });
    const json = subscription.toJSON();
    let { error: saveError } = await supabase.rpc('save_portal_push_subscription', {
      p_endpoint: json.endpoint,
      p_p256dh: json.keys?.p256dh,
      p_auth: json.keys?.auth,
      p_user_agent: navigator.userAgent,
    });
    // A browser shared by two accounts must not transfer the old endpoint.
    // Replacing the browser subscription invalidates the old account's key.
    if (saveError?.code === 'PT410' || (saveError?.code === 'PT409'
      && /another account subscription/i.test(saveError.message || ''))) {
      await subscription.unsubscribe();
      subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: decodeVapidKey(data.vapidPublicKey) });
      const replacement = subscription.toJSON();
      ({ error: saveError } = await supabase.rpc('save_portal_push_subscription', {
        p_endpoint: replacement.endpoint,
        p_p256dh: replacement.keys?.p256dh,
        p_auth: replacement.keys?.auth,
        p_user_agent: navigator.userAgent,
      }));
    }
    if (saveError) { console.warn('Push subscription could not be saved:', saveError); return { enabled: false, reason: 'Background alerts are unavailable right now.' }; }
    activePushEndpointsByUser.set(userId, subscription.endpoint);
    return { enabled: true };
  } catch (error) {
    console.warn('Background push could not be enabled:', error);
    return { enabled: false, reason: 'Background alerts could not be enabled on this device.' };
  }
}

function decodeVapidKey(value) {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
  return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
}

export async function showPortalBrowserNotification(eventType, title, body, options = {}) {
  if (!('Notification' in window) || Notification.permission !== 'granted' || !('serviceWorker' in navigator)) return false;
  try {
    const { data: auth } = await supabase.auth.getUser();
    const userId = auth.user?.id;
    if (!userId) return false;
    const { data, error } = await supabase.from('portal_notification_preferences')
      .select('preferences').eq('user_id', userId).maybeSingle();
    if (error) { console.warn('Notification preferences could not be refreshed:', error); return false; }
    const preferences = data?.preferences || {};
    notificationPreferencesByUser.set(userId, preferences);
    const { entityId = '', fromRealtime = false, ...displayOptions } = options;
    if (!getNotificationPreference(preferences, eventType, entityId).browser) return false;
    const registration = await navigator.serviceWorker.ready;
    if (fromRealtime && activePushEndpointsByUser.get(userId) ===
      (await registration.pushManager.getSubscription())?.endpoint) return false;
    await registration.showNotification(title, { body, icon: 'Image/Icon/Logo.png', ...displayOptions });
    return true;
  } catch (error) {
    console.warn('Browser notification could not be shown:', error);
    return false;
  }
}

export async function createPetReminderInboxNotification(title, body, entityId) {
  try {
    const { data: auth } = await supabase.auth.getUser();
    const userId = auth.user?.id;
    if (!userId) return false;
    const { error } = await supabase.rpc('create_customer_pet_reminder_notification', {
      p_title: title,
      p_message: body,
      p_entity_id: entityId,
    });
    if (error) throw error;
    return true;
  } catch (error) {
    console.warn('Pet reminder could not be added to the notification inbox:', error);
    return false;
  }
}

export async function unsubscribeFromPush(userId) {
  if (!('serviceWorker' in navigator)) return;
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    if (!registration) return;
    const subscription = await registration.pushManager.getSubscription();
    if (!subscription) return;
    const endpoint = subscription.endpoint;
    const { data: auth } = await supabase.auth.getUser();
    if (auth.user?.id && auth.user.id !== userId
      && activePushEndpointsByUser.get(userId) !== endpoint) return;
    activePushEndpointsByUser.delete(userId);
    await subscription.unsubscribe();
    const { error } = await supabase.rpc('remove_portal_push_subscription', { p_endpoint: endpoint });
    if (error?.code === 'PGRST202') {
      // Transition path while the additive security migration is not hosted.
      await supabase.from('portal_push_subscriptions').delete().eq('user_id', userId).eq('endpoint', endpoint);
    } else if (error) throw error;
  } catch (error) {
    console.warn('Push subscription could not be removed:', error);
  }
}

export async function reconcileExistingPushSubscription(userId) {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = await registration?.pushManager.getSubscription();
    if (!subscription) return;
    let { data: owned, error } = await supabase.rpc('wp05_current_push_subscription',
      { p_endpoint: subscription.endpoint });
    if (error?.code === 'PGRST202') {
      // Existing hosted schema has no ownership RPC yet. Owner-scoped RLS
      // still permits this read without exposing another account's keys.
      const legacy = await supabase.from('portal_push_subscriptions')
        .select('id').eq('user_id', userId).eq('endpoint', subscription.endpoint).maybeSingle();
      owned = Boolean(legacy.data?.id);
      error = legacy.error;
    }
    if (error) { console.warn('Existing push subscription could not be confirmed:', error); return; }
    if (!owned) { await subscription.unsubscribe(); return; }
    activePushEndpointsByUser.set(userId, subscription.endpoint);
  } catch (error) { console.warn('Existing push subscription could not be confirmed:', error); }
}

async function setupPortalNotificationPreferences() {
  const root = document.querySelector('[data-notification-preferences]');
  if (root === activePreferenceRoot) return;
  activePreferenceRoot = root;
  if (!root) return;
  const feedback = root.querySelector('[data-notification-preference-feedback]');
  const { data: authResult, error: authError } = await supabase.auth.getUser();
  if (authError || !authResult.user) {
    if (feedback) feedback.textContent = 'Sign in to save notification preferences to your account.';
    return;
  }
  const userId = authResult.user.id;
  const { data, error } = await supabase.from('portal_notification_preferences').select('preferences').eq('user_id', userId).maybeSingle();
  let preferences = data?.preferences && typeof data.preferences === 'object' ? data.preferences : {};
  let persistedPreferences = preferences;
  let saveQueue = Promise.resolve();
  notificationPreferencesByUser.set(userId, preferences);
  if (root.dataset.notificationPreferences === 'customer'
    && Object.values(preferences).some((value) => value?.browser === true)) {
    void reconcileExistingPushSubscription(userId);
  }
  if (error) {
    if (feedback) feedback.textContent = 'Notification settings are unavailable right now. Please try again later.';
    console.warn('Notification preferences could not load:', error);
    root.querySelectorAll('input').forEach((input) => { input.disabled = true; });
    return;
  }
  const controls = [...root.querySelectorAll('[data-notification-preference]')];
  const master = root.querySelector('[data-notification-master]');
  const syncMaster = () => {
    if (!master) return;
    master.checked = preferences.__master?.enabled !== false;
    controls.forEach((row) => row.querySelectorAll('input').forEach((input) => { input.disabled = !master.checked; }));
  };
  const syncControls = () => controls.forEach((row) => {
    const category = row.dataset.notificationPreference;
    const legacy = ['marketplace_orders', 'service_bookings'].includes(category) ? preferences.orders_services : null;
    const selected = preferences[category] || {};
    const fallback = root.dataset.notificationPreferences === 'customer' ? preferences.__default || {} : {};
    const oldCare = category === 'pet_care_reminders'
      ? ['pet_reminders','pet_health_reminders','pet_care_updates'] : [];
    const oldValue = (channel) => {
      const values = oldCare.map((key) => preferences[key]?.[channel]).filter((value) => value !== undefined);
      return values.length ? values.every(Boolean) : undefined;
    };
    const saved = { website: selected.website ?? oldValue('website') ?? legacy?.website ?? fallback.website,
      browser: selected.browser ?? oldValue('browser') ?? legacy?.browser ?? fallback.browser };
    row.querySelector('[data-notification-channel="website"]').checked = saved.website !== false;
    row.querySelector('[data-notification-channel="browser"]').checked = saved.browser === true;
  });
  syncControls();
  syncMaster();
  root.addEventListener('change', async (event) => {
    if (event.target === master) {
      const requestedEnabled = master.checked;
      if (!requestedEnabled && preferences.__master?.enabled !== false) {
        syncMaster();
        if (!await confirmNotificationMasterOff() || root !== activePreferenceRoot || !root.isConnected) return;
      }
      preferences = { ...preferences, __master: { enabled: requestedEnabled,
        resumed_at: requestedEnabled ? new Date().toISOString() : preferences.__master?.resumed_at || null } };
      notificationPreferencesByUser.set(userId, preferences);
      syncMaster();
      const snapshot = preferences;
      if (feedback) feedback.textContent = 'Saving notification settings…';
      saveQueue = saveQueue.catch(() => {}).then(async () => {
        const { error: saveError } = await supabase.from('portal_notification_preferences')
          .upsert({ user_id: userId, preferences: snapshot }, { onConflict: 'user_id' });
        if (saveError) {
          console.warn('Notification master setting could not save:', saveError);
          if (root === activePreferenceRoot && snapshot === preferences) {
            preferences = persistedPreferences;
            notificationPreferencesByUser.set(userId, preferences);
            syncMaster();
          }
          if (feedback) feedback.textContent = 'Could not save notification settings. Please try again.';
        } else {
          persistedPreferences = snapshot;
          if (feedback) feedback.textContent = 'Notification settings saved.';
        }
      });
      return;
    }
    const input = event.target.closest('[data-notification-channel]');
    const row = input?.closest('[data-notification-preference]');
    if (!input || !row) return;
    if (input.dataset.notificationChannel === 'browser' && input.checked) {
      if (!('Notification' in window)) {
        input.checked = false;
        if (feedback) feedback.textContent = 'This browser does not support browser notifications.';
        return;
      }
      if (Notification.permission !== 'granted') {
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') {
          input.checked = false;
          if (feedback) feedback.textContent = 'Allow notifications in your browser settings to enable browser alerts.';
          return;
        }
      }
      if (root.dataset.notificationPreferences === 'customer') {
        const pushResult = await subscribeForPush(userId);
        if (pushResult.enabled) {
          if (feedback) feedback.textContent = 'This device is ready for browser and phone alerts.';
        } else if (feedback) {
          feedback.textContent = `${pushResult.reason} Alerts will appear while Furgo is open when supported.`;
        }
      }
    }
    const next = {};
    controls.forEach((item) => {
      const eventType = item.dataset.notificationPreference;
      next[eventType] = {
        website: item.querySelector('[data-notification-channel="website"]').checked,
        browser: item.querySelector('[data-notification-channel="browser"]').checked,
      };
    });
    preferences = { ...preferences, ...next };
    notificationPreferencesByUser.set(userId, preferences);
    if (feedback) feedback.textContent = 'Saving notification settings…';
    const snapshot = preferences;
    saveQueue = saveQueue.catch(() => {}).then(async () => {
      if (root !== activePreferenceRoot) return;
      const { error: saveError } = await supabase.from('portal_notification_preferences').upsert({ user_id: userId, preferences: snapshot }, { onConflict: 'user_id' });
      if (saveError) {
        console.warn('Notification preferences could not save:', saveError);
        if (root === activePreferenceRoot) {
          if (snapshot === preferences) {
            preferences = persistedPreferences;
            notificationPreferencesByUser.set(userId, preferences);
            syncControls();
            syncMaster();
          }
          feedback.textContent = 'Could not save notification settings. Please try again.';
        }
        return;
      }
      persistedPreferences = snapshot;
      if (root === activePreferenceRoot && snapshot === preferences) {
        if (root.dataset.notificationPreferences === 'customer' && !Object.values(next).some((item) => item.browser)) await unsubscribeFromPush(userId);
        feedback.textContent = 'Notification settings saved.';
      }
    });
  });
}

export function portalNotificationsMarkup(portal) {
  return `<section class="portal-notifications" data-portal-notifications="${escapeHTML(portal)}" aria-label="Notifications">
    <details class="portal-notification-details">
      <summary class="notification-button" aria-label="Notifications"><img src="Image/Icon/Icon-10.png" alt="" /><b data-notification-count hidden>0</b></summary>
      <div class="portal-notification-panel"><h2>Notifications</h2><div class="portal-notification-list" data-notification-list><p class="portal-notification-empty">Loading notifications…</p></div></div>
    </details>
  </section>`;
}

export function setupPortalNotifications() {
  if (!pushWorkerMessageAttached && 'serviceWorker' in navigator) {
    pushWorkerMessageAttached = true;
    navigator.serviceWorker.addEventListener('message', (event) => {
      if (event.data?.type !== 'furgo-push-subscription-changed') return;
      activePushEndpointsByUser.clear();
      const feedback = document.querySelector('[data-notification-preference-feedback]');
      if (feedback) feedback.textContent = 'This device needs to reconnect for background alerts. Turn Browser/Phone off and on again.';
    });
  }
  void setupPortalNotificationPreferences();
  const root = document.querySelector('[data-portal-notifications]');
  const preferenceRoot = document.querySelector('[data-notification-preferences]');
  const subscriptionElement = root || preferenceRoot;
  if (subscriptionElement === activeNotificationRoot) return;
  notificationGeneration += 1;
  const generation = notificationGeneration;
  if (activeNotificationChannel) void supabase.removeChannel(activeNotificationChannel);
  if (activePersonalNotificationChannel) void supabase.removeChannel(activePersonalNotificationChannel);
  activeNotificationChannel = null;
  activePersonalNotificationChannel = null;
  activeNotificationRoot = subscriptionElement;
  if (notificationOutsideClickHandler) document.removeEventListener('click', notificationOutsideClickHandler);
  if (notificationEscapeHandler) document.removeEventListener('keydown', notificationEscapeHandler);
  if (notificationFocusHandler) window.removeEventListener('focus', notificationFocusHandler);
  if (notificationVisibilityHandler) document.removeEventListener('visibilitychange', notificationVisibilityHandler);
  notificationOutsideClickHandler = null;
  notificationEscapeHandler = null;
  notificationFocusHandler = null;
  notificationVisibilityHandler = null;
  if (!subscriptionElement) return;
  const list = root?.querySelector('[data-notification-list]');
  const count = root?.querySelector('[data-notification-count]');
  const notificationButton = root?.querySelector('summary.notification-button');
  const portal = root?.dataset.portalNotifications || preferenceRoot?.dataset.notificationPreferences || 'customer';
  let userId = null;
  let channel = null;
  let loading = false;
  let preferences = {};
  let hybridFeedAvailable = false;

  const render = async () => {
    if (!root || !userId || loading) return;
    loading = true;
    let itemsResult;
    if (portal === 'customer') {
      const hybridResult = await supabase.rpc('get_customer_notification_feed', { p_limit: 30 });
      if (!hybridResult.error) {
        hybridFeedAvailable = true;
        itemsResult = { data: hybridResult.data?.items || [], unreadCount: Number(hybridResult.data?.unread_count) || 0 };
      } else if (hybridResult.error.code !== 'PGRST202') {
        itemsResult = hybridResult;
      }
    }
    if (!itemsResult) {
      hybridFeedAvailable = false;
      itemsResult = await supabase.from('portal_notifications').select('id,event_type,title,message,entity_id,created_at,read_at').order('created_at', { ascending: false }).limit(30);
    }
    loading = false;
    if (itemsResult.error) {
      if (list) list.innerHTML = '<p class="portal-notification-empty">Notifications are unavailable right now. Please try again later.</p>';
      console.warn('Portal notifications could not load:', itemsResult.error);
      return;
    }
    const rows = itemsResult.data || [];
    preferences = notificationPreferencesByUser.get(userId) || preferences;
    const websiteEnabled = (item) => getNotificationPreference(preferences, item.event_type, item.entity_id).website !== false;
    const visibleRows = hybridFeedAvailable ? rows : rows.filter(websiteEnabled);
    const unread = hybridFeedAvailable ? itemsResult.unreadCount : visibleRows.filter((item) => !item.read_at).length;
    count.hidden = unread === 0;
    notificationButton?.classList.toggle('has-unread-notifications', unread > 0);
    count.textContent = unread > 99 ? '99+' : String(unread);
    count.setAttribute('aria-label', `${unread} unread notifications`);
    if (!visibleRows.length) {
      list.innerHTML = '<p class="portal-notification-empty">No website notifications to show.</p>';
      return;
    }
    list.innerHTML = visibleRows.map((item) => {
      const config = notificationCopy[item.event_type] || {};
      const timestamp = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(item.created_at));
      const sharedHref = item.kind === 'shared' && /^#[A-Za-z0-9/?=&_-]+$/.test(item.entity_id || '') ? item.entity_id : '';
      const personalHref = item.kind === 'personal' && /^#(?:pet-weight|pet-profile)\?id=[0-9a-fA-F-]{36}$/.test(item.entity_id || '') ? item.entity_id : '';
      const enquiryHref = item.event_type === 'help_centre_enquiries'
        && /^[0-9a-fA-F-]{36}$/.test(item.entity_id || '')
        ? `#help-center?enquiry=${item.entity_id}` : '';
      const action = portal === 'supplier' && config.tab
        ? `<button type="button" data-notification-tab="${escapeHTML(config.tab)}">${escapeHTML(config.action)}</button>`
        : (enquiryHref || personalHref || sharedHref || config.href) ? `<a href="${escapeHTML(enquiryHref || personalHref || sharedHref || config.href)}">${escapeHTML(config.action)}</a>` : '';
      const title = item.event_type === 'help_centre_enquiries' ? 'New reply to your enquiry' : item.title;
      const message = item.event_type === 'help_centre_enquiries' ? 'Furgo has replied to your enquiry.' : item.message;
      return `<article class="portal-notification-item${item.read_at ? '' : ' is-unread'}"><div><strong>${escapeHTML(title)}</strong><p>${escapeHTML(message)}</p><time datetime="${escapeHTML(item.created_at)}">${escapeHTML(timestamp)}</time></div><div class="portal-notification-actions">${action}</div></article>`;
    }).join('');
  };

  list?.addEventListener('click', async (event) => {
    const tabButton = event.target.closest('[data-notification-tab]');
    if (tabButton) {
      document.querySelector(`[data-supplier-tab="${CSS.escape(tabButton.dataset.notificationTab)}"]`)?.click();
      root.querySelector('details')?.removeAttribute('open');
    }
  });

  void supabase.auth.getUser().then(async ({ data, error }) => {
    if (error) throw error;
    if (generation !== notificationGeneration) return;
    userId = data.user?.id;
    if (!userId) return;
    const preferenceResult = await supabase.from('portal_notification_preferences').select('preferences').eq('user_id', userId).maybeSingle();
    if (!preferenceResult.error && preferenceResult.data?.preferences) {
      preferences = preferenceResult.data.preferences;
      notificationPreferencesByUser.set(userId, preferences);
    }
    await render();
    if (generation !== notificationGeneration) return;
    channel = supabase.channel(`portal-notifications-${portal}-${userId}`);
    channel.on('postgres_changes', { event: '*', schema: 'public', table: 'portal_notifications', filter: `recipient_user_id=eq.${userId}` }, (payload) => {
        void render();
        const item = payload.eventType === 'INSERT' ? payload.new : null;
        preferences = notificationPreferencesByUser.get(userId) || preferences;
        const browserEnabled = getNotificationPreference(preferences, item?.event_type || '', item?.entity_id).browser === true;
        const refreshBeforeAlert = portal === 'customer' &&
          ['marketplace_order_status', 'service_booking_update'].includes(item?.event_type || '');
        if (item && !item.event_type?.startsWith('ai_') && (browserEnabled || refreshBeforeAlert) && 'Notification' in window && Notification.permission === 'granted') {
          void showPortalBrowserNotification(item.event_type, item.title, item.message,
            { tag: item.id, entityId: item.entity_id, fromRealtime: true });
        }
      });
    channel.subscribe();
    activeNotificationChannel = channel;
    if (portal === 'customer' && hybridFeedAvailable) {
      // Keep this optional stream separate so an older hosted publication
      // cannot interrupt legacy notification updates during the cutover.
      activePersonalNotificationChannel = supabase.channel(`portal-personal-notifications-${userId}`)
        .on('postgres_changes', { event: '*', schema: 'public',
          table: 'portal_notification_personal', filter: `recipient_user_id=eq.${userId}` }, () => {
          void render();
        }).subscribe();
    }
  }).catch((error) => console.warn('Portal notification updates could not start:', error));
  root?.addEventListener('toggle', async () => {
    const details = root.querySelector('details');
    if (!details?.open) return;
    let error;
    if (portal === 'customer') {
      ({ error } = await supabase.rpc('mark_all_customer_notifications_read'));
    }
    if (portal !== 'customer' || error?.code === 'PGRST202') {
      ({ error } = await supabase.from('portal_notifications')
        .update({ read_at: new Date().toISOString() }).is('read_at', null));
    }
    if (error) console.warn('Notifications could not be marked read automatically:', error);
    await render();
  }, true);
  notificationOutsideClickHandler = root ? (event) => {
    const details = root.querySelector('details');
    if (details?.open && !root.contains(event.target)) details.open = false;
  } : null;
  notificationEscapeHandler = root ? (event) => {
    if (event.key === 'Escape') {
      const details = root.querySelector('details');
      if (details?.open) details.open = false;
    }
  } : null;
  if (notificationOutsideClickHandler) document.addEventListener('click', notificationOutsideClickHandler);
  if (notificationEscapeHandler) document.addEventListener('keydown', notificationEscapeHandler);
  if (portal === 'customer' && root) {
    notificationFocusHandler = () => { if (generation === notificationGeneration) void render(); };
    notificationVisibilityHandler = () => { if (!document.hidden) notificationFocusHandler?.(); };
    window.addEventListener('focus', notificationFocusHandler);
    document.addEventListener('visibilitychange', notificationVisibilityHandler);
  }
  window.addEventListener('pagehide', () => {
    if (generation !== notificationGeneration) return;
    if (activeNotificationChannel) void supabase.removeChannel(activeNotificationChannel);
    if (activePersonalNotificationChannel) void supabase.removeChannel(activePersonalNotificationChannel);
    if (notificationOutsideClickHandler) document.removeEventListener('click', notificationOutsideClickHandler);
    if (notificationEscapeHandler) document.removeEventListener('keydown', notificationEscapeHandler);
    if (notificationFocusHandler) window.removeEventListener('focus', notificationFocusHandler);
    if (notificationVisibilityHandler) document.removeEventListener('visibilitychange', notificationVisibilityHandler);
    activeNotificationChannel = null;
    activePersonalNotificationChannel = null;
    activeNotificationRoot = null;
    activePreferenceRoot = null;
    notificationOutsideClickHandler = null;
    notificationEscapeHandler = null;
    notificationFocusHandler = null;
    notificationVisibilityHandler = null;
    notificationGeneration += 1;
  }, { once: true });
}
