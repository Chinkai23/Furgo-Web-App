import { escapeHTML } from '../shared.js';
import { legalLinks } from '../legal-pages.js';
import { betaConfig } from './config.js';

export function betaBadgeMarkup() {
  return betaConfig.enabled ? `<span class="furgo-beta-badge">${escapeHTML(betaConfig.badgeLabel)}</span>` : '';
}

export function betaFooterMarkup() {
  if (!betaConfig.enabled) return `<footer class="legal-footer">${legalLinks()}</footer>`;
  return `<footer class="furgo-beta-footer">
    ${betaBadgeMarkup('footer')}
    <p>Beta Version ${escapeHTML(betaConfig.version)}</p>
    ${legalLinks()}
  </footer>`;
}
