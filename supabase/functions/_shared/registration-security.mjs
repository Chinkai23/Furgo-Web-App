const encoder = new TextEncoder();
const decoder = new TextDecoder();

function decodeBase64(value) {
  return Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')), (character) => character.charCodeAt(0));
}

function base64(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}

function hmacKey(secret) {
  return crypto.subtle.importKey('raw', secret, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function readAuthHook(request, secret, now = Date.now(), headerPrefix = 'webhook') {
  const id = request.headers.get(`${headerPrefix}-id`);
  const timestamp = request.headers.get(`${headerPrefix}-timestamp`);
  const signatures = request.headers.get(`${headerPrefix}-signature`) || '';
  if (!/^v1,whsec_/.test(secret || '') || !/^[\w-]{1,160}$/.test(id || '') ||
      !/^\d{10}$/.test(timestamp || '') || Math.abs(now / 1000 - Number(timestamp)) > 300) return null;
  const body = await request.text();
  try {
    const key = await hmacKey(decodeBase64(secret.slice('v1,whsec_'.length)));
    const signed = encoder.encode(`${id}.${timestamp}.${body}`);
    for (const signature of signatures.split(/\s+/)) {
      if (signature.startsWith('v1,') && await crypto.subtle.verify('HMAC', key, decodeBase64(signature.slice(3)), signed)) {
        return { id, payload: JSON.parse(body) };
      }
    }
  } catch {
    return null;
  }
  return null;
}

function otpKeys(secret) {
  const material = decodeBase64(secret);
  if (material.length !== 32) throw new Error('Invalid OTP encryption configuration');
  return crypto.subtle.importKey('raw', material, 'HKDF', false, ['deriveKey']).then((source) => {
    const params = { name: 'HKDF', hash: 'SHA-256', salt: encoder.encode('furgo-registration-v1') };
    return Promise.all([
      crypto.subtle.deriveKey({ ...params, info: encoder.encode('seal') }, source,
        { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']),
      crypto.subtle.deriveKey({ ...params, info: encoder.encode('display') }, source,
        { name: 'HMAC', hash: 'SHA-256', length: 256 }, false, ['sign']),
    ]);
  });
}

async function displayCode(key, binding, nativeOtp) {
  // Rejection sampling keeps the displayed decimal code uniform and distinct
  // from the native Auth token, which is never sent to the customer's device.
  for (let counter = 0; ; counter += 1) {
    const digest = await crypto.subtle.sign('HMAC', key, encoder.encode(JSON.stringify([binding, nativeOtp, counter])));
    const number = new DataView(digest).getUint32(0);
    const code = String(number % 1_000_000).padStart(6, '0');
    if (number < 4_294_000_000 && code !== nativeOtp) return code;
  }
}

export async function sealOtp(secret, binding, nativeOtp) {
  const [encryption, display] = await otpKeys(secret);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: encoder.encode(binding) }, encryption, encoder.encode(nativeOtp),
  );
  return { envelope: `${base64(iv)}.${base64(encrypted)}`, code: await displayCode(display, binding, nativeOtp) };
}

export async function openOtp(secret, binding, envelope) {
  const [encryption, display] = await otpKeys(secret);
  const [iv, encrypted] = envelope.split('.').map(decodeBase64);
  const nativeOtp = decoder.decode(await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv, additionalData: encoder.encode(binding) }, encryption, encrypted,
  ));
  return { nativeOtp, code: await displayCode(display, binding, nativeOtp) };
}

export function sameText(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let mismatch = 0;
  for (let index = 0; index < a.length; index += 1) mismatch |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return mismatch === 0;
}

export async function validMetaSignature(secret, signature, body) {
  if (!secret || !/^sha256=[0-9a-f]{64}$/.test(signature || '')) return false;
  const expected = Uint8Array.from(signature.slice(7).match(/../g), (value) => parseInt(value, 16));
  return crypto.subtle.verify('HMAC', await hmacKey(encoder.encode(secret)), expected, body);
}

export function malaysianPhone(value) {
  const digits = String(value || '').replace(/^\+/, '');
  return /^601(1[0-9]{8}|[02-9][0-9]{7})$/.test(digits) ? `+${digits}` : null;
}

export const otpBinding = (actor, phone, dispatch) => JSON.stringify([actor, phone, dispatch]);
