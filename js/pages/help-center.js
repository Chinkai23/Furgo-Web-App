import { bottomNavigation, escapeHTML, loadHelpCenterDetails } from '../shared.js';
import { getHelpContentSnapshot } from '../help-content.js';

export function helpCenterPage(returnTo = 'profile') {
  const icon = (file) => `Image/Icon/${encodeURIComponent(file)}`;
  const profile = JSON.parse(sessionStorage.getItem('furgo-demo-user-profile') || '{}');
  const isDriver = profile.role === 'driver';
  const details = loadHelpCenterDetails();
  const content = getHelpContentSnapshot();
  const faqState = content.status === 'loading' ? '<p role="status">Loading FAQs…</p>'
    : content.status === 'error' ? '<p role="alert">FAQs could not be loaded. Reload to try again.</p>' : '';
  const faqs = content.faqs.map((faq) => `<details><summary>${escapeHTML(faq.topic)}</summary><p>${escapeHTML(faq.answer)}</p></details>`).join('');
  const emptyFaqs = content.status === 'ready' && !faqs ? '<p>No FAQs are available yet.</p>' : '';
  const detailState = content.status === 'loading' ? '<p role="status">Loading contact details…</p>'
    : content.status === 'error' ? '<p role="alert">Contact details could not be loaded. Reload to try again.</p>' : '';
  const detailRows = content.details.map((detail) => `<div><dt>${escapeHTML(detail.title)}</dt><dd>${escapeHTML(detail.content)}</dd></div>`).join('');
  const aboutCopy = details.aboutUs ? escapeHTML(details.aboutUs) : 'About Us information is not available yet.';
  const backTarget = isDriver ? '#driver' : returnTo === 'home' ? '#home' : returnTo === 'orders' ? '#orders' : '#profile';
  const backLabel = isDriver ? 'Back to Driver Portal' : returnTo === 'home' ? 'Back to Home' : returnTo === 'orders' ? 'Back to My Orders' : 'Back to My Profile';
  return `<main class="profile-page support-destination${isDriver ? ' driver-profile-page' : ''}"><header class="profile-heading"><a class="profile-back" href="${backTarget}" aria-label="${backLabel}">‹</a><h1>Help Center</h1></header><section class="profile-card help-card"><h2>How Can We Help?</h2><p>Choose a topic below to find help with Furgo.</p>${faqState}${faqs}${emptyFaqs}<a class="profile-edit-link help-feedback-link" href="#feedback?from=help-center&return=${encodeURIComponent(isDriver ? 'driver' : returnTo)}">Share feedback</a></section><section class="profile-card customer-enquiries-card"><h2>My Enquiries</h2><p>Check Furgo’s replies to your feedback and support requests.</p><div class="customer-enquiry-filters" role="group" aria-label="Filter my enquiries"><button type="button" data-customer-enquiry-filter="pending" aria-pressed="true">Awaiting Reply</button><button type="button" data-customer-enquiry-filter="replied" aria-pressed="false">Replied<span class="customer-replied-dot" data-customer-replied-dot hidden></span></button></div><p data-customer-enquiry-feedback role="status" aria-live="polite"></p><div data-customer-enquiries role="status" aria-live="polite">Loading your enquiries…</div></section><section class="profile-card help-contact-card" aria-label="About Furgo and customer service"><h2>About Us</h2><p class="help-about-copy">${aboutCopy}</p>${detailState}<dl>${detailRows}</dl></section>${isDriver ? '' : bottomNavigation('help', icon, returnTo)}</main>`;
}
