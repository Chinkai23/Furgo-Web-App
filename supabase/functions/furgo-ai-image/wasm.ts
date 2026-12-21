import * as magick from '../_shared/vendor/magick-wasm-0.0.47/index.js';
import { ImageProcessingError } from '../_shared/furgo-ai-image-processing.ts';

// Kept beside the function so the CLI static_files virtual filesystem resolves it.
const asset = new URL('./magick.wasm', import.meta.url);
const expectedSha256 = 'c4a8388424d5cd4989918ac953bb977d6c7ddccc1a76ad2a95fe3eeda86c0157';
let initialized: Promise<typeof magick> | undefined;
export function loadImageProcessor(): Promise<typeof magick> {
  // Cache both success and failure: never retry a broken asset within this worker.
  initialized ??= (async () => {
    try {
      const bytes = await Deno.readFile(asset);
      const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(bytes.buffer as ArrayBuffer, bytes.byteOffset, bytes.byteLength)));
      const actual = Array.from(hash, value => value.toString(16).padStart(2, '0')).join('');
      if (actual !== expectedSha256) throw new Error('asset_integrity');
      await magick.initializeImageMagick(bytes);
      return magick;
    } catch {
      throw new ImageProcessingError('processing_failed');
    }
  })();
  return initialized;
}
