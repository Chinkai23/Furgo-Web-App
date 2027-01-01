import { publicImageDimensions, publicImageKey, resolvePublicImage, imageSourceSet, imageDisplaySizes } from './public-images.js';

// Rewrite before DOM insertion, preserving P1 loading priority and intrinsic ratios.
// Runtime enhancement handles subsequent programmatic changes, not initial priority.
export function imageLoadingMarkup(markup) {
  let count = 0;
  return markup.replace(/<img\b[^>]*>/gi, tag => {
    const src = tag.match(/\bsrc="([^"]+)"/i)?.[1];
    if (!publicImageKey(src)) return tag;
    const resolved = resolvePublicImage(src), asset = publicImageDimensions(resolved);
    if (!asset) return tag;
    tag = tag.replace(/\bsrc="[^"]*"/i, `src="${resolved}"`);
    count += 1;
    const critical = count <= 8 || /splash-logo|home-pet-art|pet-avatar|home-token-art/.test(tag);
    const attrs = ['data-furgo-public-image=""'];
    if (!/\bloading=/.test(tag)) attrs.push(`loading="${critical ? 'eager' : 'lazy'}"`);
    if (!/\bdecoding=/.test(tag)) attrs.push('decoding="async"');
    if (asset.width && asset.height && !/\b(?:width|height)=/.test(tag)) attrs.push(`width="${asset.width}" height="${asset.height}" data-furgo-intrinsic=""`);
    const sourceSet = imageSourceSet(resolved);
    if (sourceSet && !/\bsrcset=/.test(tag)) {
      attrs.push(`srcset="${sourceSet}" data-furgo-responsive=""`);
      if (!/\bsizes=/.test(tag)) attrs.push(`sizes="${imageDisplaySizes(tag)}"`);
    }
    return tag.replace(/\s*\/?>$/, ` ${attrs.join(' ')} />`);
  });
}
