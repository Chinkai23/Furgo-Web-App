// Run with node. Synthetic browser boundaries only, no network or customer data.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = file => fs.readFileSync(path.join(__dirname, '../../js/pages/', file + '.js'), 'utf8')
  .replace(/^import .*;$/gm, '').replace(/^export /gm, '');
const records = new Map();
let user = 'a';
let time = Date.parse('2026-12-30T15:59:55Z');
let onFix;
let cleared = 0;
let released = 0;
const writes = [];
const confirmed = new Map();
const window = new EventTarget();
const document = new EventTarget();
const context = vm.createContext({
  window, document, Event, Intl, crypto, structuredClone,
  Date: class extends Date { static now() { return time; } },
  navigator: { onLine: false,
    wakeLock: { request: async () => Object.assign(new EventTarget(), { async release() { released++; } }) },
    geolocation: { watchPosition(cb) { onFix = cb; return 0; }, clearWatch() { cleared++; } },
  },
  setInterval() { return 1; }, clearInterval() {}, setTimeout,
  currentCloudUserId: () => user,
  supabase: { auth: { getUser: async () => ({ data: { user: { id: user } } }) },
    async rpc(name, args) {
      assert.equal(args.p_actor, user);
      if (name === 'read_pet_exercises') return { data: [...confirmed.values()] };
      assert.equal(name,'finish_pet_exercise');
      writes.push(args.p_id);
      confirmed.set(args.p_id,{ id: args.p_id, pet: args.p_pet });
      if (writes.length === 1) throw Error('Lost response');
      return { data: args.p_id };
    } },
});
const care = source('pet-care-data');
vm.runInContext(care.slice(care.indexOf('const malaysiaDateFormat'), care.indexOf('function petWeightHistory')) +
  source('exercise-store') + '\n' + source('exercise-controller') +
  `\ntransaction = async (actor, change) => {
    const row = structuredClone(records.get(actor) || { active: null, pending: [] });
    if (change) { change(row); records.set(actor,structuredClone(row)); }
    return row;
  };
  this.api = { bindAccount, control, sessions, synchronize, acceptFix, formatDistance, mergeDays, malaysiaPetDate,
    active: () => active, drain: () => queued };`, Object.assign(context, {records}));
const api = context.api;
const drain = async () => { await api.drain(); await new Promise(resolve => setImmediate(resolve)); };
function fix(lat, accuracy=4) {
  return { timestamp: time, coords: { latitude: lat, longitude: 101, accuracy } };
}
(async () => {
  assert.equal(api.formatDistance(999.99),'999 m');
  assert.equal(api.formatDistance(1000),'1.00 km');
  assert.equal(api.formatDistance(0),'0 m');
  assert.notEqual(api.formatDistance(null),api.formatDistance(0));
  api.bindAccount('a',['pet']);
  await drain();
  await api.control('start','pet');
  const id = api.active().id;
  onFix(fix(3));
  await drain();
  time += 2000;
  onFix(fix(3.00005));
  await drain();
  assert.ok(api.active().meters > 5 && api.active().meters < 6);
  api.bindAccount('a',['pet']);
  await drain();
  assert.equal(cleared,0);
  await api.control('pause','pet');
  assert.equal(cleared,1);
  assert.equal(released,1);
  time += 60000;
  await api.control('resume','pet');
  time += 1000;
  onFix(fix(4));
  await drain();
  assert.equal(api.active().segments.length,2);
  assert.ok(api.active().meters < 6);
  document.hidden = true;
  document.dispatchEvent(new Event('visibilitychange'));
  await drain();
  document.hidden = false;
  time += 600000;
  window.dispatchEvent(new Event('furgo-exercise-owner-change'));
  user = 'b';
  api.bindAccount(user,['pet']);
  await drain();
  assert.equal(api.active(),null);
  assert.equal(api.sessions('pet').length,0);
  user = 'a';
  api.bindAccount(user,['pet']);
  await drain();
  assert.equal(api.active().id,id);
  assert.equal(api.active().phase,'interrupted');
  await Promise.all([api.control('finish','pet'),api.control('finish','pet')]);
  const row = api.sessions('pet')[0];
  assert.equal(row.id,id);
  assert.equal(row.seconds,3);
  assert.equal(row.day,'2026-12-31');
  assert.equal(records.get(user).pending.length,1);
  context.navigator.onLine = true;
  await api.synchronize();
  assert.equal(records.get(user).pending.length,1);
  await api.synchronize();
  assert.deepEqual(writes,[id,id]);
  assert.equal(api.sessions('pet').length,1);
  assert.equal(records.get(user).pending.length,0);
  context.navigator.onLine = false;
  await api.control('start','pet');
  time += 2000;
  onFix(fix(2,100));
  await drain();
  await api.control('finish','pet');
  const noGps = records.get(user).pending[0];
  assert.equal(noGps.seconds,2);
  assert.equal(noGps.meters,null);
  assert.equal(noGps.segments.length,0);
  const legacy = [{date:'2026-12-31',exerciseKm:'1.20',exerciseSessions:[
    {durationSeconds:30, distanceKm:1.199, startedAt:'2026-12-30T15:59:45Z',route:[[1,2]]}]}];
  const before = JSON.stringify(legacy);
  const days = api.mergeDays(legacy,[row,row,noGps],api.malaysiaPetDate);
  assert.equal(days.length,1);
  assert.equal(days[0].seconds,35);
  assert.equal(days[0].meters,1200+row.meters);
  assert.equal(days[0].sessions.length,3);
  assert.equal(JSON.stringify(legacy),before);
  const manual = { id:crypto.randomUUID(), pet:'pet', source:'manual', meters:400, seconds:null,
    end:Date.parse('2026-12-30T15:59:00Z'), segments:[], notes:'Synthetic manual entry' };
  await api.control('manual','pet',manual);
  assert.equal(api.sessions('pet').find(s => s.id === manual.id).day,'2026-12-30');
  assert.equal(api.sessions('pet').find(s => s.id === manual.id).seconds,null);
  await api.control('start','unowned');
  assert.equal(api.active(),null);
  await api.control('start','pet');
  time += 1000;
  onFix(fix(3.4));
  await drain();
  time += 1000;
  onFix(fix(3.8));
  await drain();
  assert.equal(api.active().meters,0);
  assert.equal(api.active().segments[0].length,1);
  time += 60000;
  await api.control('pause','pet');
  assert.equal(api.active().ms,2000);
  await api.control('discard','pet');
  assert.equal(api.active(),null);
  assert.equal(records.get(user).pending.length,2);
  await api.control('start','pet');
  const other = records.get(user).active;
  other.tab = 'different-tab';
  other.revision++;
  await api.control('discard','pet');
  assert.equal(records.get(user).active.id,other.id);
  assert.equal(api.active().phase,'interrupted');
  assert.equal(api.sessions('another-pet').length,0);
  console.log('Exercise lifecycle, GPS, units, identity, recovery, lost ACK, retries and history passed');
})().catch(error => { console.error(error); process.exitCode = 1; });
