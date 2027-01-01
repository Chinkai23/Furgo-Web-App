import { publicImages, publicImageAliases, responsiveImages } from './public-image-metadata.js';

const applicationBase = new URL('../', import.meta.url);
const groups = new Map();
for (const group of Object.values(responsiveImages)) for (const variant of group.variants) groups.set(variant.path, group);
const encoded = path => path.split('/').map(encodeURIComponent).join('/');

// Exact public repository paths only. Signed/query URLs, private storage, data/blob
// URLs, other origins and V1 paths never enter this resolver or public caching.
export function publicImageKey(value, baseURL = applicationBase.href) {
  if (typeof value !== 'string' || !value) return '';
  const source = value.startsWith('builtin:') ? value.slice(8) : value;
  try {
    const base = new URL(baseURL), url = new URL(source, base);
    if (url.origin !== base.origin || url.search || url.hash || !url.pathname.startsWith(base.pathname)) return '';
    const key = decodeURIComponent(url.pathname.slice(base.pathname.length));
    return Object.hasOwn(publicImages, key) || Object.hasOwn(publicImageAliases, key) ? key : '';
  } catch { return ''; }
}
export function resolvePublicImage(value, baseURL) {
  const key = publicImageKey(value, baseURL);
  return key ? encoded(publicImageAliases[key] || key) : value;
}
export function publicImageGroup(value, baseURL) {
  const key = publicImageKey(value, baseURL);
  return groups.get(publicImageAliases[key] || key);
}
export function imageSourceSet(value) {
  return publicImageGroup(value)?.variants.map(v => `${encoded(v.path)} ${v.width}w`).join(', ') || '';
}
export function publicImageDimensions(value) {
  const key = publicImageKey(value);
  return publicImages[publicImageAliases[key] || key];
}
export function imageDisplaySizes(tag = '') {
  if (/home-pet-art/.test(tag)) return '(max-width: 679px) 320px, 450px';
  if (/pet-avatar-library-image|pet-avatar-choice/.test(tag)) return '96px';
  if (/data-pet-avatar-current-preview/.test(tag)) return '160px';
  if (/data-pet-avatar-preview|class="pet-avatar"/.test(tag)) return '112px';
  if (/pet-assistant-message-avatar/.test(tag)) return '(max-width: 560px) 76px, 112px';
  // Conservative first scan; the runtime refines to the actual CSS box after mount.
  return '(max-width: 679px) 320px, 450px';
}

export function setPublicImage(image, value) {
  if (!image) return;
  const target = resolvePublicImage(value), group = publicImageGroup(target);
  if (group) {
    const sourceSet = imageSourceSet(target);
    const width = image.getBoundingClientRect?.().width;
    const sizes = width > 0 ? `${Math.ceil(width)}px` : imageDisplaySizes(image.className);
    if (image.getAttribute('srcset') !== sourceSet) image.setAttribute('srcset', sourceSet);
    if (image.getAttribute('sizes') !== sizes) image.setAttribute('sizes', sizes);
    image.setAttribute('data-furgo-responsive', '');
  } else if (image.hasAttribute('data-furgo-responsive')) {
    image.removeAttribute('srcset'); image.removeAttribute('sizes'); image.removeAttribute('data-furgo-responsive');
  }
  // A private photo must not inherit public-image intrinsic dimensions on a switch.
  if (!publicImageKey(target) && image.hasAttribute('data-furgo-intrinsic')) {
    image.removeAttribute('width'); image.removeAttribute('height'); image.removeAttribute('data-furgo-intrinsic');
    image.removeAttribute('data-furgo-public-image');
  }
  if (image.getAttribute('src') !== target) image.setAttribute('src', target || '');
}

let installed = false;
export function installPublicImageRuntime() {
  if (installed) return;
  installed = true;
  const root = document.getElementById('app');
  if (!root) return;
  const seen = new WeakSet();
  const sizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(entries => {
    for (const { target } of entries) if (target.isConnected && target.hasAttribute('data-furgo-responsive')) setPublicImage(target, target.getAttribute('src'));
  }) : null;
  const enhance = image => {
    if (!image.matches?.('img') || image.hasAttribute('data-footer-mascot')) return;
    if (!publicImageKey(image.getAttribute('src')) && !image.hasAttribute('data-furgo-responsive')) return;
    setPublicImage(image, image.getAttribute('src'));
    if (!seen.has(image)) { seen.add(image); sizeObserver?.observe(image); }
  };
  const walk = node => { if (node.nodeType !== 1) return; enhance(node); node.querySelectorAll?.('img').forEach(enhance); };
  const release = node => {
    if (node.nodeType !== 1) return;
    const images = [...(node.matches?.('img') ? [node] : []), ...node.querySelectorAll('img')];
    for (const image of images) if (!root.contains(image)) { sizeObserver?.unobserve(image); seen.delete(image); }
  };
  new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'attributes') enhance(record.target);
      else { record.removedNodes.forEach(release); record.addedNodes.forEach(walk); }
    }
  }).observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
  walk(root);
  let frame;
  const refreshBackgrounds = () => {
    const pixels = window.innerWidth * (window.devicePixelRatio || 1);
    for (const [name, source] of [['mobile', 'Image/Other Image/Furgo_Mobile_1080x1920.png'], ['desktop', 'Image/Other Image/Furgo_Desktop_1920x1080.png']]) {
      const variants = publicImageGroup(source)?.variants;
      if (!variants) continue;
      const best = variants.find(v => v.width >= pixels) || variants.at(-1);
      const url = new URL(encoded(best.path), applicationBase).href;
      document.documentElement.style.setProperty(`--furgo-home-${name}-image`, `url("${url}")`);
    }
  };
  const resize = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(refreshBackgrounds); };
  window.addEventListener('resize', resize, { passive: true });
  const watchDensity = () => {
    const media = window.matchMedia?.(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    media?.addEventListener?.('change', () => { refreshBackgrounds(); watchDensity(); }, { once: true });
  };
  watchDensity(); refreshBackgrounds();
}
