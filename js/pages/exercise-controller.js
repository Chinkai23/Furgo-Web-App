import { currentCloudUserId } from '../app-data-sync.js';
import { supabase } from '../supabase.js';
import { malaysiaPetDate } from './pet-care-data.js';
import { acceptFix, transaction } from './exercise-store.js';

// Loading an unrelated page must also work in a browser without secure UUIDs.
const tab = globalThis.crypto?.randomUUID?.();
let owner = '';
let pets = new Set();
let watch = null;
let lock = null;
let generation = 0;
let tick = 0;
let syncing = null;
let refreshedAt = 0;
let local = [];
let cloud = [];
let queued = Promise.resolve();
export let active = null;
export let message = '';
export let busy = false;

function valid(actor) {
  return actor && actor === owner && actor === currentCloudUserId();
}
function notify(kind = 'exercise-update') {
  window.exerciseInProgress = Boolean(active || busy);
  window.dispatchEvent(new Event(kind));
}
function enqueue(job) {
  const actor = owner;
  queued = queued.then(async () => {
    if (valid(actor)) await job(actor);
  }).catch(async () => {
    if (!valid(actor)) return;
    stopSensors();
    const previous = active;
    active = null;
    try {
      const state = await transaction(actor);
      if (!valid(actor)) return;
      local = state.pending;
      if (state.active && pets.has(state.active.pet)) {
        active = { ...state.active, phase: 'interrupted', anchor: null };
      }
      message = 'Check for an exercise in another tab. Recovered the most recent device checkpoint.';
    } catch {
      if (!valid(actor)) return;
      if (previous) active = { ...previous, phase: 'interrupted', anchor: null };
      message = 'Device storage unavailable. Keep this page open and retry after freeing space.';
    }
    notify();
  });
  return queued;
}

export function sessions(pet) {
  if (!valid(owner) || !pets.has(pet)) return [];
  const rows = new Map(local.map(s => [s.id, { ...s, pending: true }]));
  for (const row of cloud) rows.set(row.id, row);
  return [...rows.values()].filter(s => s.pet === pet);
}

export function bindAccount(actor, ids) {
  if (owner !== actor) {
    window.exerciseInProgress = false;
    stopSensors();
    owner = actor;
    active = null;
    local = [];
    cloud = [];
    syncing = null;
    refreshedAt = 0;
    message = '';
  }
  pets = new Set(ids.map(String));
  if (!valid(actor)) return;
  if (!tab) {
    message = 'Recording needs a secure browser connection and session storage.';
    notify();
    return;
  }
  if (active && ids.length && !pets.has(active.pet)) {
    stopSensors();
    active = null;
  }
  enqueue(async () => {
    const state = await transaction(actor);
    if (!valid(actor)) return;
    local = state.pending;
    if (state.active && !pets.has(state.active.pet)) {
      message = 'A checkpoint is waiting for its original pet. Recording is unavailable until the pet is restored.';
    }
    if (!active && state.active && pets.has(state.active.pet)) {
      active = { ...state.active, phase: 'interrupted', anchor: null };
    }
    notify();
    if (local.length || Date.now() - refreshedAt > 30000) void synchronize();
  });
}

export async function synchronize() {
  const actor = owner;
  if (!valid(actor) || syncing || navigator.onLine === false) return;
  message = '';
  const token = syncing = {};
  try {
    const { data: auth, error } = await supabase.auth.getUser();
    if (error || !valid(actor) || auth.user?.id !== actor) {
      if (valid(actor)) message = 'Sign in again to sync exercise history.';
      return;
    }
    const { data, error: readError } = await supabase.rpc('read_pet_exercises', { p_actor: actor });
    if (!valid(actor) || readError || !Array.isArray(data)) {
      if (valid(actor)) message = 'Cloud history unavailable. Pending sessions stay on this device.';
      return;
    }
    const confirmed = new Map(data.map(row => [row.id, row]));
    const state = await transaction(actor);
    if (!valid(actor)) return;
    cloud = [...confirmed.values()];
    for (const item of state.pending) {
      if (!valid(actor)) return;
      if (!pets.has(item.pet)) {
        message = 'A pending exercise belongs to an unavailable pet. It remains on this device.';
        continue;
      }
      const result = await supabase.rpc('finish_pet_exercise', {
        p_actor: actor, p_id: item.id, p_pet: item.pet, p_end: item.end,
        p_seconds: item.seconds, p_meters: item.meters, p_source: item.source,
        p_notes: item.notes, p_segments: item.segments,
      });
      if (!valid(actor)) return;
      if (result.error || result.data !== item.id) {
        message = 'Save pending. Check your sign-in and pet access, then retry.';
        continue;
      }
      confirmed.set(item.id, item);
      await transaction(actor, draft => {
        draft.pending = draft.pending.filter(row => row.id !== item.id);
      });
    }
    const next = await transaction(actor);
    if (!valid(actor)) return;
    refreshedAt = Date.now();
    cloud = [...confirmed.values()];
    local = next.pending;
    if (!local.length && !next.active && message.includes('pending')) message = '';
    if (next.pending.some(s => !state.pending.some(old => old.id === s.id))) setTimeout(synchronize, 0);
  } catch {
    if (valid(actor)) message = 'Connection interrupted. Pending saves will retry.';
  } finally {
    if (syncing === token) {
      syncing = null;
      notify();
    }
  }
}

function release() {
  const previous = lock;
  lock = null;
  previous?.release().catch(() => {});
}
async function keepAwake(version) {
  if (!navigator.wakeLock || document.hidden || lock || active?.phase !== 'recording') return;
  try {
    const next = await navigator.wakeLock.request('screen');
    if (generation !== version || lock || document.hidden || active?.phase !== 'recording') {
      await next.release();
      return;
    }
    lock = next;
    next.addEventListener('release', () => {
      if (lock === next) {
        lock = null;
        if (!document.hidden && version === generation) setTimeout(() => keepAwake(version), 1000);
      }
      notify('exercise-tick');
    }, { once: true });
  } catch { /* Screen locking is optional. */ }
}
export function awake() { return !!lock && !lock.released; }
function stopSensors() {
  generation++;
  if (watch !== null) navigator.geolocation.clearWatch(watch);
  watch = null;
  clearInterval(tick);
  release();
}
function startSensors() {
  const version = ++generation;
  void keepAwake(version);
  tick = setInterval(() => update('tick'), 1000);
  if (!navigator.geolocation) return;
  try {
    watch = navigator.geolocation.watchPosition(position => {
      if (generation === version) update('fix', position);
    }, () => {
      if (generation === version) update('gap');
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
  } catch { update('gap'); }
}

function advance(walk, time) {
  const elapsed = time - walk.at;
  walk.anchor = elapsed > 5000 || elapsed < 0 ? null : walk.anchor;
  if (elapsed > 5000 || elapsed < 0) {
    walk.phase = 'interrupted';
    return;
  }
  walk.ms += elapsed;
  walk.at = time;
}

function update(action, position) {
  if (active?.phase !== 'recording') return;
  const id = active.id;
  const time = Date.now();
  return enqueue(async actor => {
    if (active?.id !== id || active.phase !== 'recording') return;
    const walk = active;
    advance(walk, time);
    if (action === 'pause' || action === 'interrupt') walk.phase = action === 'pause' ? 'paused' : 'interrupted';
    if (walk.ms >= 86400000) {
      walk.ms = 86400000;
      walk.phase = 'paused';
    }
    if (action === 'gap' || walk.phase !== 'recording') walk.anchor = null;
    if (action === 'fix' && walk.phase === 'recording') {
      walk.weak = !acceptFix(walk, position);
      if (walk.weak) walk.anchor = null;
    }
    if (action === 'gap') walk.weak = true;
    if (walk.phase !== 'recording') stopSensors();
    await checkpoint(actor, walk);
    if (valid(actor)) notify(walk.phase === 'recording' ? 'exercise-tick' : 'exercise-update');
  });
}

async function checkpoint(actor, walk) {
  await transaction(actor, draft => {
    const old = draft.active;
    if (old && (old.id !== walk.id || old.revision !== walk.revision ||
        (old.tab !== tab && old.phase === 'recording' && Date.now() - old.at < 6000))) throw Error();
    if (!old && walk.revision !== 0) throw Error();
    walk.tab = tab;
    walk.revision++;
    draft.active = walk;
  });
}

export function control(action, pet, manual) {
  if (!tab || busy || !valid(owner) || !pets.has(pet)) return;
  busy = true;
  window.exerciseInProgress = true;
  const now = Date.now();
  return enqueue(async actor => {
    if (!pets.has(pet)) return;
    if (manual && (manual.pet !== pet || manual.source !== 'manual' || manual.segments.length)) return;
    if (action === 'start' || action === 'resume') {
      message = '';
      if (document.hidden || (active && (active.pet !== pet || active.phase === 'recording'))) return;
      if (action === 'resume' && !active || action === 'start' && active) return;
      const walk = active || { id: crypto.randomUUID(), pet, ms: 0, meters: null, lastTime: 0,
        points: 0, segments: [], revision: 0 };
      if (walk.ms >= 86400000) {
        message = 'The 24 hour limit has been reached. Finish and save to start another exercise.';
        return;
      }
      Object.assign(walk, { phase: 'recording', at: now, since: now, anchor: null, weak: false });
      await checkpoint(actor, walk);
      if (!valid(actor)) return;
      active = walk;
      if (document.hidden) update('interrupt');
      else startSensors();
      return;
    }
    if (action === 'pause') {
      if (active?.pet !== pet || active.phase !== 'recording') return;
      advance(active, now);
      active.phase = 'paused';
      active.anchor = null;
      stopSensors();
      await checkpoint(actor, active);
      return;
    }
    const walk = active;
    if (!manual && (!walk || walk.pet !== pet)) return;
    if (!manual && walk.phase === 'recording') {
      advance(walk, now);
      walk.ms = Math.min(walk.ms, 86400000);
    }
    if (!manual) stopSensors();
    const end = new Date(manual ? manual.end : walk.at);
    const item = manual || { id: walk.id, pet, source: 'gps', meters: walk.meters,
      seconds: Math.floor(walk.ms / 1000), segments: walk.segments, notes: '' };
    if (!manual && action !== 'discard' && !item.seconds) {
      walk.phase = 'paused';
      message = 'Record at least one second before finishing.';
      await checkpoint(actor, walk);
      return;
    }
    item.end = end.toISOString();
    item.day = malaysiaPetDate(end);
    const saved = await transaction(actor, draft => {
      if (!manual) {
        if (draft.active?.id !== walk.id || draft.active.revision !== walk.revision ||
            (draft.active.tab !== tab && draft.active.phase === 'recording' && now - draft.active.at < 6000)) throw Error();
        draft.active = null;
      }
      if (action !== 'discard' && !draft.pending.some(s => s.id === item.id)) draft.pending.push(item);
    });
    if (!valid(actor)) return;
    if (!manual) active = null;
    local = saved.pending;
    message = action === 'discard' ? 'Exercise discarded.' : 'Saved on this device. Sync pending.';
    void synchronize();
  }).finally(() => { busy = false; notify(); });
}

window.addEventListener('furgo-exercise-owner-change', () => bindAccount('', []));
window.addEventListener('online', synchronize);
window.addEventListener('pagehide', () => update('interrupt'));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) update('interrupt');
  else {
    void keepAwake(generation);
    void synchronize();
  }
});
window.addEventListener('beforeunload', event => {
  if (active?.phase === 'recording') {
    event.preventDefault();
    event.returnValue = true;
  }
});
setInterval(() => { if (local.length && !document.hidden) void synchronize(); }, 60000);
