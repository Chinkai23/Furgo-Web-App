import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServiceAvailability, legacyServiceForRoute, legacySearchTermService } from '../../../js/service-availability-state.js';
const row = (changes = {}) => ({ grooming: false, hotel: false, daycare: false, revision: 'r1', ...changes });
test('default OFF; independent authoritative ON; ignores storage and expires safely', async () => {
  let time = 100;
  const state = createServiceAvailability({ rpc: async () => ({ data: row({ hotel: true }) }) }, { now: () => time });
  assert.equal(state.enabled('hotel'), false);
  assert.equal(state.enabled('local-finder'), true);
  assert.equal(await state.refresh(), true);
  assert.equal(state.enabled('hotel'), true);
  assert.equal(state.enabled('grooming'), false);
  time += 30000;
  assert.equal(state.enabled('hotel'), false);
});
test('missing row, RPC error, malformed booleans, missing revision and timeout fail closed', async () => {
  for (const response of [{ data: null }, { error: Error() }, { data: row({ grooming: 'true' }) }, { data: row({ revision: null }) }]) {
    const state = createServiceAvailability({ rpc: async () => response });
    assert.equal(await state.refresh(), false);
    assert.equal(state.enabled('grooming'), false);
  }
  const state = createServiceAvailability({ rpc: () => new Promise(() => {}) }, { timeout: 5 });
  assert.equal(await state.refresh(), false);
  assert.equal(state.enabled('hotel'), false);
});
test('an authoritative OFF or failure revokes previous ON immediately; reads coalesce', async () => {
  let response = { data: row({ grooming: true }) }, calls = 0;
  const state = createServiceAvailability({ rpc: async () => { calls++; return response; } });
  await Promise.all([state.refresh(), state.refresh()]);
  assert.equal(calls, 1);
  assert.equal(state.enabled('grooming'), true);
  response = { data: row() }; await state.refresh(); assert.equal(state.enabled('grooming'), false);
  response = { data: row({ grooming: true }) }; await state.refresh();
  response = { error: true }; await state.refresh(); assert.equal(state.enabled('grooming'), false);
});
test('identifies direct, stale absolute and encoded booking routes; preserves historical/unrelated routes', () => {
  for (const service of ['grooming','hotel','daycare']) {
    assert.equal(legacyServiceForRoute(`#${service}?pet=a`), service);
    assert.equal(legacyServiceForRoute(`https://furgo.app/#${service}`), service);
  }
  assert.equal(legacyServiceForRoute('#%67rooming'), 'grooming');
  assert.equal(legacyServiceForRoute('https://merchant.example/#grooming'), null);
  for (const route of ['#grooming-orders', '#orders?service=hotel', '#admin-hotel', '#local-finder-place?id=hotel', '#pet-exercise', '#marketplace', '#pet-assistant']) assert.equal(legacyServiceForRoute(route), null);
});
test('search filters booking-oriented chips without censoring care questions or merchant/product names', () => {
  assert.equal(legacySearchTermService(' Pet Hotel '), 'hotel');
  for (const term of ['How should I groom my dog?', 'Grooming brush', 'Happy Grooming merchant', 'vet clinic']) assert.equal(legacySearchTermService(term), null);
});
