import { legacyDestinationAvailable } from '../service-availability.js';
import { escapeHTML } from '../shared.js';
import { supabase } from '../supabase.js';

const endpoint = supabase.supabaseUrl + '/functions/v1/furgo-promotion-package';
const publicKey = supabase.supabaseKey;
const routeAllowlist = new Set([
  '#home',
  '#marketplace',
  '#grooming',
  '#hotel',
  '#daycare',
  '#local-finder',
  '#profile',
]);
const validDestination = (value) => {
  if (routeAllowlist.has(value)) return true;
  if (typeof value !== 'string' || !/^https:\/\/[^\s\\]+$/i.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
};
const nodeTypes = new Set([
  'heading',
  'text',
  'hero',
  'gallery',
  'layout',
  'productCard',
  'voucher',
  'countdown',
  'faq',
  'cta',
  'terms',
]);

async function packageRequest(slug, token = '') {
  const headers = token ? { apikey: publicKey, Authorization: `Bearer ${token}` } : { apikey: publicKey };
  const response = await fetch(`${endpoint}?slug=${encodeURIComponent(slug)}${token ? '&preview=1' : ''}`, {
    headers,
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new Error(
      response.status === 404 ? 'Promotion page is unavailable.' : 'Promotion package could not be loaded.',
    );
  }
  const result = await response.json();
  await Promise.all(
    Object.entries(result.assets).map(async ([key, path]) => {
      if (typeof path !== 'string' || !path.startsWith('?slug=')) throw Error('Missing campaign image.');
      if (!token) {
        result.assets[key] = endpoint + path;
        return;
      }
      const file = await fetch(endpoint + path + '&preview=1', { headers, cache: 'no-store' });
      if (!file.ok) throw Error('Preview image unavailable.');
      result.assets[key] = URL.createObjectURL(await file.blob());
    }),
  );
  return result;
}

function element(tag, className, text) {
  const item = document.createElement(tag);
  if (className) item.className = className;
  if (text) item.textContent = text;
  return item;
}
function renderSection(section, assets) {
  if (!section || typeof section !== 'object' || !nodeTypes.has(section.type)) return null;
  const wrapper = element('section', `furgo-promo-section furgo-promo-${section.type}`);
  const text = (key) => typeof section[key] === 'string' ? section[key] : '';
  if (section.type === 'hero') {
    const picture = document.createElement('picture');
    if (section.mobileImage && assets[section.mobileImage]) {
      const source = document.createElement('source');
      source.media = '(max-width: 600px)';
      source.srcset = assets[section.mobileImage];
      picture.append(source);
    }
    if (section.image && assets[section.image]) {
      const image = document.createElement('img');
      image.src = assets[section.image];
      image.alt = text('alt') || text('title');
      image.loading = 'eager';
      picture.append(image);
      wrapper.append(picture);
    }
  }
  if (section.type === 'heading') {
    wrapper.append(element(section.level === 1 ? 'h1' : 'h2', '', text('text') || text('title')));
  } else if (section.type === 'text' || section.type === 'terms') {
    wrapper.append(element(section.type === 'terms' ? 'small' : 'p', '', text('text') || text('body')));
  } else if (section.type === 'voucher') {
    wrapper.append(element('strong', 'furgo-promo-voucher-code', text('code')));
    wrapper.append(element('p', '', text('text') || text('title')));
  } else if (section.type === 'countdown') {
    wrapper.append(element('h2', '', text('title') || 'Offer ends'));
    const time = element('time', 'furgo-promo-countdown');
    const end = Date.parse(text('endsAt'));
    let started = false;
    const tick = () => {
      if (started && !time.isConnected) {
        clearInterval(timer);
        return;
      }
      started = true;
      const left = end - Date.now();
      if (!Number.isFinite(end) || left <= 0) {
        time.textContent = 'Offer ended';
        clearInterval(timer);
        return;
      }
      const days = Math.floor(left / 86400000),
        hours = Math.floor(left / 3600000) % 24,
        minutes = Math.floor(left / 60000) % 60,
        seconds = Math.floor(left / 1000) % 60;
      time.textContent = `${days}d ${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m ${
        String(seconds).padStart(2, '0')
      }s`;
    };
    const timer = window.setInterval(tick, 1000);
    tick();
    wrapper.append(time);
  } else if (section.type === 'cta') {
    wrapper.append(element('p', '', text('text') || text('title')));
    if (validDestination(section.destination) && legacyDestinationAvailable(section.destination)) {
      const link = element('a', 'button button-primary', text('label') || 'Explore offer');
      link.href = section.destination;
      if (/^https:/i.test(link.href)) {
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      }
      wrapper.append(link);
    }
  } else if (section.type === 'faq') {
    for (const item of Array.isArray(section.items) ? section.items : []) {
      const details = document.createElement('details');
      details.append(
        element('summary', '', item.question || item.title || 'Details'),
        element('p', '', item.answer || item.text || ''),
      );
      wrapper.append(details);
    }
  } else if (['gallery', 'layout', 'productCard'].includes(section.type)) {
    const list = element('div', `furgo-promo-${section.type}-items`);
    for (const item of Array.isArray(section.items) ? section.items : []) {
      if (item.type) {
        const child = renderSection(item, assets);
        if (child) list.append(child);
        continue;
      }
      const card = element('article', 'furgo-promo-item');
      if (item.image && assets[item.image]) {
        const picture = element('picture');
        if (item.mobileImage && assets[item.mobileImage]) {
          const source = element('source');
          source.media = '(max-width:600px)';
          source.srcset = assets[item.mobileImage];
          picture.append(source);
        }
        const image = element('img');
        image.src = assets[item.image];
        image.alt = item.title || '';
        image.loading = 'lazy';
        picture.append(image);
        card.append(picture);
      }
      if (item.title) card.append(element('h3', '', item.title));
      if (item.text) card.append(element('p', '', item.text));
      if (item.price) card.append(element('strong', '', item.price));
      if (item.destination && validDestination(item.destination) && legacyDestinationAvailable(item.destination)) {
        const link = element('a', '', item.label || 'Learn more');
        link.href = item.destination;
        if (/^https:/i.test(link.href)) {
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
        }
        card.append(link);
      }
      list.append(card);
    }
    wrapper.append(list);
  }
  return wrapper;
}

export function promotionPackagePage(slug) {
  return `<main class="furgo-promo-landing" data-promotion-landing data-promotion-slug="${
    escapeHTML(slug)
  }"><p role="status">Loading promotion…</p></main>`;
}
export async function setupPromotionLanding(root = document.querySelector('[data-promotion-landing]')) {
  if (!root) return;
  try {
    const data = await packageRequest(root.dataset.promotionSlug);
    if (!root.isConnected) return;
    const content = document.createDocumentFragment();
    content.append(element('header', 'furgo-promo-landing-header', data.title));
    for (const section of data.landingPage.sections) {
      const rendered = renderSection(section, data.assets);
      if (rendered) content.append(rendered);
    }
    root.replaceChildren(content);
    // Recheck after browser back/forward cache restores, including offline.
    window.addEventListener('pageshow', (event) => {
      if (event.persisted && root.isConnected) {
        root.replaceChildren(element('p', '', 'Loading promotion…'));
        void setupPromotionLanding(root);
      }
    }, { once: true });
  } catch {
    if (root.isConnected) {
      root.replaceChildren(element('p', 'furgo-promo-unavailable', 'This promotion is unavailable.'));
    }
  }
}

export function setupPromotionPackageManager(root = document.querySelector('.admin-promotions-page')) {
  if (!root) return;
  const list = root.querySelector('[data-admin-promo-list]');
  const importForm = root.querySelector('[data-package-import-form]');
  const dialog = root.querySelector('[data-package-import-dialog]');
  const feedback = root.querySelector('[data-package-import-feedback]');
  if (!list || !importForm || !dialog || importForm.dataset.bound) return;
  importForm.dataset.bound = 'true';
  const thumbnailUrls = new Set();
  const readOrder = async () => {
    const { data, error } = await supabase.rpc('get_promotion_display_order');
    if (error) throw error;
    return data || [];
  };
  const packageThumbnail = async (slug, website) => {
    if (!website) return '';
    const session = (await supabase.auth.getSession()).data.session;
    if (!session?.access_token) return '';
    const headers = { apikey: publicKey, Authorization: `Bearer ${session.access_token}` };
    const info = await fetch(`${endpoint}?slug=${encodeURIComponent(slug)}&preview=1`, { headers, cache: 'no-store' });
    if (!info.ok) return '';
    const data = await info.json();
    const assetPath = data.assets?.[website];
    if (!assetPath) return '';
    const image = await fetch(`${endpoint}${assetPath}&preview=1`, { headers, cache: 'no-store' });
    if (!image.ok) return '';
    const objectUrl = URL.createObjectURL(await image.blob());
    thumbnailUrls.add(objectUrl);
    return objectUrl;
  };
  const applyFilter = () => {
    const active = root.querySelector('[data-promotion-filter][aria-pressed=true]')?.dataset.promotionFilter || 'all';
    list.querySelectorAll('[data-promotion-row]').forEach((row) => {
      row.hidden = active !== 'all' && active !== row.dataset.promotionStatus;
    });
  };
  const load = async () => {
    const { data, error } = await supabase.from('promotion_packages').select(
      'id,slug,title,state,manifest,display_order,updated_at',
    ).order('display_order').order('updated_at', { ascending: false });
    if (!root.isConnected) return;
    if (error) {
      const empty = list.querySelector('[data-package-load-error]') || document.createElement('li');
      empty.dataset.packageLoadError = 'true';
      empty.className = 'admin-promo-empty';
      empty.textContent = 'Promotion packages are unavailable. Apply the package migration first.';
      if (!empty.isConnected) list.append(empty);
      return;
    }
    thumbnailUrls.forEach((url) => URL.revokeObjectURL(url));
    thumbnailUrls.clear();
    list.querySelectorAll('[data-package-row], [data-package-load-error]').forEach((row) => row.remove());
    const rows = await Promise.all((data || []).map(async (item) => {
      const status = item.state === 'live' ? 'live' : 'draft';
      const thumb = await packageThumbnail(item.slug, item.manifest?.banners?.website);
      const row = document.createElement('li');
      row.className = 'admin-promo-row';
      row.dataset.promotionRow = '';
      row.dataset.promotionKind = 'package';
      row.dataset.promotionId = item.id;
      row.dataset.packageRow = item.id;
      row.dataset.promotionStatus = status;
      row.innerHTML = `<button class="admin-promo-reorder-handle" type="button" draggable="true" data-reorder-promotion="package:${escapeHTML(item.id)}" aria-label="Drag to reorder ${escapeHTML(item.title)}"><span aria-hidden="true">≡</span></button><img src="${escapeHTML(thumb)}" alt="" loading="lazy" /><div class="admin-promo-card-meta"><div class="admin-promo-card-heading"><strong>${escapeHTML(item.title)}</strong><span class="admin-promo-type">Package</span><span class="admin-promo-status">${status === 'live' ? 'Live' : 'Draft'}</span></div><span class="admin-promo-destination">#${escapeHTML(item.slug)}</span></div><div class="admin-promo-row-actions"><button type="button" class="admin-promo-preview-action" data-package-preview="${escapeHTML(item.slug)}">Preview</button><button type="button" class="admin-promo-edit-action" data-package-replace="${escapeHTML(item.slug)}">Replace</button>${status === 'live' ? `<button type="button" data-package-state="unpublished" data-package-id="${escapeHTML(item.id)}">Unpublish</button>` : `<button type="button" data-package-state="live" data-package-id="${escapeHTML(item.id)}">Go Live</button>`}<button type="button" data-package-delete="${escapeHTML(item.id)}" class="admin-promo-delete-action" aria-label="Delete ${escapeHTML(item.title)} permanently" title="Delete permanently"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4.5 7h15M9 7V4.5h6V7m-8.5 0 1 13h9l1-13M10 10.5v6.5m4-6.5v6.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>`;
      return row;
    }));
    rows.forEach((row) => list.append(row));
    try {
      const order = await readOrder();
      const rank = new Map(order.map((item, index) => [`${item.promotion_type}:${item.promotion_id}`, index]));
      [...list.querySelectorAll('[data-promotion-row]')]
        .sort((a, b) => (rank.get(`${a.dataset.promotionKind}:${a.dataset.promotionId}`) ?? Number.MAX_SAFE_INTEGER) - (rank.get(`${b.dataset.promotionKind}:${b.dataset.promotionId}`) ?? Number.MAX_SAFE_INTEGER))
        .forEach((row) => list.append(row));
    } catch { /* A local migration may still need to be applied. */ }
    const count = [...list.querySelectorAll('[data-promotion-row]')].filter((row) => row.dataset.promotionStatus === 'live').length;
    root.querySelector('[data-promotion-count]').textContent = `${count} live promotions`;
    applyFilter();
  };
  const saveOrder = async () => {
    const items = [...list.querySelectorAll('[data-promotion-row]')].map((row) => ({
      type: row.dataset.promotionKind,
      id: row.dataset.promotionId,
    }));
    const { error } = await supabase.rpc('set_promotion_display_order', { p_items: items });
    if (error) {
      await load();
      throw new Error('Promotion order could not be saved. Check the database migration and try again.');
    }
  };
  let dragged = null;
  list.addEventListener('keydown', async (event) => {
    const handle = event.target.closest('[data-reorder-promotion]');
    if (!handle || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const row = handle.closest('[data-promotion-row]');
    let neighbor = event.key === 'ArrowUp' ? row.previousElementSibling : row.nextElementSibling;
    while (neighbor && neighbor.hidden) neighbor = event.key === 'ArrowUp' ? neighbor.previousElementSibling : neighbor.nextElementSibling;
    if (!neighbor?.matches('[data-promotion-row]')) return;
    if (event.key === 'ArrowUp') list.insertBefore(row, neighbor);
    else list.insertBefore(neighbor, row);
    try { await saveOrder(); handle.focus(); } catch (error) { window.alert(error.message); }
  });
  list.addEventListener('dragstart', (event) => {
    const handle = event.target.closest('[data-reorder-promotion]');
    if (!handle || !event.dataTransfer) return;
    dragged = handle.closest('[data-promotion-row]');
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', handle.dataset.reorderPromotion);
    dragged.classList.add('is-reordering');
  });
  list.addEventListener('dragover', (event) => {
    const row = event.target.closest('[data-promotion-row]');
    if (!row || row === dragged || !dragged) return;
    event.preventDefault();
    list.querySelectorAll('.is-drop-target').forEach((item) => item.classList.remove('is-drop-target'));
    row.classList.add('is-drop-target');
  });
  list.addEventListener('drop', async (event) => {
    const target = event.target.closest('[data-promotion-row]');
    if (!target || !dragged || target === dragged) return;
    event.preventDefault();
    const after = event.clientY >= target.getBoundingClientRect().top + target.getBoundingClientRect().height / 2;
    list.insertBefore(dragged, after ? target.nextSibling : target);
    try { await saveOrder(); } catch (error) { window.alert(error.message); }
  });
  list.addEventListener('dragend', () => {
    list.querySelectorAll('.is-reordering, .is-drop-target').forEach((row) => row.classList.remove('is-reordering', 'is-drop-target'));
    dragged = null;
  });
  dialog.addEventListener('close', () => {
    delete importForm.dataset.replaceSlug;
    feedback.textContent = '';
    importForm.reset();
  });
  void load();
  importForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const file = importForm.elements.package.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      feedback.textContent = 'Choose a ZIP file no larger than 10 MB.';
      return;
    }
    const session = (await supabase.auth.getSession()).data.session;
    if (!session) {
      feedback.textContent = 'Sign in again to import a package.';
      return;
    }
    const submit = importForm.querySelector('button[type="submit"]');
    submit.disabled = true;
    feedback.textContent = 'Validating and importing package…';
    try {
      const headers = {
        apikey: publicKey,
        Authorization: `Bearer ${session.access_token}`,
        'Content-Type': 'application/zip',
        'x-package-action': 'import',
      };
      if (importForm.dataset.replaceSlug) headers['x-package-replace-slug'] = importForm.dataset.replaceSlug;
      const response = await fetch(endpoint, { method: 'POST', headers, body: file });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || result.error || 'Import failed.');
      feedback.textContent = `${result.replaced ? 'Package replaced' : 'Package imported'} as a draft. Original ZIP was discarded.`;
      delete importForm.dataset.replaceSlug;
      importForm.reset();
      await load();
    } catch (error) {
      feedback.textContent = error.message || 'Package import failed. Retry with the original ZIP.';
    } finally {
      submit.disabled = false;
    }
  });
  root.addEventListener('click', async (event) => {
    try {
      const preview = event.target.closest('[data-package-preview]');
      if (preview) {
        const session = (await supabase.auth.getSession()).data.session;
        if (!session?.access_token) throw Error('Session ended.');
        try {
          const data = await packageRequest(preview.dataset.packagePreview, session.access_token);
          const stage = root.querySelector('[data-promo-preview-stage]');
          const previewDialog = root.querySelector('[data-promo-preview-dialog]');
          previewDialog.addEventListener('close', () => {
            Object.values(data.assets).forEach((url) => URL.revokeObjectURL(url));
            stage.replaceChildren();
          }, { once: true });
          stage.replaceChildren();
          stage.classList.remove('is-mobile');
          stage.append(element('h2', '', data.title));
          for (const section of data.landingPage.sections) {
            const rendered = renderSection(section, data.assets);
            if (rendered) stage.append(rendered);
          }
          stage.querySelectorAll('source').forEach((source) => source.media = 'not all');
          previewDialog.showModal();
        } catch (error) {
          window.alert(error.message);
        }
        return;
      }
      const state = event.target.closest('[data-package-state]');
      if (state) {
        const { error } = await supabase.rpc('set_promotion_package_state', {
          p_id: state.dataset.packageId,
          p_state: state.dataset.packageState,
        });
        if (error) window.alert('The package state could not be changed.');
        await load();
        return;
      }
      const remove = event.target.closest('[data-package-delete]');
      if (remove) {
        if (!window.confirm('Delete this promotion package permanently?')) return;
        const session = (await supabase.auth.getSession()).data.session;
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            apikey: publicKey,
            Authorization: `Bearer ${session?.access_token || ''}`,
            'Content-Type': 'application/json',
            'x-package-action': 'delete',
          },
          body: JSON.stringify({ id: remove.dataset.packageDelete }),
        });
        if (!response.ok) window.alert('Deletion could not be confirmed. Reload the list to check its status.');
        await load();
        return;
      }
      const replace = event.target.closest('[data-package-replace]');
      if (replace) {
        importForm.dataset.replaceSlug = replace.dataset.packageReplace;
        dialog.showModal();
        feedback.textContent = `Choose a ZIP with slug “${replace.dataset.packageReplace}”. Import will replace its draft package safely.`;
        importForm.querySelector('input[type="file"]').focus();
      }
    } catch {
      window.alert('Action could not be confirmed. Reload to check the current status.');
    }
  });
}

export async function setupPublishedBanners() {
  const track = document.querySelector('.promo-track');
  if (!track) return;
  try {
    const response = await fetch(endpoint + '?banners=1', {
      headers: { apikey: publicKey },
      cache: 'no-store',
    });
    if (!response.ok || !track.isConnected) return;
    const rows = await response.json();
    if (!track.isConnected || !Array.isArray(rows)) return;
    for (const { id, slug, title, banners } of rows) {
      const link = element('a', 'promo-banner');
      link.dataset.promotionKind = 'package';
      link.dataset.promotionId = id;
      link.href = '#promotion?slug=' + encodeURIComponent(slug);
      const src = (path) =>
        endpoint + '?slug=' + encodeURIComponent(slug) + '&asset=' + encodeURIComponent(path);
      const picture = element('picture');
      if (banners.mobile) {
        const mobile = element('source');
        mobile.media = '(max-width:640px)';
        mobile.srcset = src(banners.mobile);
        picture.append(mobile);
      }
      const img = element('img');
      img.alt = title;
      img.src = src(banners.website);
      img.onerror = () => link.remove();
      picture.append(img);
      link.append(picture);
      track.querySelector('.promo-empty')?.remove();
      track.append(link);
    }
    const { data: order, error: orderError } = await supabase.rpc('get_promotion_display_order');
    if (!orderError && Array.isArray(order)) {
      const rank = new Map(order.map((item, index) => [`${item.promotion_type}:${item.promotion_id}`, index]));
      [...track.querySelectorAll('.promo-banner')]
        .sort((a, b) => (rank.get(`${a.dataset.promotionKind}:${a.dataset.promotionId}`) ?? Number.MAX_SAFE_INTEGER) - (rank.get(`${b.dataset.promotionKind}:${b.dataset.promotionId}`) ?? Number.MAX_SAFE_INTEGER))
        .forEach((card) => track.append(card));
    }
  } catch { /* Legacy promotions are available offline. */ }
}
