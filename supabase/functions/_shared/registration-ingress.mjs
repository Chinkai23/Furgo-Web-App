const encoder = new TextEncoder();
const ipPattern = /^[0-9a-f:.]{3,45}$/i;
const hex = (bytes) => [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, '0')).join('');

async function signingKey(secret) {
  return crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

function signatureData(ip, time, bearer, body) {
  return encoder.encode(JSON.stringify(['furgo-whatsapp-send', ip, time, bearer, body]));
}

export async function signRegistrationIngress(secret, ip, bearer, body, now = Date.now()) {
  if (!secret || !ipPattern.test(ip || '')) return null;
  const time = String(Math.floor(now / 1000));
  const signature = await crypto.subtle.sign('HMAC', await signingKey(secret), signatureData(ip, time, bearer, body));
  return { 'X-Furgo-Client-IP': ip, 'X-Furgo-Ingress-Time': time, 'X-Furgo-Ingress-Signature': hex(signature) };
}

export async function verifiedRegistrationIp(request, secret, bearer, body, now = Date.now()) {
  const ip = request.headers.get('X-Furgo-Client-IP');
  const time = request.headers.get('X-Furgo-Ingress-Time');
  const signature = request.headers.get('X-Furgo-Ingress-Signature');
  if (!secret || !ipPattern.test(ip || '') || !/^\d{10}$/.test(time || '') ||
    Math.abs(now / 1000 - Number(time)) > 20 || !/^[0-9a-f]{64}$/.test(signature || '')) return null;
  const bytes = Uint8Array.from(signature.match(/../g), (byte) => parseInt(byte, 16));
  return await crypto.subtle.verify('HMAC', await signingKey(secret), bytes, signatureData(ip, time, bearer, body)) ? ip : null;
}
