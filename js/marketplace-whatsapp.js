import { supabase } from './supabase.js';

export function normalizedMalaysiaWhatsApp(value) {
  const compact = String(value || '').trim().replace(/[\s()\-]/g, '');
  const number = compact.startsWith('0') ? '+6' + compact
    : compact.startsWith('60') ? '+' + compact : compact;
  return /^\+601(?:1[0-9]{8}|[02-9][0-9]{7})$/.test(number) ? number : '';
}

export function productShareUrl(productId, locationValue = window.location) {
  const url = new URL(locationValue.href);
  if (!['https:', 'http:'].includes(url.protocol)) return '';
  url.hash = `product?id=${encodeURIComponent(productId)}`;
  return url.href;
}

export function whatsappEnquiryUrl(number, product, locationValue = window.location) {
  const normalized = normalizedMalaysiaWhatsApp(number);
  const link = productShareUrl(product?.id, locationValue);
  if (!normalized || !product?.name || !product?.id || !link) return '';
  const message = `Hi, I would like to enquire about this product.\n\nProduct: ${product.name}\nProduct Link: ${link}`;
  return `https://wa.me/${normalized.slice(1)}?text=${encodeURIComponent(message)}`;
}

export function setupMarketplaceWhatsAppEnquiry({
  locationValue = window.location, openWindow = (...args) => window.open(...args),
} = {}) {
  const button = document.querySelector('[data-market-whatsapp-enquiry]');
  if (!button) return;
  button.addEventListener('click', async () => {
    const product = { id: button.dataset.marketWhatsappEnquiry, name: button.dataset.marketWhatsappProductName };
    const feedback = document.querySelector('[data-market-whatsapp-feedback]');
    if (!product) { feedback.textContent = 'This product is no longer available.'; return; }
    if (!productShareUrl(product.id, locationValue)) { feedback.textContent = 'A public product link is unavailable here.'; return; }
    // Reserve a tab synchronously so mobile/desktop popup blockers permit the async number lookup.
    const tab = openWindow('about:blank', '_blank');
    if (tab) tab.opener = null;
    button.disabled = true;
    feedback.textContent = 'Opening WhatsApp…';
    const { data, error } = await supabase.rpc('get_marketplace_whatsapp_number');
    button.disabled = false;
    const destination = !error && whatsappEnquiryUrl(data, product, locationValue);
    if (!destination) {
      tab?.close();
      feedback.textContent = error ? 'WhatsApp enquiries are unavailable right now.'
        : 'WhatsApp enquiries are not configured. Please try again later.';
      return;
    }
    feedback.textContent = '';
    if (tab) tab.location.replace(destination);
    else window.location.assign(destination);
  });
}
