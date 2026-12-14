const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../../js/pages/pet-care-pages.js'), 'utf8')
  .replace(/^import .*;\n/gm, '').replace(/^export /gm, '');
const pet = { id: '11111111-1111-4111-8111-111111111111', name: 'Coal', weight: '8.25', petDataVersion: 'version' };
const context = vm.createContext({
  loadPetProfiles: () => [pet], loadPetRecords: () => [], petWeightHistory: () => [],
  malaysiaPetDate: () => '2026-12-10', loadPetReminders: () => ({}),
  petServiceReminders: () => [], healthRecordsForPet: () => [], outstandingDue: () => true,
  formatPetDate: (value) => value, bottomNavigation: () => '',
  escapeHTML: (value) => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;'),
  encodeURIComponent, console,
});
vm.runInContext(source, context);
const weight = vm.runInContext(`petWeightPage('${pet.id}')`, context);
assert.match(weight, /Current Weight/);
assert.match(weight, /value="8\.25"/);
assert.match(weight, /Weight Check-in Reminder/);
assert.match(weight, /<option value="90">90 days<\/option>/);
assert.match(weight, /Save Changes/);
const reminder = vm.runInContext(`petReminderPage('${pet.id}')`, context);
assert.match(reminder, new RegExp(`#pet-weight\\?id=${pet.id}`));
assert.match(reminder, /Weight Check-in Settings/);
console.log('WP05.7 weight page and reminder entry markup: pass');
