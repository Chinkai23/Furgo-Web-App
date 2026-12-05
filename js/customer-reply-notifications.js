import { supabase } from './supabase.js';

let activeOwner = '';
let unread = false;
let latestVersion = 0;
let sequence = 0;
let timer;
let listenersInstalled = false;

function paint() {
  document.querySelectorAll('[data-customer-help-dot], [data-customer-replied-dot]').forEach((dot) => {
    dot.hidden = !unread;
  });
}

export async function refreshCustomerReplyNotification() {
  if (!activeOwner) return;
  const owner = activeOwner;
  const request = ++sequence;
  const { data, error } = await supabase.rpc('get_customer_reply_notification');
  if (owner !== activeOwner || request !== sequence) return;
  if (error) {
    document.dispatchEvent(new CustomEvent('furgo-customer-reply-error', { detail: error.message }));
    return;
  }
  unread = data?.unread === true;
  latestVersion = Math.max(0, Number(data?.latest_version) || 0);
  paint();
}

export async function acknowledgeCustomerReplies() {
  if (!activeOwner) return false;
  const owner = activeOwner;
  ++sequence;
  const { error } = await supabase.rpc('acknowledge_customer_replies', { p_seen_version: latestVersion });
  if (owner !== activeOwner) return false;
  if (error) return false;
  unread = false;
  paint();
  await refreshCustomerReplyNotification();
  return true;
}

export function setupCustomerReplyNotifications(role, owner) {
  const nextOwner = ['customer', 'driver'].includes(role) ? String(owner || '') : '';
  if (nextOwner !== activeOwner) {
    activeOwner = nextOwner;
    unread = false;
    latestVersion = 0;
    sequence += 1;
  }
  if (!activeOwner) {
    if (timer) clearInterval(timer);
    timer = undefined;
    paint();
    return;
  }
  paint();
  if (!listenersInstalled) {
    document.addEventListener('furgo-support-enquiries-updated', () => { void refreshCustomerReplyNotification(); });
    window.addEventListener('focus', () => { void refreshCustomerReplyNotification(); });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) void refreshCustomerReplyNotification();
    });
    listenersInstalled = true;
  }
  if (!timer) timer = setInterval(() => { void refreshCustomerReplyNotification(); }, 30000);
  void refreshCustomerReplyNotification();
}
