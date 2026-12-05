import { supabase } from './supabase.js';

let generation = 0;
let requestSequence = 0;
let snapshot = { status: 'loading', faqs: [], details: [], faqRevision: null, detailRevision: null, error: '' };

export function getHelpContentSnapshot() { return snapshot; }

export function resetHelpContent() {
  generation += 1;
  requestSequence += 1;
  snapshot = { status: 'loading', faqs: [], details: [], faqRevision: null, detailRevision: null, error: '' };
}

export async function refreshHelpContent({ notify = true } = {}) {
  const session = generation;
  const request = ++requestSequence;
  let data;
  let error;
  try { ({ data, error } = await supabase.rpc('get_help_content')); }
  catch (failure) { error = failure; }
  if (session !== generation || request !== requestSequence) return snapshot;
  if (error || !data || !Array.isArray(data.faqs) || !Array.isArray(data.details)
      || !data.faq_revision || !data.detail_revision) {
    snapshot = { ...snapshot, status: 'error', error: error?.message || 'Help Centre content could not be loaded.' };
  } else {
    snapshot = {
      status: 'ready',
      faqs: data.faqs,
      details: data.details,
      faqRevision: data.faq_revision,
      detailRevision: data.detail_revision,
      error: '',
    };
  }
  if (notify) window.dispatchEvent(new Event('furgo-help-content-updated'));
  return snapshot;
}

async function mutate(name, args) {
  const { error } = await supabase.rpc(name, args);
  if (error) {
    if (error.code === 'PT409') throw new Error('Help Centre content changed. Reload it before saving.');
    if (error.code === '42501') throw new Error('Director access is required to manage Help Centre content.');
    throw new Error(error.message || 'The change could not be saved.');
  }
  const updated = await refreshHelpContent({ notify: false });
  if (updated.status !== 'ready') throw new Error('Saved, but the latest content could not be loaded. Reload to verify it.');
  return updated;
}

export function saveHelpItem(kind, id, expectedRevision, title, content) {
  return mutate('save_help_item', {
    p_kind: kind,
    p_id: id || null,
    p_expected_revision: expectedRevision,
    p_title: title,
    p_content: content,
  });
}

export function deleteHelpItem(kind, id, expectedRevision) {
  return mutate('delete_help_item', {
    p_kind: kind,
    p_id: id,
    p_expected_revision: expectedRevision,
  });
}

export function reorderHelpDetails(ids, expectedRevision) {
  return mutate('reorder_help_details', {
    p_order: ids,
    p_expected_revision: expectedRevision,
  });
}
