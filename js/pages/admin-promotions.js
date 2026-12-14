import { readSharedAppData } from '../app-data-sync.js';
import { escapeHTML } from '../shared.js';
import { supabase } from '../supabase.js';

export const promotionStorageKey = 'furgo-demo-promotions';
export const maximumPromotions = 8;

export function loadBannerRecords() {
  try {
    const records = JSON.parse(readSharedAppData(promotionStorageKey) || '[]');
    return Array.isArray(records) ? records : [];
  } catch { return []; }
}

// Reads the locally configured promotions, keeping the Home carousel within its eight-banner limit.
export function loadPromotions() {
  return loadBannerRecords().filter((item) => item.type !== 'announcement').slice(0, maximumPromotions);
}

export function loadAnnouncements() {
  return loadBannerRecords().filter((item) => item.type === 'announcement').slice(0, maximumPromotions);
}

export function localFinderAnnouncementsManagementMarkup() {
  const announcements = loadAnnouncements();
  const announcementRows = announcements.map((announcement) => `<li class="admin-promo-row"><img src="${escapeHTML(announcement.image)}" alt="" /><div><strong>${escapeHTML(announcement.title)}</strong><span>${escapeHTML(announcement.details || announcement.destination || 'Local Finder announcement')}</span></div><button type="button" data-delete-announcement="${escapeHTML(announcement.id)}" aria-label="Delete ${escapeHTML(announcement.title)}">×</button></li>`).join('');
  return `<section class="admin-promotions-panel admin-announcements-panel">
    <h2>Local Finder Announcements <span data-announcement-count>${announcements.length} / ${maximumPromotions}</span></h2>
    <p class="admin-promo-guidance">Create a banner with a title and details. It will appear in the Announcement section on the customer Local Finder page. Images are resized and compressed before saving.</p>
    <form class="admin-promo-form" data-admin-banner-form="announcement">
      <label>Announcement title<input name="title" required maxlength="80" placeholder="e.g. New pet-friendly venues this month" /></label>
      <label>Announcement details<textarea name="details" required maxlength="300" rows="3" placeholder="Add the information customers should know."></textarea></label>
      <label>Destination page or URL (optional)<input name="destination" placeholder="e.g. #local-finder-list?category=cafe or https://example.com" /></label>
      <label class="admin-promo-file">Website banner <span>Recommended 1200 × 600 px · max 2 MB</span><input name="banner" type="file" accept="image/png,image/jpeg,image/webp" required data-promo-banner /></label>
      <label class="admin-promo-file">Mobile banner (optional) <span>Recommended 900 × 450 px · max 2 MB</span><input name="mobileBanner" type="file" accept="image/png,image/jpeg,image/webp" data-promo-mobile-banner /></label>
      <div class="admin-promo-previews"><img class="admin-promo-preview" data-promo-preview alt="Website announcement banner preview" hidden /><img class="admin-promo-preview" data-promo-mobile-preview alt="Mobile announcement banner preview" hidden /></div>
      <div class="form-feedback" data-admin-promo-feedback role="status" aria-live="polite"></div>
      <button class="button button-primary" type="submit" ${announcements.length >= maximumPromotions ? 'disabled' : ''}>${announcements.length >= maximumPromotions ? 'Announcement limit reached' : 'Add Announcement'}</button>
    </form>
    <ul class="admin-promo-list" data-admin-announcement-list>${announcementRows || '<li class="admin-promo-empty">No announcements are set up yet.</li>'}</ul>
  </section>`;
}

// Accepts internal app routes and secure external destinations configured by an admin.
export function normalizePromotionDestination(value) {
  const destination = String(value || '').trim();
  if (/^#[a-zA-Z0-9_/?&=%.-]+$/.test(destination)) return destination;
  try {
    const url = new URL(destination);
    return url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}

// Admin prototype: create up to eight image promotions and choose the page each banner opens.
export function adminPromotionsPage() {
  const promotions = loadPromotions();
  const promotionRows = promotions.map((promotion) => `<li class="admin-promo-row"><img src="${escapeHTML(promotion.image)}" alt="" /><div><strong>${escapeHTML(promotion.title)}</strong><span>${escapeHTML(promotion.destination)}</span></div><button type="button" data-delete-promotion="${escapeHTML(promotion.id)}" aria-label="Delete ${escapeHTML(promotion.title)}">×</button></li>`).join('');
  const isFull = promotions.length >= maximumPromotions;
  let role = '';
  try { role = JSON.parse(sessionStorage.getItem('furgo-demo-user-profile') || '{}').role || ''; } catch { /* Server checks access. */ }
  const notificationManagement = ['director','admin'].includes(role) ? `<section class="admin-promotions-panel admin-promotion-notifications" data-promotion-notifications>
      <h2>Promotions &amp; Offers Notifications</h2>
      <p class="admin-promo-guidance">Send a notification manually to eligible customers. Uploading a banner does not send one.</p>
      <p data-promotion-usage role="status">Checking daily and monthly allowance…</p>
      <form class="admin-promo-form" data-promotion-notification-form>
        <label>Notification title<input name="title" maxlength="120" required /></label>
        <label>Message<textarea name="message" maxlength="1000" rows="4" required></textarea></label>
        <label>Furgo app destination (optional)<input name="link" maxlength="300" placeholder="#marketplace" /></label>
        <div class="form-feedback" data-promotion-notification-feedback role="status" aria-live="polite"></div>
        <button class="button button-light" type="submit">Preview &amp; count recipients</button>
      </form>
      <div data-promotion-notification-preview hidden><h3>Notification preview</h3><strong data-preview-title></strong><p data-preview-message></p><small data-preview-link></small><p data-preview-count></p><button class="button button-primary" type="button" data-publish-promotion-notification>Confirm &amp; publish</button></div>
    </section>` : '';

  return `<main class="admin-promotions-page">
    <header class="admin-promotions-heading"><a href="#admin" aria-label="Back to Admin Portal">‹</a><div><span>Admin tools</span><h1>Manage Promotions</h1></div></header>
    <section class="admin-promotions-panel">
      <h2>Promotion Banners <span data-promotion-count>${promotions.length} / ${maximumPromotions}</span></h2>
      <p class="admin-promo-guidance">For a sharp mobile display, use 1200 × 600 px for the website image and 900 × 450 px for an optional mobile image. Both are center-cropped to a 2:1 ratio. PNG, JPG, or WebP only; each file can be up to 2 MB. Images are resized and compressed before saving. A maximum of eight promotions can be active.</p>
      <form class="admin-promo-form" data-admin-promo-form data-admin-banner-form="promotion">
        <label>Promotion title<input name="title" required maxlength="80" placeholder="e.g. 20% off grooming" /></label>
        <label>Destination page or URL<input name="destination" required placeholder="e.g. #profile or https://example.com" /></label>
        <label class="admin-promo-file">Website banner <span>Recommended 1200 × 600 px · max 2 MB</span><input name="banner" type="file" accept="image/png,image/jpeg,image/webp" required data-promo-banner /></label>
        <label class="admin-promo-file">Mobile banner (optional) <span>Recommended 900 × 450 px · max 2 MB</span><input name="mobileBanner" type="file" accept="image/png,image/jpeg,image/webp" data-promo-mobile-banner /></label>
        <div class="admin-promo-previews"><img class="admin-promo-preview" data-promo-preview alt="Website promotion banner preview" hidden /><img class="admin-promo-preview" data-promo-mobile-preview alt="Mobile promotion banner preview" hidden /></div>
        <div class="form-feedback" data-admin-promo-feedback role="status" aria-live="polite"></div>
        <button class="button button-primary" type="submit" data-add-promotion ${isFull ? 'disabled' : ''}>${isFull ? 'Promotion limit reached' : 'Add Promotion'}</button>
      </form>
      <ul class="admin-promo-list" data-admin-promo-list>${promotionRows || '<li class="admin-promo-empty">No promotions are set up yet.</li>'}</ul>
    </section>${notificationManagement}
  </main>`;
}

export function setupPromotionNotifications() {
  const section = document.querySelector('[data-promotion-notifications]');
  if (!section) return;
  const form = section.querySelector('[data-promotion-notification-form]');
  const usage = section.querySelector('[data-promotion-usage]');
  const feedback = section.querySelector('[data-promotion-notification-feedback]');
  const preview = section.querySelector('[data-promotion-notification-preview]');
  const publish = section.querySelector('[data-publish-promotion-notification]');
  let token = null;
  let confirmedContent = null;
  let revision = 0;
  const showError = (message, error) => {
    if (error) console.warn('Promotion notification:', error);
    feedback.textContent = message;
    feedback.classList.add('visible');
  };
  const refreshUsage = async () => {
    const { data, error } = await supabase.rpc('wp05_promotion_status');
    if (!section.isConnected) return;
    if (error) { usage.textContent = 'Publication allowance is unavailable right now.'; console.warn('Promotion allowance:', error); return; }
    const dayReset = new Date(data.day_resets_at).toLocaleString('en-MY', { timeZone: 'Asia/Kuala_Lumpur', dateStyle: 'medium', timeStyle: 'short' });
    const monthReset = new Date(data.month_resets_at).toLocaleString('en-MY', { timeZone: 'Asia/Kuala_Lumpur', dateStyle: 'medium', timeStyle: 'short' });
    usage.textContent = `${data.today_used}/1 today · ${data.month_used}/4 this month. Remaining: ${data.today_remaining} today, ${data.month_remaining} this month. Resets: ${dayReset} and ${monthReset} (Malaysia time).${data.paused ? ' Promotional notifications are paused.' : ''}`;
  };
  void refreshUsage();
  form.addEventListener('input', () => { revision += 1; token = null; confirmedContent = null; preview.hidden = true; });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const content = { title: form.elements.title.value.trim(), message: form.elements.message.value.trim(), link: form.elements.link.value.trim() };
    const previewRevision = revision;
    if (content.link && !/^#[A-Za-z0-9/?=&_-]+$/.test(content.link)) {
      showError('Enter a Furgo app destination starting with #.'); return;
    }
    feedback.textContent = 'Preparing preview…';
    const { data, error } = await supabase.rpc('wp05_preview_promotion', {
      p_title: content.title, p_message: content.message, p_link: content.link || null,
    });
    if (!section.isConnected || previewRevision !== revision) return;
    if (error) { showError('Could not prepare this notification. Check the allowance and try again.', error); return; }
    token = data.token;
    confirmedContent = content;
    section.querySelector('[data-preview-title]').textContent = content.title;
    section.querySelector('[data-preview-message]').textContent = content.message;
    section.querySelector('[data-preview-link]').textContent = content.link || 'Opens Furgo Home';
    section.querySelector('[data-preview-count]').textContent = `Estimated eligible recipients: ${data.recipient_count}.`;
    preview.hidden = false;
    feedback.textContent = '';
    feedback.classList.remove('visible');
    await refreshUsage();
  });
  publish.addEventListener('click', async () => {
    if (!token || !confirmedContent || !window.confirm(`Publish “${confirmedContent.title}” to the eligible customers shown in the preview?`)) return;
    publish.disabled = true;
    const { data, error } = await supabase.rpc('wp05_publish_promotion', {
      p_token: token, p_title: confirmedContent.title, p_message: confirmedContent.message,
      p_link: confirmedContent.link || null,
    });
    if (!section.isConnected) return;
    publish.disabled = false;
    if (error) { showError('Notification was not published. Check the allowance and try again.', error); await refreshUsage(); return; }
    feedback.textContent = `Notification published. Reference: ${data}.`;
    feedback.classList.add('visible');
    token = null;
    confirmedContent = null;
    preview.hidden = true;
    form.reset();
    await refreshUsage();
  });
}
