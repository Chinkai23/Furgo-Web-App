import { normalizedMalaysiaWhatsApp } from './marketplace-whatsapp.js';
import { supabase } from './supabase.js';

export function setupAdminMarketplaceWhatsApp() {
  const root = document.querySelector('[data-admin-market-whatsapp]');
  if (!root) return;
  const form = root.querySelector('form');
  const display = root.querySelector('[data-market-whatsapp-current]');
  const feedback = root.querySelector('[data-market-whatsapp-status]');
  let version = null;
  async function load() {
    feedback.textContent = 'Loading WhatsApp enquiry number…';
    const { data, error } = await supabase.rpc('get_admin_marketplace_whatsapp_settings');
    if (!document.contains(root)) return;
    if (error || !data) {
      feedback.textContent = error?.message || 'The number could not be loaded.';
      form?.querySelector('[type="submit"]')?.setAttribute('disabled', '');
      return;
    }
    version = data.version;
    display.textContent = data.number || 'Not configured';
    if (form) {
      form.elements.number.value = data.number || '+60';
      form.querySelector('[type="submit"]').disabled = false;
    }
    feedback.textContent = '';
  }
  root.querySelector('[data-market-whatsapp-reload]')?.addEventListener('click', () => { void load(); });
  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const number = normalizedMalaysiaWhatsApp(form.elements.number.value);
    if (!number) { feedback.textContent = 'Enter a valid Malaysian mobile number starting with +60.'; return; }
    const button = form.querySelector('[type="submit"]');
    button.disabled = true;
    feedback.textContent = 'Saving WhatsApp enquiry number…';
    const { data, error } = await supabase.rpc('save_marketplace_whatsapp_number', {
      p_expected_version: version, p_number: number,
    });
    if (error) {
      feedback.textContent = error.message || 'The number could not be saved.';
      button.disabled = false;
      return;
    }
    version = data.version;
    form.elements.number.value = data.number;
    display.textContent = data.number;
    feedback.textContent = 'WhatsApp enquiry number saved.';
    button.disabled = false;
  });
  void load();
}
