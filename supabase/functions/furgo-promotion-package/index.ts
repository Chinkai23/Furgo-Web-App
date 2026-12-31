import { Inflate } from 'npm:fflate@0.8.2';
import { loadImageProcessor } from '../furgo-ai-image/wasm.ts';
import { ImageProcessingError, inspectImage, type MagickApi } from '../_shared/furgo-ai-image-processing.ts';

const ZIP_LIMIT = 10 * 1024 * 1024;
const PACKAGE_LIMIT = 5 * 1024 * 1024;
const MAX_FILES = 64;
const bucket = 'promotion-packages';
const allowedNodes = new Set([
  'heading',
  'text',
  'hero',
  'gallery',
  'layout',
  'productCard',
  'voucher',
  'countdown',
  'faq',
  'cta',
  'terms',
]);
const allowedRoutes = new Set([
  '#home',
  '#marketplace',
  '#grooming',
  '#hotel',
  '#daycare',
  '#local-finder',
  '#profile',
]);
const json = (status: number, body: unknown) =>
  Response.json(body, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers':
        'authorization,apikey,content-type,x-client-info,x-package-action,x-package-replace-slug',
    },
  });

function safePath(path: string) {
  return typeof path === 'string' && path.length <= 256 && /^[A-Za-z0-9._/-]+$/.test(path) &&
    !path.startsWith('/') && !path.includes('\\') &&
    !path.split('/').some((part) => !part || part === '.' || part === '..') && !/^[a-zA-Z]:/.test(path) &&
    !path.includes('\0');
}
function inspectCentralDirectory(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('Invalid ZIP central directory.');
  const entries = view.getUint16(eocd + 10, true),
    directorySize = view.getUint32(eocd + 12, true),
    directoryOffset = view.getUint32(eocd + 16, true);
  if (entries > MAX_FILES || entries === 0 || directoryOffset + directorySize > eocd) {
    throw new Error('ZIP file count or layout is invalid.');
  }
  const result = new Map<
    string,
    { size: number; compressed: number; method: number; offset: number; crc: number }
  >();
  let cursor = directoryOffset, total = 0;
  for (let i = 0; i < entries; i++) {
    if (view.getUint32(cursor, true) !== 0x02014b50) throw new Error('Invalid ZIP directory record.');
    const flags = view.getUint16(cursor + 8, true), method = view.getUint16(cursor + 10, true);
    const compressed = view.getUint32(cursor + 20, true), size = view.getUint32(cursor + 24, true);
    const nameLength = view.getUint16(cursor + 28, true),
      extraLength = view.getUint16(cursor + 30, true),
      commentLength = view.getUint16(cursor + 32, true);
    const name = new TextDecoder('utf-8', { fatal: true }).decode(
      bytes.subarray(cursor + 46, cursor + 46 + nameLength),
    );
    const unixMode = view.getUint32(cursor + 38, true) >>> 16;
    if (
      !safePath(name) || name.length > 150 || name.endsWith('/') || result.has(name) ||
      (unixMode & 0xf000) === 0xa000 || (flags & 1) || ![0, 8].includes(method) || size > PACKAGE_LIMIT ||
      (compressed === 0 && size > 0) || (compressed > 0 && size / compressed > 100)
    ) throw new Error('ZIP contains an unsafe, encrypted, duplicated, or oversized entry.');
    total += size;
    if (total > PACKAGE_LIMIT) throw new Error('Extracted package exceeds 5 MB.');
    result.set(name, {
      size,
      compressed,
      method,
      offset: view.getUint32(cursor + 42, true),
      crc: view.getUint32(cursor + 16, true),
    });
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  if (cursor !== directoryOffset + directorySize) throw new Error('ZIP directory contains trailing records.');
  if (
    view.getUint16(eocd + 4, true) || view.getUint16(eocd + 6, true) ||
    view.getUint16(eocd + 8, true) !== entries ||
    eocd + 22 + view.getUint16(eocd + 20, true) !== bytes.length ||
    directoryOffset + directorySize !== eocd
  ) throw Error('Use a single standard ZIP.');
  return result;
}
// Never allocate from local-header lengths or inflate the archive as a whole.
const crcTable = Array.from({ length: 256 }, (_, n) => {
  for (let bit = 0; bit < 8; bit++) n = (n >>> 1) ^ ((n & 1) ? 0xedb88320 : 0);
  return n;
});
function unpack(bytes: Uint8Array, entries: ReturnType<typeof inspectCentralDirectory>) {
  const files: Record<string, Uint8Array> = Object.create(null);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  let cursor = 0;
  for (const [name, meta] of [...entries].sort((a, b) => a[1].offset - b[1].offset)) {
    const at = meta.offset;
    if (
      at !== cursor || view.getUint32(at, true) !== 0x04034b50 ||
      (view.getUint16(at + 6, true) & ~0x806) || view.getUint16(at + 8, true) !== meta.method ||
      view.getUint32(at + 14, true) !== meta.crc || view.getUint32(at + 18, true) !== meta.compressed ||
      view.getUint32(at + 22, true) !== meta.size
    ) throw Error('Invalid local ZIP header.');
    const end = at + 30 + view.getUint16(at + 26, true);
    if (
      new TextDecoder().decode(bytes.subarray(at + 30, end)) !== name ||
      !/^(manifest[.]json|landing[.]json|assets\/[A-Za-z0-9._/-]+[.](png|jpe?g|webp))$/i.test(name)
    ) throw Error('Unexpected ZIP path.');
    const start = end + view.getUint16(at + 28, true);
    cursor = start + meta.compressed;
    if (cursor > bytes.length) throw Error('Incomplete ZIP entry.');
    const output = new Uint8Array(meta.size);
    let written = 0;
    function append(chunk: Uint8Array) {
      if (written + chunk.length > output.length) throw Error('Expanded ZIP exceeds declared size.');
      output.set(chunk, written);
      written += chunk.length;
    }
    if (meta.method === 0) append(bytes.subarray(start, cursor));
    else {
      const stream = new Inflate(append);
      for (let pos = start; pos < cursor; pos += 1024) {
        stream.push(bytes.subarray(pos, Math.min(cursor, pos + 1024)), pos + 1024 >= cursor);
      }
    }
    let crc = -1;
    for (const byte of output) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
    if (written !== meta.size || (~crc >>> 0) !== meta.crc) throw Error('Damaged ZIP entry.');
    files[name] = output;
  }
  if (view.getUint32(cursor, true) !== 0x02014b50) throw Error('Unexpected ZIP content.');
  return files;
}
function imageType(bytes: Uint8Array) {
  if (bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((n, i) => bytes[i] === n)) {
    return 'image/png';
  }
  if (
    bytes.length > 3 && bytes[0] === 255 && bytes[1] === 216 && bytes.at(-2) === 255 && bytes.at(-1) === 217
  ) return 'image/jpeg';
  if (
    bytes.length > 12 && new TextDecoder().decode(bytes.subarray(0, 4)) === 'RIFF' &&
    new TextDecoder().decode(bytes.subarray(8, 12)) === 'WEBP'
  ) return 'image/webp';
  return '';
}
function webpDimensions(bytes: Uint8Array) {
  if (
    bytes.length < 25 || new TextDecoder().decode(bytes.subarray(0, 4)) !== 'RIFF' ||
    new TextDecoder().decode(bytes.subarray(8, 12)) !== 'WEBP'
  ) throw new Error('Invalid WebP image.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const name = new TextDecoder().decode(bytes.subarray(offset, offset + 4));
    const size = view.getUint32(offset + 4, true);
    const data = offset + 8;
    if (data + size > bytes.length) throw new Error('Invalid WebP image.');
    if (name === 'ANIM' || name === 'ANMF') throw new Error('Animated images are not supported.');
    if (name === 'VP8X' && size >= 10 && (bytes[data] & 2)) throw Error('Animation is not supported.');
    if (name === 'VP8X' && size >= 10) {
      return {
        width: 1 + bytes[data + 4] + bytes[data + 5] * 256 + bytes[data + 6] * 65536,
        height: 1 + bytes[data + 7] + bytes[data + 8] * 256 + bytes[data + 9] * 65536,
      };
    }
    if (
      name === 'VP8 ' && size >= 10 && bytes[data + 3] === 0x9d && bytes[data + 4] === 0x01 &&
      bytes[data + 5] === 0x2a
    ) {
      return {
        width: (view.getUint16(data + 6, true) & 0x3fff),
        height: (view.getUint16(data + 8, true) & 0x3fff),
      };
    }
    if (name === 'VP8L' && size >= 5 && bytes[data] === 0x2f) {
      const b1 = bytes[data + 1], b2 = bytes[data + 2], b3 = bytes[data + 3], b4 = bytes[data + 4];
      return {
        width: 1 + (((b2 & 0x3f) << 8) | b1),
        height: 1 + (((b4 & 0x0f) << 10) | (b3 << 2) | ((b2 & 0xc0) >> 6)),
      };
    }
    offset = data + size + (size % 2);
  }
  throw new Error('WebP dimensions could not be read.');
}
async function compressImage(bytes: Uint8Array, mime: string) {
  if (!bytes.length || bytes.length > PACKAGE_LIMIT) throw new Error('Image asset is oversized.');
  const webp = mime === 'image/webp';
  const info = webp ? webpDimensions(bytes) : inspectImage(bytes);
  if (info.width > 8192 || info.height > 8192 || info.width * info.height > 12000000) {
    throw new Error('Image dimensions are too large.');
  }
  const api = await loadImageProcessor() as unknown as MagickApi;
  api.ResourceLimits.area = 12000001n;
  api.ResourceLimits.width = 8192n;
  api.ResourceLimits.height = 8192n;
  api.ResourceLimits.memory = 96n * 1024n * 1024n;
  api.ResourceLimits.map = 0n;
  api.ResourceLimits.disk = 0n;
  const format = webp
    ? (api.MagickFormat as unknown as Record<string, unknown>).WebP
    : mime === 'image/png'
    ? api.MagickFormat.Png
    : api.MagickFormat.Jpeg;
  if (!format) throw new Error('Image format is unavailable.');
  try {
    const output = api.ImageMagick.read(bytes, format, (image) => {
      if (image.width !== info.width || image.height !== info.height) {
        throw new Error('Image dimensions are inconsistent.');
      }
      image.autoOrient();
      if (image.hasAlpha) {
        image.backgroundColor = api.MagickColors.White;
        image.alpha(api.AlphaAction.Remove);
      }
      const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
      if (scale < 1) {
        image.resize(
          Math.max(1, Math.round(image.width * scale)),
          Math.max(1, Math.round(image.height * scale)),
        );
      }
      image.strip();
      image.quality = 82;
      return image.write(api.MagickFormat.Jpeg, (data) => Uint8Array.from(data));
    });
    if (output.length < 4 || output.length > PACKAGE_LIMIT || output[0] !== 255 || output[1] !== 216) {
      throw new Error('Image compression failed.');
    }
    return output;
  } catch (error) {
    if (error instanceof ImageProcessingError) throw error;
    throw new Error('Image content could not be safely decoded.');
  }
}
function validDestination(value: unknown) {
  if (typeof value !== 'string' || value.length > 500) return false;
  if (allowedRoutes.has(value)) return true;
  if (!/^https:\/\/[^\s\\]+$/i.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}
function validateNode(
  node: unknown,
  assets: Set<string>,
  depth = 0,
): asserts node is Record<string, unknown> {
  if (!node || typeof node !== 'object' || Array.isArray(node) || depth > 5) {
    throw new Error('Landing page node is invalid.');
  }
  const value = node as Record<string, unknown>;
  if (typeof value.type !== 'string' || !allowedNodes.has(value.type)) {
    throw new Error('Landing page contains an unsupported block.');
  }
  const permitted = new Set([
    'type',
    'level',
    'text',
    'title',
    'heading',
    'body',
    'label',
    'value',
    'destination',
    'image',
    'mobileImage',
    'alt',
    'items',
    'code',
    'endsAt',
    'price',
  ]);
  if (Object.keys(value).some((k) => !permitted.has(k))) throw Error('Unsupported block field.');
  if (value.type === 'cta' && !validDestination(value.destination)) {
    throw Error('CTA needs an approved destination.');
  }
  if (
    value.type === 'countdown' &&
    (typeof value.endsAt !== 'string' || !Number.isFinite(Date.parse(value.endsAt)))
  ) throw Error('Invalid countdown.');
  const textFields = ['text', 'title', 'heading', 'body', 'label', 'value', 'alt', 'code', 'endsAt', 'price'];
  for (const key of textFields) {
    if (
      value[key] !== undefined && (typeof value[key] !== 'string' || (value[key] as string).length > 3000)
    ) throw new Error('Landing page text is invalid.');
  }
  if (value.destination !== undefined && !validDestination(value.destination)) {
    throw new Error('CTA destination is not allowed.');
  }
  const imageKeys = ['image', 'mobileImage'];
  for (const key of imageKeys) {
    if (value[key] !== undefined && (typeof value[key] !== 'string' || !assets.has(value[key] as string))) {
      throw new Error('Landing page references a missing image.');
    }
  }
  if (value.items !== undefined) {
    if (!Array.isArray(value.items) || value.items.length > 24) {
      throw new Error('Landing page items are invalid.');
    }
    for (const item of value.items) {
      if (item && typeof item === 'object' && 'type' in item) validateNode(item, assets, depth + 1);
      else if (item && typeof item === 'object') {
        const entry = item as Record<string, unknown>;
        if (
          Array.isArray(item) ||
          Object.keys(entry).some((k) =>
            !['title', 'text', 'price', 'label', 'question', 'answer', 'destination', 'image', 'mobileImage']
              .includes(k)
          )
        ) throw Error('Unexpected item field.');
        for (const key of ['title', 'text', 'price', 'label', 'question', 'answer']) {
          if (
            entry[key] !== undefined &&
            (typeof entry[key] !== 'string' || (entry[key] as string).length > 1000)
          ) throw new Error('Landing page item is invalid.');
        }
        if (entry.destination !== undefined && !validDestination(entry.destination)) {
          throw new Error('CTA destination is not allowed.');
        }
        for (const key of imageKeys) {
          if (
            entry[key] !== undefined && (typeof entry[key] !== 'string' || !assets.has(entry[key] as string))
          ) throw new Error('Landing page references a missing image.');
        }
      } else throw new Error('Landing page item is invalid.');
    }
  }
}
async function readBody(req: Request, limit = ZIP_LIMIT) {
  const declared = Number(req.headers.get('content-length') || 0);
  if (declared > limit) throw new Error('ZIP upload exceeds 10 MB.');
  const reader = req.body?.getReader();
  if (!reader) throw new Error('ZIP upload is empty.');
  const parts: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > limit) {
      await reader.cancel();
      throw new Error('ZIP upload exceeds 10 MB.');
    }
    parts.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    bytes.set(part, offset);
    offset += part.length;
  }
  return bytes;
}

export async function handlePackage(req: Request) {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
        'Access-Control-Allow-Headers':
          'authorization,apikey,content-type,x-client-info,x-package-action,x-package-replace-slug',
      },
    });
  }
  const base = Deno.env.get('SUPABASE_URL') || '',
    anon = Deno.env.get('SUPABASE_ANON_KEY') || '',
    service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!base || !anon || !service) return json(503, { error: 'service_unavailable' });
  const token = req.headers.get('authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1] || '';
  const identity = async () => {
    if (!token) return null;
    const response = await fetch(`${base}/auth/v1/user`, {
      headers: { apikey: anon, authorization: `Bearer ${token}` },
    });
    if (!response.ok) return null;
    return await response.json();
  };
  const isManager = async () => {
    const user = await identity();
    if (!user?.id) return null;
    const response = await fetch(`${base}/rest/v1/rpc/current_portal_level`, {
      method: 'POST',
      headers: { apikey: anon, authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ _user_id: user.id }),
    });
    if (!response.ok || ![2, 3].includes(await response.json())) return null;
    return user;
  };
  const adminHeaders = {
    apikey: service,
    authorization: `Bearer ${service}`,
    'content-type': 'application/json',
  };
  const cleanup = async () => {
    const pending = await fetch(`${base}/rest/v1/rpc/claim_promotion_cleanup`, {
      method: 'POST',
      headers: adminHeaders,
      body: '{}',
    });
    if (!pending.ok) throw Error('Cleanup is unavailable.');
    const rows = await pending.json() as { path: string }[];
    let failed = 0;
    for (const { path } of rows) {
      if (!/^campaigns\/[a-z0-9-]+\/[0-9a-f-]{36}\/assets\//.test(path) || !safePath(path)) continue;
      const removed = await fetch(`${base}/storage/v1/object/${bucket}`, {
        method: 'DELETE',
        headers: adminHeaders,
        body: JSON.stringify({ prefixes: [path] }),
      });
      if (!removed.ok) failed++;
      if (removed.ok) {
        const ack = await fetch(
          `${base}/rest/v1/promotion_package_cleanup?path=eq.${encodeURIComponent(path)}`,
          { method: 'DELETE', headers: adminHeaders },
        );
        if (!ack.ok) throw Error('Cleanup acknowledgement failed.');
      }
    }
    if (failed) throw Error('Storage cleanup pending retry.');
    return rows.length;
  };
  try {
    if (
      req.method === 'POST' && req.headers.get('x-package-action') === 'cleanup' &&
      token && token === Deno.env.get('FURGO_PROMOTION_CLEANUP_SECRET')
    ) return json(200, { claimed: await cleanup() });
    if (req.method === 'GET') {
      const url = new URL(req.url);
      if (url.searchParams.has('banners')) {
        const live = await fetch(
          `${base}/rest/v1/promotion_packages?state=eq.live&order=display_order.asc,updated_at.desc&select=id,slug,title,manifest`,
          { headers: adminHeaders },
        );
        if (!live.ok) return json(503, { error: 'unavailable' });
        const rows = await live.json();
        return json(
          200,
          rows.map((
            { id, slug, title, manifest }: {
              id: string;
              slug: string;
              title: string;
              manifest: { banners: Record<string, string> };
            },
          ) => ({
            id,
            slug,
            title,
            banners: manifest.banners,
          })),
        );
      }
      const slug = url.searchParams.get('slug') || '';
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 64) {
        return json(404, { error: 'not_found' });
      }
      const preview = url.searchParams.has('preview');
      if (preview && !await isManager()) return json(403, { error: 'manager_required' });
      const query = await fetch(
        `${base}/rest/v1/promotion_packages?slug=eq.${slug}${
          preview ? '' : '&state=eq.live'
        }&select=title,state,manifest,landing_page,asset_paths&limit=1`,
        { headers: adminHeaders },
      );
      if (!query.ok) return json(503, { error: 'package_unavailable' });
      const [item] = await query.json();
      if (!item || (!preview && item.state !== 'live')) return json(404, { error: 'not_found' });
      const assets: Record<string, string> = Object.create(null);
      const asset = url.searchParams.get('asset');
      for (const path of item.asset_paths as string[]) {
        const relative = path.split('/').slice(3).join('/');
        if (!path.startsWith('campaigns/' + slug + '/') || !safePath(path)) {
          return json(503, { error: 'asset_unavailable' });
        }
        if (asset === relative) {
          if (url.searchParams.has('rev') && url.searchParams.get('rev') !== path.split('/')[2]) {
            return json(404, { error: 'not_found' });
          }
          const file = await fetch(`${base}/storage/v1/object/authenticated/${bucket}/${path}`, {
            headers: adminHeaders,
          });
          if (!file.ok) return json(404, { error: 'not_found' });
          return new Response(file.body, {
            headers: {
              'Cache-Control': 'private, no-store',
              'Content-Type': 'image/jpeg',
              'Access-Control-Allow-Origin': '*',
              'X-Content-Type-Options': 'nosniff',
            },
          });
        }
        assets[relative] = '?slug=' + slug + '&asset=' + encodeURIComponent(relative) + '&rev=' +
          path.split('/')[2];
      }
      if (asset !== null) return json(404, { error: 'not_found' });
      return json(200, {
        slug,
        title: item.title,
        landingPage: item.landing_page,
        banners: item.manifest.banners,
        assets,
      });
    }
    if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' });
    const user = await isManager();
    if (!user) return json(403, { error: 'manager_required' });
    const action = req.headers.get('x-package-action') || 'import';
    if (action === 'cleanup') return json(200, { claimed: await cleanup() });
    if (action !== 'import') {
      if (action !== 'delete') return json(400, { error: 'invalid_action' });
      if (Number(req.headers.get('content-length')) > 2048) return json(413, { error: 'invalid_action' });
      const body = JSON.parse(new TextDecoder().decode(await readBody(req, 2048)));
      if (action === 'delete') {
        const id = String(body.id || '');
        if (!/^[0-9a-f-]{36}$/.test(id)) return json(400, { error: 'invalid_id' });
        const deleted = await fetch(`${base}/rest/v1/promotion_packages?id=eq.${id}&select=id`, {
          method: 'DELETE',
          headers: { ...adminHeaders, Prefer: 'return=representation' },
        });
        if (!deleted.ok || !(await deleted.json()).length) return json(409, { error: 'delete_failed' });
        await cleanup().catch(() => console.warn('Promotion cleanup pending retry.'));
        return json(200, { deleted: true });
      }
      return json(400, { error: 'invalid_action' });
    }
    const bytes = await readBody(req);
    const entries = inspectCentralDirectory(bytes);
    const files = unpack(bytes, entries);
    for (const [name, meta] of entries) {
      if (!files[name] || files[name].length !== meta.size) throw new Error('ZIP integrity check failed.');
    }
    const manifestBytes = files['manifest.json'];
    if (!manifestBytes) throw new Error('Package needs manifest.json at its root.');
    if (manifestBytes.length > 65536) throw Error('Manifest exceeds 64 KiB.');
    const manifest = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(manifestBytes));
    if (
      !manifest || manifest.schemaVersion !== 1 || typeof manifest.slug !== 'string' ||
      manifest.slug.length < 2 || manifest.slug.length > 64 ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(manifest.slug || '') || typeof manifest.title !== 'string' ||
      manifest.title.length < 1 || manifest.title.length > 120 || manifest.landingPage !== 'landing.json'
    ) throw new Error('Package manifest is invalid.');
    if (
      Object.keys(manifest).some((k) =>
        !['schemaVersion', 'title', 'slug', 'banners', 'landingPage', 'assets'].includes(k)
      ) ||
      !manifest.banners || Object.keys(manifest.banners).some((k) => !['website', 'mobile'].includes(k)) ||
      (manifest.assets !== undefined &&
        (!Array.isArray(manifest.assets) || manifest.assets.some((x: unknown) => typeof x !== 'string')))
    ) throw Error('Unsupported manifest fields.');
    const replaceSlug = req.headers.get('x-package-replace-slug');
    if (replaceSlug && replaceSlug !== manifest.slug) {
      throw new Error('Replacement ZIP slug must match the selected package.');
    }
    const landingBytes = files['landing.json'];
    if (!landingBytes) throw new Error('Package needs landing.json at its root.');
    if (landingBytes.length > 131072) throw Error('Landing configuration exceeds 128 KiB.');
    const landing = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(landingBytes));
    if (
      !landing || Object.keys(landing).some((k) => k !== 'sections') || !Array.isArray(landing.sections) ||
      !landing.sections.length || landing.sections.length > 50
    ) throw new Error('Landing page configuration is invalid.');
    const imageEntries = new Map<string, { bytes: Uint8Array; mime: string }>();
    let storedImageBytes = 0;
    for (const [path, content] of Object.entries(files)) {
      if (path === 'manifest.json' || path === 'landing.json') continue;
      const mime = imageType(content);
      const extension = path.toLowerCase().split('.').at(-1);
      if (
        !mime ||
        !((mime === 'image/png' && extension === 'png') ||
          (mime === 'image/jpeg' && ['jpg', 'jpeg'].includes(extension || '')) ||
          (mime === 'image/webp' && extension === 'webp'))
      ) throw new Error(`Unsupported asset content: ${path}`);
      const optimized = await compressImage(content, mime);
      storedImageBytes += optimized.length;
      if (storedImageBytes > PACKAGE_LIMIT) throw new Error('Compressed images exceed 5 MB total.');
      imageEntries.set(path, { bytes: optimized, mime: 'image/jpeg' });
    }
    const refs = new Set<string>();
    if (manifest.banners && typeof manifest.banners === 'object') {
      for (const value of Object.values(manifest.banners)) {
        if (typeof value === 'string') refs.add(value);
      }
    }
    if (Array.isArray(manifest.assets)) {
      for (const value of manifest.assets) if (typeof value === 'string') refs.add(value);
    }
    for (const section of landing.sections) {
      validateNode(section, new Set(imageEntries.keys()));
      for (const key of ['image', 'mobileImage']) {
        if (typeof section[key] === 'string') refs.add(section[key]);
      }
      for (const item of (Array.isArray(section.items) ? section.items : [])) {
        if (item && typeof item === 'object') {
          for (const key of ['image', 'mobileImage']) {
            if (typeof item[key] === 'string') refs.add(item[key]);
          }
        }
      }
    }
    if (storedImageBytes + manifestBytes.length + landingBytes.length > PACKAGE_LIMIT) {
      throw Error('Stored package exceeds 5 MB.');
    }
    if (
      !manifest.banners || typeof manifest.banners.website !== 'string' ||
      !imageEntries.has(manifest.banners.website) ||
      manifest.banners.mobile && !imageEntries.has(manifest.banners.mobile)
    ) throw new Error('Website banner and optional mobile banner must reference image assets.');
    for (const ref of refs) {
      if (!imageEntries.has(ref)) throw new Error(`Package references a missing image: ${ref}`);
    }
    const priorResponse = await fetch(
      `${base}/rest/v1/promotion_packages?slug=eq.${manifest.slug}&select=id,updated_at`,
      { headers: adminHeaders },
    );
    if (!priorResponse.ok) throw new Error('Could not check for an existing package.');
    const prior = (await priorResponse.json())[0];
    if (Boolean(prior) !== Boolean(replaceSlug)) {
      return json(409, { message: 'Reload the list and use Replace Package for an existing slug.' });
    }
    const importId = crypto.randomUUID();
    const paths = [...imageEntries.keys()].map((name) => `campaigns/${manifest.slug}/${importId}/${name}`);
    // Reserve before sending bytes. Only the trigger can consume the reservation.
    if (paths.some((path) => !safePath(path))) {
      throw Error('Shorten asset paths to fit the storage key limit.');
    }
    const reservation = await fetch(`${base}/rest/v1/promotion_package_cleanup`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify(paths.map((path) => ({
        path,
        staging: true,
        next_attempt_at: new Date(Date.now() + 3600000).toISOString(),
      }))),
    });
    if (!reservation.ok) return json(503, { error: 'reservation_failed' });
    for (const path of paths) {
      const content = imageEntries.get(path.split('/').slice(3).join('/'))!.bytes;
      const upload = await fetch(`${base}/storage/v1/object/${bucket}/${path}`, {
        method: 'POST',
        headers: {
          apikey: service,
          authorization: `Bearer ${service}`,
          'Content-Type': 'image/jpeg',
          'x-upsert': 'false',
          'cache-control': '0',
        },
        body: Uint8Array.from(content),
      });
      if (!upload.ok) throw Error('Asset upload failed. Retry the package.');
    }
    const payload = {
      slug: manifest.slug,
      title: manifest.title,
      state: 'draft',
      manifest,
      landing_page: landing,
      asset_paths: paths,
      created_by: user.id,
      updated_at: new Date().toISOString(),
    };
    const guard = prior ? `?id=eq.${prior.id}&updated_at=eq.${encodeURIComponent(prior.updated_at)}` : '';
    const saved = await fetch(`${base}/rest/v1/promotion_packages${guard}`, {
      method: prior ? 'PATCH' : 'POST',
      headers: { ...adminHeaders, Prefer: 'return=representation' },
      body: JSON.stringify(payload),
    });
    if (!saved.ok || !(await saved.json()).length) {
      return json(409, { message: 'Save could not be confirmed. Reload before retrying.' });
    }
    await cleanup().catch(() => console.warn('Promotion cleanup pending retry.'));
    return json(200, {
      imported: true,
      slug: manifest.slug,
      replaced: Boolean(prior),
      assets: paths.length,
      state: 'draft',
    });
  } catch (error) {
    if (req.headers.get('x-package-action') === 'cleanup') return json(503, { error: 'cleanup_pending' });
    if (error instanceof TypeError || error instanceof DOMException) {
      return json(503, { message: 'Request interrupted. Reload before retrying.' });
    }
    return json(400, {
      error: 'invalid_package',
      message: error instanceof Error ? error.message : 'Package could not be imported.',
    });
  }
}

if (import.meta.main) Deno.serve(handlePackage);
