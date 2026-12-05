import { createSharedAppDataSaver, readSharedAppData } from '../app-data-sync.js';
import { deleteHelpItem, getHelpContentSnapshot, refreshHelpContent, reorderHelpDetails, saveHelpItem } from '../help-content.js';
import { escapeHTML, loadHelpCenterDetails } from '../shared.js';

const detailsKey = 'furgo-demo-help-center-details';
let notice = { kind: '', message: '' };
let faqListOpen = false;

function itemRows(items, kind, canEdit) {
  return items.map((item) => {
    const title = kind === 'faq' ? item.topic : item.title;
    const content = kind === 'faq' ? item.answer : item.content;
    const actions = canEdit ? `<div class="admin-help-item-actions"><button type="button" data-edit-help-item="${kind}" data-item-id="${escapeHTML(item.id)}">Edit</button><button type="button" data-delete-help-item="${kind}" data-item-id="${escapeHTML(item.id)}">Delete</button></div>` : '';
    const sort = kind === 'detail' && canEdit ? `<div class="admin-help-sort-controls"><button type="button" class="admin-help-drag-handle" data-help-drag-handle aria-label="Drag ${escapeHTML(title)} to reorder; press Alt with an arrow key to move it">☰</button><button type="button" data-move-detail="up" aria-label="Move ${escapeHTML(title)} up">↑</button><button type="button" data-move-detail="down" aria-label="Move ${escapeHTML(title)} down">↓</button></div>` : '';
    const position = kind === 'detail' ? `<span class="admin-help-position" data-help-position aria-label="Display order ${item.display_order}">${item.display_order}</span>` : '';
    return `<li class="admin-help-item" data-help-item-id="${escapeHTML(item.id)}">${position}${sort}<div class="admin-help-item-copy"><h3>${escapeHTML(title)}</h3><p>${escapeHTML(content)}</p></div>${actions}</li>`;
  }).join('');
}

export function adminHelpManagementMarkup() {
  const profile = JSON.parse(sessionStorage.getItem('furgo-demo-user-profile') || '{}');
  const canEdit = ['director', 'admin'].includes(profile.role);
  const current = getHelpContentSnapshot();
  const canManage = canEdit && current.status === 'ready';
  const legacy = loadHelpCenterDetails();
  const state = current.status === 'loading' ? '<p role="status">Loading Help Centre content…</p>'
    : current.status === 'error' ? '<p role="alert">Help Centre content could not be loaded. Saved content may be out of date.</p><button type="button" class="button button-light" data-reload-help>Retry loading</button>' : '';
  const faqRows = itemRows(current.faqs, 'faq', canManage);
  const detailRows = itemRows(current.details, 'detail', canManage);
  const faqPanel = `<section class="admin-market-panel admin-help-management" data-admin-help-management><div class="admin-market-panel-heading"><div><span>Help Center Content</span><h2>FAQ Management</h2></div><p>Topics shown in the Customer and Driver Help Centre.</p></div><div class="admin-market-form-actions"><button type="button" class="button button-light" data-view-faqs aria-expanded="${faqListOpen}">${faqListOpen ? 'Hide FAQs' : 'View FAQs'}</button>${canEdit ? `<button type="button" class="button button-primary" data-add-faq ${canManage ? '' : 'disabled'}>Add New FAQ</button>` : ''}</div><p class="admin-help-status" data-faq-status role="status">${escapeHTML(notice.kind === 'faq' ? notice.message : '')}</p>${state}<div data-faq-list ${faqListOpen ? '' : 'hidden'}><ul class="admin-help-items">${faqRows}</ul>${current.status === 'ready' && !faqRows ? '<p>No FAQs have been added yet.</p>' : ''}</div>${canEdit ? `<dialog class="admin-help-details-dialog admin-faq-dialog" data-faq-dialog aria-labelledby="admin-faq-title"><header><h2 id="admin-faq-title">Add New FAQ</h2><button type="button" class="admin-help-details-close" data-close-faq aria-label="Close FAQ form">×</button></header><form data-faq-form class="admin-help-details-form"><input type="hidden" name="itemId" /><label>Topic / Question<input name="title" maxlength="120" required /></label><label>Answer<textarea name="content" rows="6" maxlength="5000" required></textarea></label><p data-faq-form-status role="status"></p><div class="admin-market-form-actions"><button type="button" class="button button-light" data-close-faq>Cancel</button><button type="submit" class="button button-primary">Save FAQ</button></div></form></dialog>` : ''}</section>`;
  const detailsPanel = `<section class="admin-market-panel admin-help-management" data-admin-details-management><div class="admin-market-panel-heading"><div><span>Help Center Content</span><h2>About Us &amp; Details</h2></div><p>These details appear below About Us in their saved order.</p></div><dl class="admin-help-details-view"><div><dt>About Us</dt><dd data-help-about>${escapeHTML(legacy.aboutUs || 'Not set')}</dd></div></dl>${state}<p class="admin-help-sort-hint">${canManage ? 'Drag a handle to reorder. You can also use the arrow buttons or Alt + ↑/↓ on a handle, then save the order.' : ''}</p><ul class="admin-help-items" data-help-details-list>${detailRows}</ul>${current.status === 'ready' && !detailRows ? '<p>No details have been added yet.</p>' : ''}<p class="admin-help-status" data-detail-status role="status">${escapeHTML(notice.kind === 'detail' ? notice.message : '')}</p>${canEdit ? `<div class="admin-market-form-actions"><button type="button" class="button button-primary" data-add-detail ${canManage ? '' : 'disabled'}>Add New Detail</button><button type="button" class="button button-light" data-edit-help-details>Edit About Us</button><button type="button" class="button button-light" data-save-detail-order disabled>Save Order</button></div><dialog class="admin-help-details-dialog" data-help-details-dialog aria-labelledby="admin-help-details-title"><header><h2 id="admin-help-details-title">Edit About Us</h2><button class="admin-help-details-close" type="button" data-close-help-details aria-label="Close edit form">×</button></header><form class="admin-help-details-form" data-admin-help-details><label>About Us<textarea name="aboutUs" rows="4" maxlength="1200">${escapeHTML(legacy.aboutUs)}</textarea></label><p data-help-save-error role="status"></p><div class="admin-market-form-actions"><button class="button button-light" type="button" data-close-help-details>Cancel</button><button class="button button-primary" type="submit">Save About Us</button></div></form></dialog><dialog class="admin-help-details-dialog admin-detail-dialog" data-detail-dialog aria-labelledby="admin-detail-title"><header><h2 id="admin-detail-title">Add New Detail</h2><button type="button" class="admin-help-details-close" data-close-detail aria-label="Close detail form">×</button></header><form data-detail-form class="admin-help-details-form"><input type="hidden" name="itemId" /><label>Detail Title<input name="title" maxlength="120" required /></label><label>Detail Content<textarea name="content" rows="4" maxlength="2000" required></textarea></label><p data-detail-form-status role="status"></p><div class="admin-market-form-actions"><button type="button" class="button button-light" data-close-detail>Cancel</button><button type="submit" class="button button-primary">Save Detail</button></div></form></dialog>` : ''}</section>`;
  return faqPanel + detailsPanel;
}

export function setupAdminHelpManagement() {
  const faqRoot = document.querySelector('[data-admin-help-management]');
  const detailRoot = document.querySelector('[data-admin-details-management]');
  if (!faqRoot || !detailRoot) return;
  const profile = JSON.parse(sessionStorage.getItem('furgo-demo-user-profile') || '{}');
  const canEdit = ['director', 'admin'].includes(profile.role);
  const faqList = faqRoot.querySelector('[data-faq-list]');
  const viewButton = faqRoot.querySelector('[data-view-faqs]');
  viewButton.addEventListener('click', () => {
    faqList.hidden = !faqList.hidden;
    faqListOpen = !faqList.hidden;
    viewButton.setAttribute('aria-expanded', String(!faqList.hidden));
    viewButton.textContent = faqList.hidden ? 'View FAQs' : 'Hide FAQs';
  });
  document.querySelectorAll('[data-reload-help]').forEach((button) => button.addEventListener('click', () => { void refreshHelpContent(); }));
  if (!canEdit) return;

  const showNotice = (message) => {
    notice = { kind: 'faq', message };
    const status = faqRoot.querySelector('[data-faq-status]');
    if (status) status.textContent = message;
  };
  const publish = (kind, message) => {
    notice = { kind, message };
    window.dispatchEvent(new Event('furgo-help-content-updated'));
  };
  const faqDialog = faqRoot.querySelector('[data-faq-dialog]');
  const faqForm = faqRoot.querySelector('[data-faq-form]');
  const detailDialog = detailRoot.querySelector('[data-detail-dialog]');
  const detailForm = detailRoot.querySelector('[data-detail-form]');
  const detailList = detailRoot.querySelector('[data-help-details-list]');
  const detailStatus = detailRoot.querySelector('[data-detail-status]');
  const saveOrderButton = detailRoot.querySelector('[data-save-detail-order]');
  let orderRevision = getHelpContentSnapshot().detailRevision;
  let savedOrder = getHelpContentSnapshot().details.map((item) => item.id);
  const ids = () => [...detailList.querySelectorAll('[data-help-item-id]')].map((row) => row.dataset.helpItemId);
  const updateDirty = () => {
    [...detailList.children].forEach((row, index) => {
      const position = row.querySelector('[data-help-position]');
      if (position) {
        position.textContent = String(index + 1);
        position.setAttribute('aria-label', `Display order ${index + 1}`);
      }
    });
    const dirty = ids().join(',') !== savedOrder.join(',');
    saveOrderButton.disabled = !dirty;
    detailRoot.dataset.helpOrderDirty = String(dirty);
    detailStatus.textContent = dirty ? 'Order not saved yet.' : '';
  };
  const openForm = (kind, item = null) => {
    if (detailRoot.dataset.helpOrderDirty === 'true') {
      detailStatus.textContent = 'Save the order before editing details.';
      return;
    }
    const dialog = kind === 'faq' ? faqDialog : detailDialog;
    const form = kind === 'faq' ? faqForm : detailForm;
    form.reset();
    form.elements.itemId.value = item?.id || '';
    form.elements.title.value = item ? (kind === 'faq' ? item.topic : item.title) : '';
    form.elements.content.value = item ? (kind === 'faq' ? item.answer : item.content) : '';
    form.dataset.revision = kind === 'faq' ? getHelpContentSnapshot().faqRevision : getHelpContentSnapshot().detailRevision;
    dialog.querySelector('h2').textContent = `${item ? 'Edit' : 'Add New'} ${kind === 'faq' ? 'FAQ' : 'Detail'}`;
    form.querySelector('[role="status"]').textContent = '';
    dialog.showModal();
    form.elements.title.focus();
  };
  faqRoot.querySelector('[data-add-faq]').addEventListener('click', () => openForm('faq'));
  detailRoot.querySelector('[data-add-detail]').addEventListener('click', () => openForm('detail'));
  for (const [dialog, marker] of [[faqDialog, 'faq'], [detailDialog, 'detail']]) {
    dialog.querySelectorAll(`[data-close-${marker}]`).forEach((button) => button.addEventListener('click', () => dialog.close()));
    dialog.addEventListener('close', () => {
      const form = marker === 'faq' ? faqForm : detailForm;
      const revision = marker === 'faq' ? getHelpContentSnapshot().faqRevision : getHelpContentSnapshot().detailRevision;
      if (form.dataset.revision && form.dataset.revision !== revision) {
        window.dispatchEvent(new Event('furgo-help-content-updated'));
      }
    });
  }
  const bindForm = (kind, form, dialog) => form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const title = form.elements.title.value.trim();
    const content = form.elements.content.value.trim();
    const feedback = form.querySelector('[role="status"]');
    if (!title || !content) { feedback.textContent = 'Title and content are required.'; return; }
    const button = form.querySelector('[type="submit"]');
    button.disabled = true;
    feedback.textContent = 'Saving…';
    try {
      await saveHelpItem(kind, form.elements.itemId.value || null, form.dataset.revision, title, content);
      notice = { kind, message: `${kind === 'faq' ? 'FAQ' : 'Detail'} saved.` };
      if (kind === 'faq') faqListOpen = true;
      dialog.close();
    } catch (error) { feedback.textContent = error.message; }
    finally { button.disabled = false; }
  });
  bindForm('faq', faqForm, faqDialog);
  bindForm('detail', detailForm, detailDialog);
  for (const root of [faqRoot, detailRoot]) root.addEventListener('click', async (event) => {
    const edit = event.target.closest('[data-edit-help-item]');
    const remove = event.target.closest('[data-delete-help-item]');
    const control = edit || remove;
    if (!control) return;
    const kind = control.dataset.editHelpItem || control.dataset.deleteHelpItem;
    const current = getHelpContentSnapshot();
    const item = (kind === 'faq' ? current.faqs : current.details).find((entry) => entry.id === control.dataset.itemId);
    if (!item) { showNotice('This item changed. Reload before editing.'); return; }
    if (edit) { openForm(kind, item); return; }
    if (detailRoot.dataset.helpOrderDirty === 'true') { detailStatus.textContent = 'Save the order before deleting details.'; return; }
    const title = kind === 'faq' ? item.topic : item.title;
    if (!window.confirm(`Delete “${title}”? This cannot be undone.`)) return;
    control.disabled = true;
    try {
      await deleteHelpItem(kind, item.id, kind === 'faq' ? current.faqRevision : current.detailRevision);
      publish(kind, `${kind === 'faq' ? 'FAQ' : 'Detail'} deleted.`);
    } catch (error) {
      (kind === 'faq' ? faqRoot.querySelector('[data-faq-status]') : detailStatus).textContent = error.message;
      control.disabled = false;
    }
  });

  const move = (row, direction) => {
    const sibling = direction === 'up' ? row.previousElementSibling : row.nextElementSibling;
    if (!sibling) return;
    if (direction === 'up') detailList.insertBefore(row, sibling);
    else detailList.insertBefore(sibling, row);
    updateDirty();
    row.querySelector('[data-help-drag-handle]')?.focus();
  };
  detailList.addEventListener('click', (event) => {
    const button = event.target.closest('[data-move-detail]');
    if (button) move(button.closest('[data-help-item-id]'), button.dataset.moveDetail);
  });
  detailList.addEventListener('keydown', (event) => {
    if (!event.altKey || !event.target.matches('[data-help-drag-handle]')) return;
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    move(event.target.closest('[data-help-item-id]'), event.key === 'ArrowUp' ? 'up' : 'down');
  });
  detailList.addEventListener('pointerdown', (event) => {
    const handle = event.target.closest('[data-help-drag-handle]');
    if (!handle || (event.pointerType === 'mouse' && event.button !== 0)) return;
    const row = handle.closest('[data-help-item-id]');
    const pointerId = event.pointerId;
    const original = ids();
    row.classList.add('is-dragging');
    handle.setPointerCapture?.(pointerId);
    const onMove = (moveEvent) => {
      if (moveEvent.pointerId !== pointerId) return;
      moveEvent.preventDefault();
      const target = document.elementFromPoint(moveEvent.clientX, moveEvent.clientY)?.closest('[data-help-item-id]');
      if (!target || target === row || target.parentElement !== detailList) return;
      const after = moveEvent.clientY > target.getBoundingClientRect().top + target.getBoundingClientRect().height / 2;
      detailList.insertBefore(row, after ? target.nextElementSibling : target);
    };
    const finish = (endEvent) => {
      if (endEvent.pointerId !== pointerId) return;
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', finish);
      document.removeEventListener('pointercancel', cancel);
      row.classList.remove('is-dragging');
      updateDirty();
    };
    const cancel = (endEvent) => {
      if (endEvent.pointerId !== pointerId) return;
      const rows = new Map([...detailList.children].map((element) => [element.dataset.helpItemId, element]));
      original.forEach((id) => detailList.append(rows.get(id)));
      finish(endEvent);
    };
    document.addEventListener('pointermove', onMove, { passive: false });
    document.addEventListener('pointerup', finish);
    document.addEventListener('pointercancel', cancel);
  });
  saveOrderButton.addEventListener('click', async () => {
    saveOrderButton.disabled = true;
    detailStatus.textContent = 'Saving order…';
    try {
      await reorderHelpDetails(ids(), orderRevision);
      savedOrder = ids();
      orderRevision = getHelpContentSnapshot().detailRevision;
      detailRoot.dataset.helpOrderDirty = 'false';
      detailStatus.textContent = 'Detail order saved.';
      publish('detail', 'Detail order saved.');
    } catch (error) {
      detailStatus.textContent = error.message;
      saveOrderButton.disabled = false;
    }
  });

  const aboutDialog = detailRoot.querySelector('[data-help-details-dialog]');
  const aboutForm = detailRoot.querySelector('[data-admin-help-details]');
  const saveAbout = createSharedAppDataSaver(detailsKey);
  detailRoot.querySelector('[data-edit-help-details]').addEventListener('click', () => {
    if (detailRoot.dataset.helpOrderDirty === 'true') {
      detailStatus.textContent = 'Save the order before editing About Us.';
      return;
    }
    aboutDialog.showModal();
    aboutForm.elements.aboutUs.focus();
  });
  aboutDialog.querySelectorAll('[data-close-help-details]').forEach((button) => button.addEventListener('click', () => aboutDialog.close()));
  aboutDialog.addEventListener('close', () => window.dispatchEvent(new StorageEvent('storage', { key: detailsKey })));
  aboutForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const feedback = aboutForm.querySelector('[data-help-save-error]');
    const button = aboutForm.querySelector('[type="submit"]');
    button.disabled = true;
    feedback.textContent = 'Saving…';
    try {
      const value = { ...JSON.parse(readSharedAppData(detailsKey) || '{}'), aboutUs: aboutForm.elements.aboutUs.value.trim() };
      await saveAbout(value);
      detailRoot.querySelector('[data-help-about]').textContent = value.aboutUs || 'Not set';
      notice = { kind: 'detail', message: 'About Us saved.' };
      aboutDialog.close();
    } catch (error) { feedback.textContent = error.message; }
    finally { button.disabled = false; }
  });
}
