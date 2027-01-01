import { loadLeaflet } from '../leaflet-loader.js';
import { escapeHTML } from '../shared.js';
import { currentCloudUserId } from '../app-data-sync.js';
import { loadPetRecords, malaysiaPetDate, petRecordsCloudKey } from './pet-care-data.js';
import { active, awake, bindAccount, busy, control, message, sessions, synchronize } from './exercise-controller.js';
import { duration, formatDistance, mergeDays } from './exercise-store.js';

export function exerciseDays(pet) {
  const records = loadPetRecords(pet);
  let owned = false;
  try {
    const doc = JSON.parse(localStorage.getItem(petRecordsCloudKey) || '{}');
    owned = !!currentCloudUserId() && Object.hasOwn(doc, pet) && Array.isArray(doc[pet]);
  } catch { /* Browser-only routes have no verified account binding. */ }
  const days = mergeDays(records, sessions(String(pet)), malaysiaPetDate);
  if (!owned) for (const day of days) {
    day.notes = '';
    for (const session of day.sessions) if (session.source === 'legacy') session.segments = [];
  }
  return days;
}

function routeGraphic(segments) {
  const paths = [];
  for (const segment of segments || []) {
    if (!Array.isArray(segment)) continue;
    let line = [];
    for (const point of segment) {
      if (!Array.isArray(point) || !Number.isFinite(point[0]) || !Number.isFinite(point[1]) ||
          Math.abs(point[0]) > 90 || Math.abs(point[1]) > 180) {
        line = [];
        continue;
      }
      if (!line.length) paths.push(line);
      line.push(point);
    }
  }
  const points = paths.flat();
  if (points.length > 4096) return '';
  if (!points.length) return '';
  const lat = points.map(p => p[0]);
  const scale = Math.cos(lat[0] * Math.PI / 180);
  const lon = points.map(p => p[1] * scale);
  const x = Math.min(...lon), y = Math.max(...lat);
  const factor = Math.min(280 / (Math.max(...lon) - x), 150 / (y - Math.min(...lat)), 1000000);
  const project = p => [10 + (p[1] * scale - x) * factor, 10 + (y - p[0]) * factor];
  const [cx, cy] = project(points.at(-1));
  return `<svg viewBox="0 0 300 170" role="img" aria-label="Recorded route with last position" class="exercise-path">
    ${paths.map(line => `<polyline points="${line.map(project).join(' ')}" fill="none" stroke="#ed6900" stroke-width="3"/>`).join('')}
    <circle cx="${cx}" cy="${cy}" r="5" fill="#352f2b"/></svg>`;
}

function history(pet) {
  return exerciseDays(pet).map(day => `<details class="exercise-day" data-day="${escapeHTML(day.day)}">
    <summary>${escapeHTML(day.day)} · ${formatDistance(day.meters)} · ${duration(day.seconds || null)} · ${day.sessions.length} sessions</summary>
    ${day.notes ? `<p>${escapeHTML(day.notes)}</p>` : ''}
    ${day.sessions.map(s => `<article>
      <strong>${s.source === 'manual' ? 'Manual' : s.source === 'legacy' ? 'Historical' : 'Tracked'}</strong>
      ${s.end ? escapeHTML(new Date(s.end).toLocaleTimeString('en-GB', { timeZone: 'Asia/Kuala_Lumpur' })) : ''}
      · ${duration(s.seconds)} · ${formatDistance(s.meters)}${s.pending ? ' · Pending sync' : ''}
      ${s.notes ? `<p>${escapeHTML(s.notes)}</p>` : ''}
      ${routeGraphic(s.segments)}
    </article>`).join('')}
  </details>`).join('') || '<p class="pet-data-empty">No exercise history recorded.</p>';
}

export function exerciseMarkup(pet) {
  return `<section class="pet-exercise-tracker" data-exercise-tracker data-pet-id="${escapeHTML(pet)}">
    <style>
      .exercise-controls { display:flex; flex-wrap:wrap; gap:8px; }
      .exercise-controls button { flex:1 1 auto; min-height:46px; }
      .exercise-controls [data-command="discard"] { background:transparent; color:#993b12; }
      .exercise-day, [data-manual] { padding:14px 4px; border-top:1px solid #efe1d8; overflow-wrap:anywhere; }
      .exercise-day summary, [data-manual] summary { cursor:pointer; font-weight:700; }
      .exercise-day article, [data-manual] form { margin-top:12px; }
      .exercise-path { width:100%; max-height:270px; background:#fff7f1; border-radius:16px; }
      [data-map]:empty { min-height:0; }
      [data-map]:not(.leaflet-container) { display:grid; place-items:center; padding:12px; min-height:180px; }
    </style>
    <div class="pet-exercise-summary"><strong data-distance>0 m</strong><span>Time <b data-time>00:00</b></span></div>
    <div class="pet-exercise-map" data-map></div>
    <div class="exercise-controls" data-actions></div>
    <p class="pet-exercise-status" role="status" data-signal></p>
    <p class="pet-exercise-status">Keep this page visible. Locking the screen or switching apps can interrupt GPS. Saved routes can reveal your location.</p>
    <div data-sync role="status"></div>
    <details data-manual><summary>Add Manual Exercise</summary>
      <form class="pet-care-form">
        <label>Completed in Malaysia<input type="datetime-local" name="ended" required min="2000-01-01T08:00"></label>
        <label>Distance (optional)<input type="number" name="distance" min="0" step="any"></label>
        <label>Unit<select name="unit"><option value="1000">km</option><option value="1">m</option></select></label>
        <label>Minutes (optional)<input type="number" name="minutes" min="1" max="1440" step="1"></label>
        <label>Notes<input name="notes" maxlength="240"></label>
        <p role="status"></p><button class="button button-primary">Save Manual Exercise</button>
      </form>
    </details>
  </section>`;
}

let map;
let route;
let marker;
let panel;
let activePet;
function draw(walk) {
  const area = panel.querySelector('[data-map]');
  if (!walk?.segments.length) {
    if (map) { map.remove(); map = null; }
    area.textContent = walk ? 'Waiting for location…' : 'Start Exercise to record your route.';
    return;
  }
  if (!window.L || navigator.onLine === false) {
    if (map) { map.remove(); map = null; }
    area.innerHTML = routeGraphic(walk.segments);

    return;
  }
  const lines = walk.segments.map(line => line.map(p => p.slice(0,2)));
  const point = lines.at(-1).at(-1);
  if (!map) {
    area.replaceChildren();
    map = window.L.map(area).setView(point, 16);
    window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
    }).addTo(map);
    route = window.L.polyline([], { color: '#fe7801' }).addTo(map);
    marker = window.L.circleMarker(point, { radius: 7 }).addTo(map);
  }
  route.setLatLngs(lines);
  marker.setLatLng(point);
  if (!map.getBounds().contains(point)) map.panTo(point);
}

function paint() {
  if (!panel?.isConnected) return;
  const walk = active?.pet === activePet ? active : null;
  panel.querySelector('[data-distance]').textContent = walk ? formatDistance(walk.meters) : '0 m';
  panel.querySelector('[data-time]').textContent = duration(walk ? walk.ms / 1000 : 0);
  const signal = !walk ? '' : walk.phase === 'recording'
    ? [walk.weak || !walk.anchor ? 'Waiting for accurate GPS. Time is recording.' : 'Recording',
        awake() ? 'Screen awake' : 'Screen may lock'].join(' · ')
    : walk.phase === 'paused' ? 'Paused' : 'Interrupted. Recover through the last checkpoint.';
  panel.querySelector('[data-signal]').textContent = signal;
  try { draw(walk); } catch { panel.querySelector('[data-map]').textContent = 'Map unavailable'; }
}

function refresh() {
  const today = malaysiaPetDate();
  document.querySelector('[data-exercise-return]')?.remove();
  if (active && !panel?.isConnected && currentCloudUserId()) {
    const link = document.createElement('a');
    link.dataset.exerciseReturn = '';
    link.className = 'button button-primary';
    link.style.cssText = 'position:fixed;right:16px;bottom:calc(90px + env(safe-area-inset-bottom));z-index:900';
    link.href = '#pet-exercise?id=' + encodeURIComponent(active.pet);
    link.textContent = active.phase === 'recording' ? 'Return to Exercise' : 'Recover Exercise';
    document.querySelector('main.pet-care-page, main.home-page, main.pet-profile-page')?.append(link);
  }
  document.querySelectorAll('[data-walk-today]').forEach(node => {
    const day = exerciseDays(node.dataset.walkToday).find(d => d.day === today);
    node.textContent = node.hasAttribute('data-minutes') ? Math.round((day?.seconds || 0) / 60)
      : day ? formatDistance(day.meters) + ' · ' + duration(day.seconds || null) : '0 m · 00:00';
  });
  const list = document.querySelector('[data-walk-history]');
  if (list) {
    const open = new Set([...list.querySelectorAll('details[open]')].map(row => row.dataset.day));
    list.innerHTML = history(list.dataset.walkHistory);
    for (const row of list.querySelectorAll('details')) row.open = open.has(row.dataset.day);
  }
  if (!panel?.isConnected) return;
  if (map && !active) { map.remove(); map = null; }
  const commands = panel.querySelector('[data-actions]');
  const button = (key,label) => `<button type="button" class="button button-primary" data-command="${key}" ${busy ? 'disabled' : ''}>${label}</button>`;
  if (active && active.pet !== activePet) {
    commands.innerHTML = `<a href="#pet-exercise?id=${encodeURIComponent(active.pet)}">Return to your other exercise</a>`;
  } else if (active) {
    commands.innerHTML = (active.phase === 'recording' ? button('pause','Pause') : button('resume','Resume Exercise')) +
      button('finish','Finish &amp; Save') + button('discard','Discard Exercise');
  } else commands.innerHTML = button('start','Start Exercise');
  panel.querySelector('[data-manual]').hidden = active?.phase === 'recording';
  const pending = sessions(activePet).filter(s => s.pending).length;
  const sync = panel.querySelector('[data-sync]');
  sync.textContent = message;
  if (pending) sync.insertAdjacentHTML('beforeend', ` <span>${pending} pending</span> ${button('retry','Retry')}`);
  paint();
}

export function setupExercise(profiles) {
  map?.remove();
  map = null;
  panel = document.querySelector('[data-exercise-tracker]');
  activePet = panel?.dataset.petId;
  const actor = currentCloudUserId();
  if (!actor) {
    bindAccount('', []);
    return;
  }
  bindAccount(actor, profiles.map(p => p.id));
  refresh();
  if (!panel) return;
  const root = panel;
  if (navigator.onLine !== false) void loadLeaflet().then(() => { if (root.isConnected && panel === root) paint(); }).catch(() => {});
  const pet = activePet;
  root.addEventListener('click', event => {
    const action = event.target.closest('[data-command]')?.dataset.command;
    if (!action || actor !== currentCloudUserId() || !root.isConnected) return;
    if (action === 'retry') return void synchronize();
    if (action === 'discard' && !confirm('Discard this exercise and its route?')) return;
    void control(action, pet);
  });
  const manual = root.querySelector('[data-manual]');
  const form = manual.querySelector('form');
  manual.ontoggle = () => {
    if (!manual.open) return;
    const now = new Date(Date.now() + 28800000).toISOString().slice(0,16);
    form.elements.ended.max = now;
    form.elements.ended.value ||= now;
  };
  form.onsubmit = async event => {
    event.preventDefault();
    if (busy || actor !== currentCloudUserId() || !root.isConnected) return;
    const fields = form.elements;
    const meters = fields.distance.value === '' ? null : Number(fields.distance.value) * Number(fields.unit.value);
    const seconds = Number(fields.minutes.value) * 60 || null;
    const end = Date.parse(fields.ended.value + '+08:00');
    if ((meters === null && !seconds) || (meters !== null && (!Number.isFinite(meters) || meters < 0 || meters > 200000)) ||
        !Number.isFinite(end) || end < Date.parse('2000-01-01T00:00:00Z') || end > Date.now()) {
      form.querySelector('p').textContent = 'Enter duration or distance up to 200 km and check the completion time.';
      return;
    }
    const item = { pet, id: crypto.randomUUID(), source: 'manual', meters, seconds, end,
      notes: fields.notes.value.trim(), segments: [] };
    await control('manual', pet, item);
    if (root.isConnected && actor === currentCloudUserId() && sessions(pet).some(row => row.id === item.id)) {
      form.reset();
      manual.open = false;
    }
  };
}

window.addEventListener('exercise-update', refresh);
window.addEventListener('exercise-tick', paint);
window.addEventListener('furgo-exercise-owner-change', () => {
  map?.remove();
  map = null;
  document.querySelector('[data-exercise-return]')?.remove();
  panel?.querySelector('[data-map]')?.replaceChildren();
  document.querySelector('[data-walk-history]')?.replaceChildren();
});

// A map that first opened offline can upgrade its SVG fallback on reconnection.
window.addEventListener('online', () => {
  const root = panel;
  if (!root?.isConnected) return;
  void loadLeaflet().then(() => { if (panel === root && root.isConnected) paint(); }).catch(() => {});
});
