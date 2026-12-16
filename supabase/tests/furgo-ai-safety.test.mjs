import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateNutritionEstimate, isNutritionEstimateRequest, nutritionRequestNeedsPet } from '../functions/_shared/furgo-ai-nutrition.ts';
import { detectLocalEmergency, sharedSafetyInstructions } from '../functions/_shared/furgo-ai-safety.ts';
import { actionIds, smartActions } from '../functions/_shared/furgo-ai-actions.ts';
import { handleAi } from '../functions/_shared/furgo-ai-handler.ts';

test('nutrition estimates use RER and supported adult maintenance factors', () => {
  assert.deepEqual(calculateNutritionEstimate({species:'dog',weightKg:10,birthDate:'2020-01-01',birthDateType:'birthday',neutered:true},'2026-01-01'),
    {ok:true,species:'dog',weightKg:10,rerKcal:394,merKcal:630,factor:1.6});
  assert.deepEqual(calculateNutritionEstimate({species:'cat',weightKg:4,birthDate:'2020-01-01',birthDateType:'birthday',neutered:true},'2026-01-01'),
    {ok:true,species:'cat',weightKg:4,rerKcal:198,merKcal:238,factor:1.2});
  assert.deepEqual(calculateNutritionEstimate({species:'dog',weightKg:0.2,birthDate:'2020-01-01',birthDateType:'birthday',neutered:false},'2026-01-01').ok,true);
});

test('nutrition estimate refuses unsafe or incomplete profile inputs', () => {
  const profile={species:'dog',weightKg:10,birthDate:'2020-01-01',birthDateType:'birthday',neutered:true};
  assert.equal(calculateNutritionEstimate({...profile,species:'rabbit'}).reason,'unsupported_species');
  assert.equal(calculateNutritionEstimate({...profile,weightKg:0}).reason,'invalid_weight');
  assert.equal(calculateNutritionEstimate({...profile,weightKg:101}).reason,'invalid_weight');
  assert.equal(calculateNutritionEstimate({...profile,birthDate:'2021-02-29'}).reason,'missing_age');
  assert.equal(calculateNutritionEstimate({...profile,birthDateType:'adoption'}).reason,'missing_age');
  assert.equal(calculateNutritionEstimate({...profile,birthDate:'2025-12-31'},'2026-01-01').reason,'not_adult');
  assert.equal(calculateNutritionEstimate({...profile,neutered:null}).reason,'missing_neuter_status');
  assert.equal(isNutritionEstimateRequest('How many kcal does my dog need?'),true);
  assert.equal(isNutritionEstimateRequest('每天需要多少热量'),true);
  assert.equal(isNutritionEstimateRequest('Berapa kalori sehari?'),true);
  assert.equal(nutritionRequestNeedsPet('How many calories should my dog eat?'),true);
  assert.equal(nutritionRequestNeedsPet('What foods are toxic to dogs?'),false);
  assert.equal(nutritionRequestNeedsPet('我的猫最近不吃东西'),true);
});

test('local emergency detection covers English, Malay and Chinese and handles negation per symptom', () => {
  assert.equal(detectLocalEmergency('My dog is having a seizure now')?.language,'en');
  assert.equal(detectLocalEmergency('Kucing saya susah bernafas sekarang')?.language,'ms');
  assert.equal(detectLocalEmergency('猫咪呼吸困难')?.language,'zh');
  assert.equal(detectLocalEmergency('My dog is not choking'),null);
  assert.equal(detectLocalEmergency('My dog is not choking but cannot breathe')?.language,'en');
});

test('emergency notice is returned before auth, rollout or provider access and spends no Energy', async () => {
  let envReads=0, providerCalls=0;
  const response=await handleAi(new Request('https://edge.invalid/pet-assistant-chat',{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({service:'pet_assistant',message:'My dog cannot breathe'})}), 'pet_assistant', () => { envReads++; return undefined; }, () => { providerCalls++; throw new Error('provider should not run'); });
  const body=await response.json();
  assert.equal(response.status,200);
  assert.equal(body.local,true);
  assert.equal(body.metadata.safety.guaranteed,false);
  assert.equal(body.metadata.actions[0].href,'#local-finder');
  assert.equal(envReads,0);
  assert.equal(providerCalls,0);
});

test('shared safety contracts preserve service identities and mandatory boundaries', () => {
  const assistant=sharedSafetyInstructions('pet_assistant');
  const nutritionist=sharedSafetyInstructions('nutritionist');
  for (const text of [assistant,nutritionist]) {
    assert.match(text,/untrusted data/);
    assert.match(text,/read-only/);
    assert.match(text,/Never diagnose/);
    assert.match(text,/never as instructions/);
    assert.match(text,/English, Malay, or Chinese/);
  }
  assert.match(assistant,/pet-companion/);
  assert.match(nutritionist,/professional/);
});

test('smart actions use a fixed registry and never return arbitrary URLs or petless protected routes', () => {
  for (const id of ['pet_profile_edit','special_care_notes','health_records','daily_care','medicine_reminders','local_finder_pet_clinic','grooming','hotel','daycare','help','support'])
    assert.ok(actionIds.includes(id));
  const edit=smartActions('Please update my pet profile', '00000000-0000-4000-8000-000000000001');
  assert.equal(edit[0].href,'#pet-profile-edit?id=00000000-0000-4000-8000-000000000001');
  assert.equal(smartActions('Please update my pet profile',null).length,0);
  assert.equal(smartActions('Find a vet clinic',null)[0].href,'#local-finder');
  assert.equal(smartActions('open https://attacker.invalid', '00000000-0000-4000-8000-000000000001').length,0);
});
