import { escapeHTML } from '../shared.js';
import { adminHelpManagementMarkup } from './admin-help-management.js';
import { refreshAdminSupportNotifications } from '../support-notifications.js';
import { supabase } from '../supabase.js';

let previousSupportListener;
const dateText = (value) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleString('en-MY') : 'Date Not Recorded';
};
const replied = (item) => Boolean(item.has_reply || (item.reply && item.replied_at));
const status = (item) => `<span class="admin-enquiry-status ${replied(item) ? 'is-replied' : 'is-pending'}">${replied(item) ? 'Replied' : 'Awaiting Reply'}</span>`;

function inboxRow(item) {
  return `<button class="admin-enquiry-row" type="button" data-open-enquiry="${escapeHTML(item.id)}"><span class="admin-enquiry-row-topic">${escapeHTML(item.topic || 'General Enquiry')}</span><span class="admin-enquiry-row-sender">${escapeHTML(item.sender_name || 'Not Provided')}</span>${status(item)}<time datetime="${escapeHTML(item.created_at || '')}">${escapeHTML(dateText(item.created_at))}</time><span aria-hidden="true">›</span></button>`;
}

function detail(item) {
  return `<button type="button" class="admin-enquiry-back" data-back-to-inbox>‹ Back to Inbox</button><article class="admin-enquiry-detail"><header><div><span>Customer Support</span><h2>${escapeHTML(item.topic || 'General Enquiry')}</h2></div>${status(item)}</header><dl class="admin-enquiry-sender"><div><dt>Customer Name</dt><dd>${escapeHTML(item.sender_name || 'Not Provided')}</dd></div><div><dt>Email Address</dt><dd>${escapeHTML(item.sender_email || 'Not Provided')}</dd></div><div><dt>Phone Number</dt><dd>${escapeHTML(item.sender_phone || 'Not Provided')}</dd></div><div><dt>Submitted</dt><dd><time datetime="${escapeHTML(item.created_at || '')}">${escapeHTML(dateText(item.created_at))}</time></dd></div></dl><section class="admin-enquiry-message"><h3>Message</h3><p>${escapeHTML(item.message || '')}</p></section>${replied(item) ? `<section class="admin-enquiry-reply"><header><strong>Reply Sent By ${escapeHTML(item.replied_by_name || 'Admin')}</strong><time datetime="${escapeHTML(item.replied_at || '')}">${escapeHTML(dateText(item.replied_at))}</time></header><p>${escapeHTML(item.reply || '')}</p></section>` : ''}<form class="admin-enquiry-reply-form" data-enquiry-reply-form data-enquiry-id="${escapeHTML(item.id)}"><label for="admin-enquiry-reply">${replied(item) ? 'Update Reply' : 'Reply To Customer'}</label><textarea id="admin-enquiry-reply" name="reply" maxlength="3000" required placeholder="Write a reply…">${escapeHTML(item.reply || '')}</textarea><div class="admin-reply-template-picker"><label for="admin-template-select">Saved Replies</label><select id="admin-template-select" data-template-select><option value="">Choose a saved reply</option></select><button type="button" data-manage-templates>Manage Saved Replies</button></div><div class="admin-enquiry-actions"><span data-enquiry-reply-feedback role="status" aria-live="polite"></span><button type="button" data-save-reply-template>Save Reply as Template</button><button class="button button-primary" type="submit">${replied(item) ? 'Update Reply' : 'Send Reply'}</button></div></form></article>`;
}

export function adminEnquiriesPage() {
  return `<main class="admin-portal-page admin-enquiries-page"><header class="admin-portal-header"><a class="admin-portal-brand" href="#admin"><img src="Image/Icon/Logo.png" alt="Furgo" /><span>Admin Portal</span></a><div class="admin-portal-account"><a href="#admin">Home</a><a class="admin-customer-portal-link" href="#home?portal=customer">Open Customer Portal</a></div></header><header class="admin-market-heading"><a href="#admin" aria-label="Back to Admin Home">‹</a><div><span>Customer Support</span><h1>Help &amp; Enquiries</h1></div></header><section class="admin-market-stats"><article><span>Enquiries Received</span><strong data-enquiry-total>—</strong></article><article><span>Awaiting Reply</span><strong data-enquiry-pending>—</strong></article><article><span>Replied</span><strong data-enquiry-replied>—</strong></article></section><section class="admin-market-panel" data-enquiry-inbox><div class="admin-market-panel-heading"><div><span>Customer Support</span><h2>Enquiry Inbox <span class="admin-enquiry-count-badge" data-admin-enquiry-badge hidden></span></h2></div></div><div class="admin-enquiry-filters" role="group" aria-label="Filter enquiries"><button type="button" data-enquiry-filter="pending" aria-pressed="true">Awaiting Reply</button><button type="button" data-enquiry-filter="replied" aria-pressed="false">Replied</button></div><p class="admin-enquiry-load-feedback" data-enquiry-load-feedback role="status" aria-live="polite"></p><div class="admin-enquiry-column-head" aria-hidden="true"><span>Topic</span><span>Sender</span><span>Status</span><span>Submitted</span></div><div class="admin-enquiry-list" data-enquiry-list role="status" aria-live="polite">Loading enquiries…</div></section><section class="admin-market-panel admin-enquiry-detail-panel" data-enquiry-detail-panel hidden><div data-enquiry-detail role="status" aria-live="polite"></div></section><dialog class="admin-reply-template-dialog" data-reply-template-dialog aria-labelledby="reply-template-title"><header><h2 id="reply-template-title">Saved Replies</h2><button type="button" data-close-templates aria-label="Close saved replies">×</button></header><p>Templates are shared with Directors, Managers, and Executives.</p><div data-template-list></div><form data-template-form><input type="hidden" name="id" /><input type="hidden" name="version" /><label for="template-body">Reply text</label><textarea id="template-body" name="body" maxlength="3000" required></textarea><div><button type="button" data-cancel-template-edit>Cancel</button><button class="button button-primary" type="submit">Save Template</button></div></form><p data-template-feedback role="status" aria-live="polite"></p></dialog>${adminHelpManagementMarkup()}</main>`;
}

export function setupAdminEnquiries() {
  const list = document.querySelector('[data-enquiry-list]');
  if (!list) return;
  const inbox = document.querySelector('[data-enquiry-inbox]');
  const loadFeedback = document.querySelector('[data-enquiry-load-feedback]');
  const panel = document.querySelector('[data-enquiry-detail-panel]');
  const detailRoot = document.querySelector('[data-enquiry-detail]');
  const dialog = document.querySelector('[data-reply-template-dialog]');
  const templateList = dialog.querySelector('[data-template-list]');
  const templateForm = dialog.querySelector('[data-template-form]');
  const templateFeedback = dialog.querySelector('[data-template-feedback]');
  let items = [];
  let templates = [];
  let filter = 'pending';
  let selectedId = null;
  let listSequence = 0;

  function paintList() {
    const visible = items.filter((item) => (filter === 'replied') === replied(item));
    list.innerHTML = visible.length ? visible.map(inboxRow).join('') : `<p class="admin-market-empty">${items.length ? 'No enquiries match this filter.' : 'No customer enquiries have been submitted yet.'}</p>`;
    document.querySelectorAll('[data-enquiry-filter]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.enquiryFilter === filter)));
  }
  async function loadList(quiet = false) {
    const sequence = ++listSequence;
    if (!quiet) list.textContent = 'Loading enquiries…';
    const { data, error } = await supabase.rpc('get_admin_support_inbox');
    if (sequence !== listSequence || !document.contains(list)) return;
    if (error) {
      loadFeedback.textContent = error.message || 'The enquiry inbox is unavailable right now.';
      if (!quiet) list.textContent = 'Enquiries could not be loaded.';
      return;
    }
    loadFeedback.textContent = '';
    items = Array.isArray(data) ? data : [];
    const done = items.filter(replied).length;
    document.querySelector('[data-enquiry-total]').textContent = String(items.length);
    document.querySelector('[data-enquiry-pending]').textContent = String(items.length - done);
    document.querySelector('[data-enquiry-replied]').textContent = String(done);
    paintList();
    void refreshAdminSupportNotifications();
  }
  function fillTemplateSelect() {
    const select = detailRoot.querySelector('[data-template-select]');
    if (select) select.innerHTML = '<option value="">Choose a saved reply</option>' + templates.map((item) => `<option value="${escapeHTML(item.id)}">${escapeHTML(item.body.slice(0, 80))}${item.body.length > 80 ? '…' : ''}</option>`).join('');
  }
  async function openDetail(id) {
    selectedId = id;
    inbox.hidden = true;
    panel.hidden = false;
    detailRoot.textContent = 'Loading enquiry…';
    const { data, error } = await supabase.rpc('get_admin_support_enquiry', { p_enquiry_id: id });
    if (selectedId !== id || !document.contains(detailRoot)) return;
    if (error || !data) {
      detailRoot.innerHTML = `<button type="button" class="admin-enquiry-back" data-back-to-inbox>‹ Back to Inbox</button><p role="alert">${escapeHTML(error?.message || 'This enquiry could not be found.')}</p>`;
      return;
    }
    detailRoot.innerHTML = detail(data);
    fillTemplateSelect();
  }
  async function loadTemplates() {
    if (dialog.open) templateList.textContent = 'Loading saved replies…';
    const { data, error } = await supabase.from('support_reply_templates').select('id,body,version,updated_at').order('updated_at', { ascending: false });
    if (!document.contains(dialog)) return;
    if (error) {
      templateList.textContent = 'Saved replies are unavailable.';
      templateFeedback.textContent = error.message || 'Please try again.';
      return;
    }
    templates = Array.isArray(data) ? data : [];
    templateList.innerHTML = templates.length ? templates.map((item) => `<article class="admin-template-item"><p>${escapeHTML(item.body)}</p><div><button type="button" data-edit-template="${escapeHTML(item.id)}">Edit</button><button type="button" data-delete-template="${escapeHTML(item.id)}">Delete</button></div></article>`).join('') : '<p>No saved replies yet.</p>';
    fillTemplateSelect();
  }
  document.querySelectorAll('[data-enquiry-filter]').forEach((button) => button.addEventListener('click', () => { filter = button.dataset.enquiryFilter; paintList(); }));
  list.addEventListener('click', (event) => {
    const button = event.target.closest('[data-open-enquiry]');
    if (button) void openDetail(button.dataset.openEnquiry);
  });
  detailRoot.addEventListener('click', async (event) => {
    if (event.target.closest('[data-back-to-inbox]')) {
      selectedId = null; panel.hidden = true; inbox.hidden = false; void loadList(true); return;
    }
    if (event.target.closest('[data-manage-templates]')) {
      templateFeedback.textContent = ''; void loadTemplates(); dialog.showModal(); return;
    }
    if (event.target.closest('[data-save-reply-template]')) {
      const body = detailRoot.querySelector('[name="reply"]').value.trim();
      const feedback = detailRoot.querySelector('[data-enquiry-reply-feedback]');
      if (!body) { feedback.textContent = 'Write a reply before saving it as a template.'; return; }
      const { error } = await supabase.rpc('save_support_reply_template', { p_id: null, p_expected_version: null, p_body: body });
      feedback.textContent = error?.message || 'Reply saved as a template. It was not sent.';
      if (!error) void loadTemplates();
    }
  });
  detailRoot.addEventListener('change', (event) => {
    if (!event.target.matches('[data-template-select]')) return;
    const template = templates.find((item) => item.id === event.target.value);
    if (template) detailRoot.querySelector('[name="reply"]').value = template.body;
  });
  detailRoot.addEventListener('submit', async (event) => {
    const form = event.target.closest('[data-enquiry-reply-form]');
    if (!form) return;
    event.preventDefault();
    const reply = form.elements.reply.value.trim();
    const feedback = form.querySelector('[data-enquiry-reply-feedback]');
    const button = form.querySelector('[type="submit"]');
    if (!reply) { feedback.textContent = 'Write a reply first.'; return; }
    button.disabled = true; feedback.textContent = 'Sending reply…';
    const { error } = await supabase.rpc('reply_to_support_enquiry', { p_enquiry_id: form.dataset.enquiryId, p_reply: reply });
    button.disabled = false;
    if (error) { feedback.textContent = error.message || 'The reply could not be saved.'; return; }
    await loadList(true); await refreshAdminSupportNotifications(); await openDetail(form.dataset.enquiryId);
    const saved = detailRoot.querySelector('[data-enquiry-reply-feedback]');
    if (saved) saved.textContent = 'Reply sent successfully.';
  });
  dialog.querySelector('[data-close-templates]').addEventListener('click', () => dialog.close());
  dialog.querySelector('[data-cancel-template-edit]').addEventListener('click', () => { templateForm.reset(); templateFeedback.textContent = ''; });
  templateList.addEventListener('click', async (event) => {
    const edit = event.target.closest('[data-edit-template]');
    const remove = event.target.closest('[data-delete-template]');
    const item = templates.find((template) => template.id === (edit?.dataset.editTemplate || remove?.dataset.deleteTemplate));
    if (!item) return;
    if (edit) {
      templateForm.elements.id.value = item.id; templateForm.elements.version.value = item.version;
      templateForm.elements.body.value = item.body; templateForm.elements.body.focus(); return;
    }
    if (!window.confirm('Delete this saved reply template?')) return;
    const { error } = await supabase.rpc('delete_support_reply_template', { p_id: item.id, p_expected_version: item.version });
    templateFeedback.textContent = error?.message || 'Template deleted.';
    await loadTemplates();
  });
  templateForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const body = templateForm.elements.body.value.trim();
    if (!body) { templateFeedback.textContent = 'Enter reply text before saving.'; return; }
    const button = templateForm.querySelector('[type="submit"]');
    button.disabled = true;
    const { error } = await supabase.rpc('save_support_reply_template', {
      p_id: templateForm.elements.id.value || null,
      p_expected_version: templateForm.elements.version.value || null, p_body: body,
    });
    button.disabled = false;
    templateFeedback.textContent = error?.message || 'Template saved.';
    if (!error) templateForm.reset();
    await loadTemplates();
  });
  if (previousSupportListener) document.removeEventListener('furgo-support-enquiries-updated', previousSupportListener);
  previousSupportListener = () => {
    if (document.contains(list)) void loadList(true);
  };
  document.addEventListener('furgo-support-enquiries-updated', previousSupportListener);
  void loadList(); void loadTemplates();
}
