// Memory-only view of authoritative settings. Never trust local/session storage.
export const legacyServices = Object.freeze({ grooming: 'Grooming', hotel: 'Pet Hotel', daycare: 'Pet Daycare' });
export const unavailableTitle = 'Service Unavailable';
export const unavailableMessage = 'This service is currently unavailable. Stay tuned for future updates.';
export function legacyServiceForRoute(value, base = 'https://furgo.invalid/') {
  try {
    const url = new URL(String(value || ''), base);
    if (url.origin !== new URL(base).origin && !['furgo.app', 'www.furgo.app'].includes(url.hostname)) return null;
    const page = decodeURIComponent(url.hash.slice(1).split('?')[0]).toLowerCase();
    return Object.hasOwn(legacyServices, page) ? page : null;
  } catch { return null; }
}
export function createServiceAvailability(client, { now = Date.now, maxAge = 30000, timeout = 5000 } = {}) {
  let settings = {}, confirmedAt = null, revision = null, pending;
  const enabled = service => !Object.hasOwn(legacyServices, service) ||
    (confirmedAt !== null && now() - confirmedAt < maxAge && settings[service] === true);
  const snapshot = () => ({ ...Object.fromEntries(Object.keys(legacyServices).map(key => [key, enabled(key)])), revision });
  const refresh = () => {
    if (pending) return pending;
    pending = (async () => {
      let timer;
      try {
        const result = await Promise.race([
          Promise.resolve().then(() => client.rpc('get_legacy_service_availability')),
          new Promise((_, reject) => { timer = setTimeout(() => reject(Error('Availability timeout')), timeout); }),
        ]);
        const data = result?.data;
        if (result?.error || !data || typeof data.revision !== 'string' ||
            Object.keys(legacyServices).some(key => typeof data[key] !== 'boolean')) throw Error('Availability unconfirmed');
        settings = data; revision = data.revision; confirmedAt = now();
        return true;
      } catch { settings = {}; revision = null; confirmedAt = null; return false; }
      finally { clearTimeout(timer); pending = null; }
    })();
    return pending;
  };
  return { enabled, snapshot, refresh };
}
export function legacySearchTermService(term) {
  const value = String(term || '').trim().toLowerCase().replace(/\s+/g, ' ');
  return ({ grooming: 'grooming', groom: 'grooming', 'pet grooming': 'grooming', hotel: 'hotel',
    'pet hotel': 'hotel', boarding: 'hotel', daycare: 'daycare', 'pet daycare': 'daycare', 'day care': 'daycare' })[value] || null;
}
