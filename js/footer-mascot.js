import { captureCloudSession } from './app-data-sync.js';
import { createFooterMascotMotion } from './footer-mascot-motion.js';
import { petAvatarUrl, petProfilesStorageKeyForCurrentUser, selectedHomeAssistantPet } from './pages/home.js';
import { resolvePublicImage } from './public-images.js';

// Crop the existing artwork only; never persist a second avatar or image URL.
const crops = [
  [/Persian|Ragdoll|British.*Shorthair|Maine.*Coon/i, [104, -17]],
  [/Bulldog|Corgi|Husky|Sphynx|Siamese|Bengal/i, [116, -21]],
  [/Poodle|Maltese|Pomeranian|Shih.*Tzu/i, [108, -18]],
];
const installedRoots = new WeakSet();
export function installFooterMascot() {
  const root = document.getElementById('app');
  if (!root || installedRoots.has(root)) return;
  installedRoots.add(root);
  const motion = createFooterMascotMotion(root);
  let queued = false;
  const refresh = () => {
    queued = false;
    const button = root.querySelector('.customer-pet-chat');
    if (!button) { motion.clear(); return; }
    const frame = button.querySelector('[data-footer-mascot-frame]');
    if (!frame) return;
    const fallback = button.querySelector('.customer-pet-chat-face');
    const pet = selectedHomeAssistantPet();
    const source = petAvatarUrl(pet);
    const home = root.querySelector('.home-pet-art:not(.home-pet-swipe-preview)');
    const sameHome = home && resolvePublicImage(home.getAttribute('src')) === source;
    const url = sameHome ? home.currentSrc || home.getAttribute('src') : source;
    let urlKey;
    try { urlKey = new URL(url, document.baseURI).href; }
    catch {
      motion.clear(); frame.replaceChildren();
      delete frame.dataset.source; delete frame.dataset.identity;
      fallback.hidden = false;
      return;
    }
    const identity = `${petProfilesStorageKeyForCurrentUser()}:${pet?.id || 'default'}:${source}`;
    if (frame.dataset.source === urlKey && frame.dataset.identity === identity) return;
    motion.clear();
    frame.dataset.source = urlKey;
    frame.dataset.identity = identity;
    frame.replaceChildren();
    fallback.hidden = false;
    const current = captureCloudSession();
    const image = new Image();
    image.className = 'customer-footer-mascot';
    image.setAttribute('data-footer-mascot', '');
    image.alt = '';
    image.decoding = 'async';
    let cropKey = source;
    try { cropKey = decodeURIComponent(source); } catch { /* Private URLs need not be URI-encoded. */ }
    const [size, top] = crops.find(([match]) => match.test(cropKey))?.[1] || [108, -19];
    image.style.setProperty('--footer-head-size', `${size}px`);
    image.style.setProperty('--footer-head-top', `${top}px`);
    image.hidden = true;
    image.onload = () => {
      if (!current() || !frame.isConnected || frame.firstChild !== image || frame.dataset.source !== urlKey) return;
      image.hidden = false; fallback.hidden = true;
      motion.show(image, identity);
    };
    image.onerror = () => {
      if (!current() || !frame.isConnected || frame.firstChild !== image) return;
      image.remove(); fallback.hidden = false;
    };
    frame.append(image);
    // Reuse Home's selected URL verbatim, including private/signed URLs.
    image.src = url;
  };
  const schedule = () => { if (!queued) { queued = true; queueMicrotask(refresh); } };
  new MutationObserver(records => {
    if (records.some(r => r.type === 'attributes' ? r.target.matches?.('.home-pet-art') : [...r.addedNodes, ...r.removedNodes].some(n => n.nodeType === 1 && !n.matches?.('[data-footer-mascot]')))) schedule();
  }).observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
  root.addEventListener('load', e => { if (e.target.matches?.('.home-pet-art')) schedule(); }, true);
  for (const name of ['storage', 'furgo-cloud-reconciled', 'furgo-sync-status', 'furgo-pet-avatar-saved']) window.addEventListener(name, schedule);
  refresh();
}
