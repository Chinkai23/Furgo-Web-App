import { supabase } from './supabase.js';
import { createServiceAvailability, legacyServiceForRoute, legacyServices, unavailableTitle, unavailableMessage } from './service-availability-state.js';
export { legacyServiceForRoute, legacySearchTermService } from './service-availability-state.js';
export const serviceAvailability = createServiceAvailability(supabase);
export const legacyDestinationAvailable = value => {
  const service = legacyServiceForRoute(value, window.location.href);
  return !service || serviceAvailability.enabled(service);
};
export function showServiceUnavailable() {
  document.querySelector('[data-service-unavailable]')?.remove();
  const notice = document.createElement('section');
  notice.dataset.serviceUnavailable = '';
  notice.className = 'service-unavailable-notice';
  notice.setAttribute('role', 'alert');
  const title = document.createElement('h2'); title.textContent = unavailableTitle;
  const message = document.createElement('p'); message.textContent = unavailableMessage;
  notice.append(title, message);
  document.querySelector('#app')?.prepend(notice);
}
// Apply to async promotions, notification feeds and saved AI history as well as static pages.
// Match destinations/actions only; merchant names and general pet-care text stay intact.
export function filterLegacyEntryPoints(root = document.querySelector('#app')) {
  if (!root || root.querySelector('.admin-portal-page, .driver-portal-page, .supplier-portal-page')) return;
  root.querySelectorAll('a[href], [data-ai-action]').forEach(node => {
    const service = node.dataset.aiAction || legacyServiceForRoute(node.getAttribute('href'), window.location.href);
    if (Object.hasOwn(legacyServices, service) && !serviceAvailability.enabled(service)) node.remove();
  });
  root.querySelectorAll('[name="includeGrooming"], [name="includeDaycare"]').forEach(input => {
    const service = input.name === 'includeGrooming' ? 'grooming' : 'daycare';
    if (!serviceAvailability.enabled(service)) {
      const wasChecked = input.checked;
      if (!input.disabled) input.dataset.availabilityDisabled = 'true';
      input.checked = false; input.disabled = true; input.closest('label').hidden = true;
      if (wasChecked) input.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (input.dataset.availabilityDisabled) {
      input.disabled = false; input.closest('label').hidden = false; delete input.dataset.availabilityDisabled;
    }
  });
}
let installed = false;
export function installServiceAvailability(onChange) {
  if (installed) return;
  installed = true;
  new MutationObserver(() => filterLegacyEntryPoints()).observe(document.querySelector('#app'), { childList: true, subtree: true });
  const refresh = async () => {
    const before = JSON.stringify(serviceAvailability.snapshot());
    await serviceAvailability.refresh();
    const currentService = legacyServiceForRoute(window.location.hash);
    if (before !== JSON.stringify(serviceAvailability.snapshot()) || (currentService && !serviceAvailability.enabled(currentService))) onChange();
    else filterLegacyEntryPoints();
  };
  window.setInterval(() => { if (!document.hidden) void refresh(); }, 20000);
  window.addEventListener('pageshow', () => void refresh());
  window.addEventListener('online', () => void refresh());
  window.addEventListener('focus', () => void refresh());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void refresh(); });
  // Realtime is an invalidation hint; reread the authoritative RPC, never trust its payload.
  supabase.channel('legacy-service-availability').on('postgres_changes',
    { event: '*', schema: 'public', table: 'service_settings', filter: 'service_key=eq.legacy-availability' }, () => void refresh()).subscribe();
}
export function serviceAvailabilityAdminMarkup() {
  return `<section class="admin-market-panel service-availability-panel" aria-labelledby="service-availability-title"><div class="admin-market-panel-heading"><div><span>Global legacy services</span><h2 id="service-availability-title">Service Availability</h2></div><p>Control customer access to the existing Furgo booking services across all outlets. Only Directors can change these settings. Existing orders remain accessible.</p></div><form data-service-availability-form><fieldset disabled><legend>Legacy booking services</legend>${Object.entries(legacyServices).map(([key, label]) => `<label class="service-availability-toggle"><span>${label}</span><input type="checkbox" role="switch" name="${key}" aria-label="${label}" /><span data-availability-state="${key}">OFF</span></label>`).join('')}<button class="button button-primary" type="submit">Save Service Availability</button></fieldset><p data-availability-feedback role="status" aria-live="polite">Confirming current settings…</p></form></section>`;
}
export async function setupServiceAvailabilityAdmin() {
  const form = document.querySelector('[data-service-availability-form]');
  if (!form) return;
  const feedback = form.querySelector('[data-availability-feedback]');
  const fieldset = form.querySelector('fieldset');
  let revision;
  const updateLabels = () => Object.keys(legacyServices).forEach(key => {
    form.querySelector(`[data-availability-state="${key}"]`).textContent = form.elements[key].checked ? 'ON' : 'OFF';
  });
  const load = async () => {
    const confirmed = await serviceAvailability.refresh();
    if (!form.isConnected) return;
    const state = serviceAvailability.snapshot(); revision = state.revision;
    Object.keys(legacyServices).forEach(key => { form.elements[key].checked = state[key]; });
    updateLabels(); fieldset.disabled = !confirmed;
    feedback.textContent = confirmed ? 'Settings confirmed. All services default to OFF.' : 'Settings could not be confirmed. Reload to retry.';
  };
  form.addEventListener('change', updateLabels);
  form.addEventListener('submit', async event => {
    event.preventDefault(); fieldset.disabled = true;
    const changes = Object.fromEntries(Object.keys(legacyServices).map(key => [key, form.elements[key].checked]));
    feedback.textContent = 'Saving…';
    try {
      const { error } = await supabase.rpc('set_legacy_service_availability', { p_settings: changes, p_expected_revision: revision });
      if (error) throw error;
      await load();
      feedback.textContent = 'Service availability saved.';
    } catch (error) {
      await load();
      feedback.textContent = error.message || 'Save could not be confirmed. Review current settings before retrying.';
    }
  });
  await load();
}
