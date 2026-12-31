// A short transaction owns each transition, including the move to the outbox.
let opening;
function openStore() {
  if (!opening) opening = new Promise((resolve, reject) => {
    const request = indexedDB.open('furgo-pet-exercise', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('sessions');
    request.onerror = request.onblocked = () => reject(new Error('Storage unavailable'));
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); opening = null; };
      resolve(db);
    };
  }).catch(error => { opening = null; throw error; });
  return opening;
}

export async function transaction(owner, change) {
  const db = await openStore();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('sessions', change ? 'readwrite' : 'readonly');
    const store = tx.objectStore('sessions');
    const request = store.get(owner);
    let state;
    tx.oncomplete = () => resolve(state);
    tx.onabort = () => reject(new Error('Exercise checkpoint unavailable'));
    request.onsuccess = () => {
      state = request.result || { active: null, pending: [] };
      if (!change) return;
      try {
        change(state);
        store.put(state, owner);
      } catch { tx.abort(); }
    };
  });
}

export function formatDistance(meters) {
  if (!Number.isFinite(meters) || meters < 0) return 'Unavailable';
  return meters < 1000 ? Math.floor(meters) + ' m' : (meters / 1000).toFixed(2) + ' km';
}

export function duration(seconds) {
  if (!Number.isFinite(seconds)) return '—';
  const parts = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, Math.floor(seconds % 60)];
  return parts.slice(parts[0] ? 0 : 1).map(n => String(n).padStart(2, '0')).join(':');
}

export function acceptFix(walk, position) {
  const { latitude, longitude, accuracy } = position.coords;
  const time = Math.trunc(position.timestamp);
  if (![latitude, longitude, accuracy, time].every(Number.isFinite) ||
      Math.abs(latitude) > 90 || Math.abs(longitude) > 180 || accuracy < 0 || accuracy > 70 ||
      time < walk.since || time <= walk.lastTime || time > Date.now() || Date.now() - time > 15000) return false;
  const point = [latitude, longitude, time, accuracy];
  const last = walk.anchor;
  const gap = (time - walk.lastTime) / 1000;
  walk.lastTime = time;
  if (!last || gap > 30) {
    walk.segments.push([point]);
    walk.meters ??= 0;
  } else {
    const distance = distanceBetweenMeters(last, point);
    const elapsed = (time - last[2]) / 1000;
    if (distance < Math.max(3, Math.min(last[3], accuracy) * 0.5)) return true;
    if (distance > 250 || distance > 8 * elapsed + 3) {
      walk.anchor = null;
      return false;
    }
    if (walk.meters + distance > 200000) return false;
    walk.meters += distance;
    walk.segments.at(-1).push(point);
  }
  walk.anchor = point;
  // Thin only within continuous stretches. Never join separate walks across a gap.
  if (++walk.points > 3000) {
    walk.segments = walk.segments.map(segment => segment.filter((_, i) => i % 2 === 0 || i === segment.length - 1));
    walk.points = walk.segments.reduce((n, s) => n + s.length, 0);
    if (walk.points > 3000) walk.points -= walk.segments.shift().length;
  }
  return true;
}

export function mergeDays(records, sessions, dayFor) {
  const days = new Map();
  const get = day => {
    if (!days.has(day)) days.set(day, { day, meters: null, seconds: 0, sessions: [] });
    return days.get(day);
  };
  for (const record of records) {
    const legacy = Array.isArray(record?.exerciseSessions) ? record.exerciseSessions : [];
    if (!record || typeof record.date !== 'string') continue;
    if (!legacy.length && (record.exerciseKm == null || record.exerciseKm === '')) continue;
    const day = get(record.date);
    // Daily totals can contain a manual adjustment. Use session precision only when the total is missing.
    if (record.exerciseKm != null && Number.isFinite(Number(record.exerciseKm))) {
      day.meters = (day.meters ?? 0) + Number(record.exerciseKm) * 1000;
    }
    if (record.exerciseKm == null) {
      const measured = legacy.filter(s => s?.distanceKm != null && Number.isFinite(Number(s.distanceKm)));
      if (measured.length) day.meters = (day.meters ?? 0) + measured.reduce((m,s) => m + Number(s.distanceKm) * 1000, 0);
    }
    day.notes = record.notes;
    for (const entry of legacy) {
      if (!entry) continue;
      const seconds = Number(entry.durationSeconds) || null;
      const end = Date.parse(entry.startedAt) + seconds * 1000;
      const bucket = seconds && Number.isFinite(new Date(end).getTime()) ? get(dayFor(new Date(end))) : day;
      bucket.seconds += seconds || 0;
      bucket.sessions.push({ source: 'legacy', seconds, meters: entry.distanceKm == null ? null : Number(entry.distanceKm) * 1000,
        segments: Array.isArray(entry.route) ? [entry.route] : [] });
    }
  }
  for (const item of new Map(sessions.map(s => [s.id, s])).values()) {
    const day = get(item.day);
    day.sessions.push(item);
    day.seconds += item.seconds || 0;
    if (item.meters != null) day.meters = (day.meters ?? 0) + item.meters;
  }
  return [...days.values()].sort((a,b) => b.day.localeCompare(a.day));
}

function distanceBetweenMeters([lat1, lon1], [lat2, lon2]) {
  const radians = (degrees) => degrees * Math.PI / 180;
  const earthRadius = 6371000;
  const deltaLat = radians(lat2 - lat1);
  const deltaLon = radians(lon2 - lon1);
  const a = Math.sin(deltaLat / 2) ** 2 + Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(deltaLon / 2) ** 2;
  return earthRadius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
