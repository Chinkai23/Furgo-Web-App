import { escapeHTML } from './shared.js';
import { acknowledgeCustomerReplies, refreshCustomerReplyNotification } from './customer-reply-notifications.js';
import { supabase } from './supabase.js';

let previousListener;
const hasReply = (item) => Boolean(item.reply && item.replied_at);
const dateText = (value) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleString('en-MY') : 'Date Not Recorded';
};
function row(item) {
  const done = hasReply(item);
  return `<article class="customer-enquiry-entry" id="enquiry-${escapeHTML(item.id || '')}" tabindex="-1"><header><strong>${escapeHTML(item.topic || 'General enquiry')}</strong><span class="admin-enquiry-status ${done ? 'is-replied' : 'is-pending'}">${done ? 'Replied' : 'Awaiting reply'}</span></header><time datetime="${escapeHTML(item.created_at || '')}">Sent ${escapeHTML(dateText(item.created_at))}</time><p>${escapeHTML(item.message || '')}</p>${done ? `<section><strong>Furgo replied</strong><time datetime="${escapeHTML(item.replied_at)}">${escapeHTML(dateText(item.replied_at))}</time><p>${escapeHTML(item.reply)}</p></section>` : ''}</article>`;
}

export function setupCustomerEnquiryHistory() {
  const root = document.querySelector('[data-customer-enquiries]');
  if (!root) return;
  const card = root.closest('.customer-enquiries-card');
  let items = [];
  let filter = 'pending';
  let sequence = 0;
  const requestedEnquiry = new URLSearchParams(window.location.hash.split('?')[1] || '').get('enquiry');
  let targetPending = /^[0-9a-fA-F-]{36}$/.test(requestedEnquiry || '') ? requestedEnquiry : '';
  function paint() {
    const visible = items.filter((item) => (filter === 'replied') === hasReply(item));
    root.innerHTML = visible.length ? visible.map(row).join('')
      : `<p>${items.length ? 'No enquiries match this filter.' : 'No enquiries yet. Use Share Feedback to send a message to Furgo.'}</p>`;
    card.querySelectorAll('[data-customer-enquiry-filter]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.customerEnquiryFilter === filter));
    });
  }
  async function refresh(quiet = false) {
    const request = ++sequence;
    if (!quiet) root.textContent = 'Loading your enquiries…';
    const { data, error } = await supabase.from('support_enquiries')
      .select('id,topic,message,created_at,reply,replied_at')
      .order('created_at', { ascending: false });
    if (request !== sequence || !document.contains(root)) return;
    if (error) { console.warn('Customer enquiry history could not load:', error); root.textContent = 'Your enquiry history is not available right now.'; return; }
    items = Array.isArray(data) ? data : [];
    if (targetPending && items.some((item) => item.id === targetPending && hasReply(item))) filter = 'replied';
    paint();
    if (targetPending) {
      const target = items.find((item) => item.id === targetPending && hasReply(item));
      if (target) {
        root.querySelector(`#enquiry-${target.id}`)?.scrollIntoView({ block: 'center' });
        root.querySelector(`#enquiry-${target.id}`)?.focus({ preventScroll: true });
      }
      targetPending = '';
    }
    void refreshCustomerReplyNotification();
  }
  card.querySelectorAll('[data-customer-enquiry-filter]').forEach((button) => button.addEventListener('click', async () => {
    filter = button.dataset.customerEnquiryFilter;
    paint();
    if (filter === 'replied') {
      const ok = await acknowledgeCustomerReplies();
      if (!ok) card.querySelector('[data-customer-enquiry-feedback]').textContent = 'Could not mark replies as viewed. Try again.';
      else card.querySelector('[data-customer-enquiry-feedback]').textContent = '';
    }
  }));
  if (previousListener) document.removeEventListener('furgo-support-enquiries-updated', previousListener);
  previousListener = () => { if (document.contains(root)) void refresh(true); };
  document.addEventListener('furgo-support-enquiries-updated', previousListener);
  void refresh();
}
