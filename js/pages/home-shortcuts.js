import { legacyDestinationAvailable } from '../service-availability.js';
import { resolvePublicImage, setPublicImage } from '../public-images.js';
import { adminAuthenticationMarkup } from './admin-authentication.js';
import { escapeHTML } from '../shared.js';
import { createSharedAppDataSaver, readSharedAppData } from '../app-data-sync.js';
import { supabase } from '../supabase.js';
import { serviceBannerBucket } from './service-banners.js';

export const homeShortcutSettingsKey = 'furgo-demo-home-service-shortcuts';

export const homeShortcutOptions = [
  { id: 'marketplace', name: 'Marketplace', icon: 'MVP Icon-01.webp', href: '#marketplace' },
  { id: 'local-finder', name: 'Local Finder', icon: 'MVP Icon-06.webp', href: '#local-finder' },
  { id: 'grooming', name: 'Grooming', icon: 'MVP Icon-02.webp', href: '#grooming' },
  { id: 'hotel', name: 'Pet Hotel', icon: 'MVP Icon-04.webp', href: '#hotel' },
  { id: 'daycare', name: 'Pet Daycare', icon: 'MVP Icon-03.webp', href: '#daycare' },
  { id: 'ai-nutritionist', name: 'AI Nutritionist', icon: 'MVP Icon-07.webp', href: '#ai-nutritionist' },
  { id: 'coming-soon', name: 'Coming Soon', icon: 'MVP Icon-08.webp' },
];

const defaultShortcutIds = homeShortcutOptions.map(({ id }) => id);
const comingSoonSettingType = 'coming-soon-image';
const maxComingSoonImageSize = 2 * 1024 * 1024;
let liveRefreshInstalled = false;

function loadHomeShortcutSettings() {
  try {
    const saved = JSON.parse(readSharedAppData(homeShortcutSettingsKey) || 'null');
    if (Array.isArray(saved)) {
      const image = saved.find((item) => item && typeof item === 'object' && item.type === comingSoonSettingType);
      const ids = saved.filter((id, index) => typeof id === 'string' && homeShortcutOptions.some((option) => option.id === id) && saved.indexOf(id) === index);
      if (!image && !ids.includes('coming-soon')) ids.push('coming-soon');
      return { ids, image: image || null };
    }
  } catch { /* Use the built-in home shortcuts until the saved settings can be read. */ }
  return { ids: defaultShortcutIds, image: null };
}

export const loadHomeShortcutIds = () => loadHomeShortcutSettings().ids;
export const comingSoonImageUrl = () => resolvePublicImage(loadHomeShortcutSettings().image?.url || 'Image/Icon/MVP%20Icon-08.webp');
const homeShortcutPayload = (ids, image = loadHomeShortcutSettings().image) => [
  ...ids,
  { type: comingSoonSettingType, path: image?.path || '', url: image?.url || '' },
];

export function homeServiceShortcutsMarkup() {
  const orderedIds = loadHomeShortcutIds();
  const optionsById = new Map(homeShortcutOptions.map((option) => [option.id, option]));
  const icon = (file) => `Image/Icon/${encodeURIComponent(file)}`;
  return orderedIds.map((id) => optionsById.get(id)).filter(Boolean).filter(option => legacyDestinationAvailable(option.href)).map(({ id, name, icon: file, href }) => id === 'coming-soon'
    ? `<button class="shortcut" type="button" data-service="${id}" data-coming-soon-open><img src="${icon(file)}" alt="" /><span>${name}</span></button>`
    : `<a class="shortcut" href="${href}" data-service="${id}"><img src="${icon(file)}" alt="" /><span>${name}</span></a>`
  ).join('');
}

export function setupHomeShortcutLiveRefresh() {
  if (liveRefreshInstalled) return;
  liveRefreshInstalled = true;
  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-coming-soon-open]')) {
      const dialog = document.querySelector('[data-coming-soon-dialog]');
      if (dialog && !dialog.open) dialog.showModal();
    }
    if (event.target.closest('[data-coming-soon-close]')) document.querySelector('[data-coming-soon-dialog]')?.close();
  });
  document.addEventListener('click', (event) => {
    const dialog = event.target.closest('[data-coming-soon-dialog]');
    if (dialog && event.target === dialog) dialog.close();
  });
  window.addEventListener('storage', (event) => {
    if (event.key !== homeShortcutSettingsKey) return;
    const homeHeader = document.querySelector('.mobile-home .home-orange');
    if (!homeHeader) return;
    const markup = homeServiceShortcutsMarkup();
    const nav = homeHeader.querySelector('.service-shortcuts');
    if (!markup) { nav?.remove(); return; }
    if (nav) nav.innerHTML = markup;
    else homeHeader.querySelector('.credit-row')?.insertAdjacentHTML('afterend', `<nav class="service-shortcuts" id="services" aria-label="Pet services">${markup}</nav>`);
    const popupImage = document.querySelector('[data-coming-soon-dialog] img');
    if (popupImage) setPublicImage(popupImage, comingSoonImageUrl());
  });
}

export function comingSoonPopupMarkup() {
  return `<dialog class="home-coming-soon-dialog" data-coming-soon-dialog aria-label="Coming Soon"><button type="button" class="home-coming-soon-close" data-coming-soon-close aria-label="Close Coming Soon image">×</button><img src="${escapeHTML(comingSoonImageUrl())}" alt="Coming Soon" /></dialog>`;
}

export function adminHomeShortcutSettingsMarkup() {
  const shortcutIds = loadHomeShortcutIds();
  const selected = new Set(shortcutIds);
  const rows = [...homeShortcutOptions].sort((a, b) => {
    const rank = (id) => {
      const savedIndex = shortcutIds.indexOf(id);
      return savedIndex >= 0 ? savedIndex : shortcutIds.length + defaultShortcutIds.indexOf(id);
    };
    return rank(a.id) - rank(b.id);
  });
  return `<section class="admin-market-panel admin-home-shortcut-panel" aria-labelledby="home-shortcut-settings-title"><div class="admin-market-panel-heading"><div><span>Customer portal</span><h2 id="home-shortcut-settings-title">Home MVP Functions</h2></div><p>Choose which functions appear on the customer home page and arrange their order. The shortcuts wrap after four per row.</p></div><form data-home-shortcut-settings><p class="admin-home-shortcut-drag-hint">Drag the three-line handle to change the order. Use the up and down arrow keys when the handle is focused.</p><ol class="admin-home-shortcut-list" data-home-shortcut-list>${rows.map(({ id, name, icon }) => `<li class="admin-home-shortcut-row" data-home-shortcut-id="${id}"><button class="admin-home-shortcut-drag" type="button" draggable="false" data-home-shortcut-drag aria-label="Reorder ${escapeHTML(name)}" title="Drag to reorder"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg></button><label><input type="checkbox" data-home-shortcut-enabled ${selected.has(id) ? 'checked' : ''} /><img src="Image/Icon/${encodeURIComponent(icon)}" alt="" /><span>${escapeHTML(name)}</span></label></li>`).join('')}</ol><div class="admin-market-form-actions"><button class="button button-primary" type="submit">Save Home Functions</button><span data-home-shortcut-feedback role="status" aria-live="polite"></span></div></form></section>`;
}

export function setupAdminHomeShortcutSettings() {
  const form = document.querySelector('[data-home-shortcut-settings]');
  const list = form?.querySelector('[data-home-shortcut-list]');
  const feedback = form?.querySelector('[data-home-shortcut-feedback]');
  if (!form || !list || !feedback) return;

  const saveSettings = createSharedAppDataSaver(homeShortcutSettingsKey);
  let draggingRow = null;
  let pointerId = null;
  const moveRow = (row, target, after = false) => {
    if (!row || !target || row === target) return;
    list.insertBefore(row, after ? target.nextElementSibling : target);
  };
  list.addEventListener('pointerdown', (event) => {
    const handle = event.target.closest('[data-home-shortcut-drag]');
    if (!handle || event.button !== 0) return;
    draggingRow = handle.closest('[data-home-shortcut-id]');
    pointerId = event.pointerId;
    draggingRow?.classList.add('is-dragging');
    handle.setPointerCapture?.(pointerId);
    event.preventDefault();
  });
  list.addEventListener('pointermove', (event) => {
    if (!draggingRow || event.pointerId !== pointerId) return;
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-home-shortcut-id]');
    if (!target || !list.contains(target) || target === draggingRow) return;
    const bounds = target.getBoundingClientRect();
    moveRow(draggingRow, target, event.clientY > bounds.top + bounds.height / 2);
  });
  const finishPointerDrag = (event) => {
    if (!draggingRow || (event && event.pointerId !== pointerId)) return;
    draggingRow.classList.remove('is-dragging');
    draggingRow = null;
    pointerId = null;
  };
  list.addEventListener('pointerup', finishPointerDrag);
  list.addEventListener('pointercancel', finishPointerDrag);
  list.addEventListener('keydown', (event) => {
    const handle = event.target.closest('[data-home-shortcut-drag]');
    const row = handle?.closest('[data-home-shortcut-id]');
    if (!row || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const sibling = event.key === 'ArrowUp' ? row.previousElementSibling : row.nextElementSibling;
    if (!sibling) return;
    moveRow(row, sibling, event.key === 'ArrowDown');
    handle.focus();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const selectedIds = [...list.querySelectorAll('[data-home-shortcut-id]')]
      .filter((row) => row.querySelector('[data-home-shortcut-enabled]').checked)
      .map((row) => row.dataset.homeShortcutId);
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    feedback.textContent = 'Saving customer home functions…';
    feedback.classList.remove('is-error');
    try {
      await saveSettings(homeShortcutPayload(selectedIds), { notify: true });
      feedback.textContent = 'Customer home functions saved.';
    } catch (error) {
      feedback.textContent = error.message || 'Home functions could not be saved.';
      feedback.classList.add('is-error');
    } finally {
      submit.disabled = false;
    }
  });

  const imageForm = document.querySelector('[data-coming-soon-image-form]');
  if (!imageForm) return;
  const fileInput = imageForm.querySelector('[data-coming-soon-image-file]');
  const preview = imageForm.querySelector('[data-coming-soon-image-preview]');
  const imageFeedback = imageForm.querySelector('[data-coming-soon-image-feedback]');
  let previewUrl = '';
  const validateFile = async (file) => {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw new Error('Choose a PNG, JPG, or WebP image.');
    if (file.size > maxComingSoonImageSize) throw new Error('The image must be 2 MB or smaller.');
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      if (image.naturalWidth !== image.naturalHeight) throw new Error('Choose a square image with equal width and height.');
    } finally { URL.revokeObjectURL(url); }
  };
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    imageFeedback.textContent = '';
    try {
      await validateFile(file);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      previewUrl = URL.createObjectURL(file);
      preview.src = previewUrl;
    } catch (error) {
      imageFeedback.textContent = error.message || 'The image could not be previewed.';
      fileInput.value = '';
      if (previewUrl) { URL.revokeObjectURL(previewUrl); previewUrl = ''; }
      setPublicImage(preview, comingSoonImageUrl());
    }
  });
  imageForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const file = fileInput.files?.[0];
    if (!file) { imageFeedback.textContent = 'Choose a square image to upload.'; return; }
    const submit = imageForm.querySelector('[type="submit"]');
    submit.disabled = true;
    imageFeedback.textContent = 'Uploading Coming Soon image…';
    let uploadedPath = '';
    let saveAttempted = false;
    try {
      saveSettings.assertReady();
      await validateFile(file);
      const ext = file.type === 'image/jpeg' ? 'jpg' : file.type.split('/')[1];
      uploadedPath = `home-mvp/coming-soon/${crypto.randomUUID()}.${ext}`;
      const storage = supabase.storage.from(serviceBannerBucket);
      const { error } = await storage.upload(uploadedPath, file, { upsert: false, contentType: file.type, cacheControl: '3600' });
      if (error) throw error;
      const url = storage.getPublicUrl(uploadedPath).data.publicUrl;
      saveSettings.assertReady();
      saveAttempted = true;
      await saveSettings(homeShortcutPayload(loadHomeShortcutIds(), { path: uploadedPath, url }), { notify: true });
      imageFeedback.textContent = 'Coming Soon image saved.';
      fileInput.value = '';
      if (previewUrl) { URL.revokeObjectURL(previewUrl); previewUrl = ''; }
      preview.src = url;
    } catch (error) {
      if (uploadedPath && !saveAttempted) {
        try {
          const { error: cleanupError } = await supabase.storage.from(serviceBannerBucket).remove([uploadedPath]);
          if (cleanupError) console.warn('Coming Soon image upload could not be cleaned up:', cleanupError);
        } catch (cleanupError) { console.warn('Coming Soon image upload could not be cleaned up:', cleanupError); }
      }
      imageFeedback.textContent = error.message || 'The Coming Soon image could not be saved.';
    } finally { submit.disabled = false; }
  });
}

export function adminHomeMvpPage() {
  const profile = JSON.parse(sessionStorage.getItem('furgo-demo-user-profile') || '{}');
  const adminName = profile.name || profile.email || 'Director';
  return `<main class="admin-portal-page admin-home-mvp-page"><header class="admin-portal-header"><a class="admin-portal-brand" href="#admin"><img src="Image/Icon/Logo.png" alt="Furgo" /><span>Admin Portal</span></a><div class="admin-portal-account"><span>${escapeHTML(adminName)}</span><a class="admin-customer-portal-link" href="#home?portal=customer">Open Customer Portal</a></div></header><header class="admin-market-heading"><a href="#admin" aria-label="Back to Admin Home">‹</a><div><span>Manage Web</span><h1>Manage App</h1></div></header>${adminAuthenticationMarkup()}${adminHomeShortcutSettingsMarkup()}<section class="admin-market-panel admin-coming-soon-panel" aria-labelledby="admin-coming-soon-title"><div class="admin-market-panel-heading"><div><span>Customer portal</span><h2 id="admin-coming-soon-title">Coming Soon Popup</h2></div><p>Upload a square image to show when customers select Coming Soon on the home page.</p></div><form data-coming-soon-image-form><label>Popup image<input type="file" accept="image/png,image/jpeg,image/webp" data-coming-soon-image-file /><small>Square PNG, JPG, or WebP · maximum 2 MB</small></label><img class="admin-coming-soon-preview" data-coming-soon-image-preview src="${escapeHTML(comingSoonImageUrl())}" alt="Current Coming Soon popup preview" /><div class="admin-market-form-actions"><button class="button button-primary" type="submit">Save Popup Image</button><span data-coming-soon-image-feedback role="status" aria-live="polite"></span></div></form></section></main>`;
}
