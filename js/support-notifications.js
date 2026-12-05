import { supabase } from './supabase.js';

let pendingCount = 0;
let timer;
let listening = false;
let adminActive = false;
let requestSequence = 0;

function paint() {
  document.querySelectorAll('[data-admin-help-dot]').forEach((dot) => { dot.hidden = !pendingCount; });
  document.querySelectorAll('[data-admin-enquiry-badge]').forEach((badge) => {
    badge.hidden = !pendingCount;
    badge.textContent = pendingCount ? String(pendingCount) : '';
    badge.setAttribute('aria-label', `${pendingCount} enquiries awaiting reply`);
  });
}

export async function refreshAdminSupportNotifications() {
  if (!adminActive) return;
  const sequence = ++requestSequence;
  const { data, error } = await supabase.rpc('get_admin_support_pending_count');
  if (!adminActive || sequence !== requestSequence) return;
  if (error) {
    document.dispatchEvent(new CustomEvent('furgo-support-notification-error', { detail: error.message }));
    return;
  }
  pendingCount = Math.max(0, Number(data) || 0);
  paint();
}

export function setupAdminSupportNotifications(role) {
  adminActive = ['director', 'manager', 'executive', 'admin'].includes(role);
  if (!adminActive) {
    pendingCount = 0;
    requestSequence += 1;
    if (timer) clearInterval(timer);
    timer = undefined;
    paint();
    return;
  }
  paint();
  if (!listening) {
    document.addEventListener('furgo-support-enquiries-updated', () => { void refreshAdminSupportNotifications(); });
    window.addEventListener('focus', () => { void refreshAdminSupportNotifications(); });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) void refreshAdminSupportNotifications();
    });
    listening = true;
  }
  if (!timer) timer = setInterval(() => { void refreshAdminSupportNotifications(); }, 30000);
  void refreshAdminSupportNotifications();
}
