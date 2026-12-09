const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../../js/pages/pet-health-data.js'), 'utf8')
  .replace(/^export /gm, '') + '\nthis.api={validHealthDate,outstandingDue,earliestOutstandingDue,healthRecordsForPet,hasVaccinationDocument,healthBackendCompatibilityIssue,loadPetHealthData,clearPetHealthData};';
function fixture() { const context = {}; vm.runInNewContext(source, context); return context.api; }
const record = (date, state = 'outstanding', type = 'vaccination') => ({care_type:type,next_due_on:date,due_state:state});
test('Health due dates keep independent outstanding schedules, including overdue dates', () => {
  const api = fixture();
  assert.equal(api.earliestOutstandingDue([
    record('2028-01-01'), record('2026-01-01'), record('2025-06-01','resolved'),
    record('2025-05-01','superseded'), record('2025-04-01','cancelled'),
    record('0008-07-05'), record(''), record('2024-01-01','outstanding','dental')
  ], 'vaccination'), '2026-01-01');
  assert.equal(api.earliestOutstandingDue([record('2028-01-01'),record('2024-01-01')], 'vaccination'), '2024-01-01');
  assert.equal(api.validHealthDate('2024-02-29'), true);
  assert.equal(api.validHealthDate('2025-02-29'), false);
  assert.equal(api.validHealthDate('0008-07-05'), false);
});
test('owner switching clears Health rows and only verified private files count as cards', async () => {
  const api = fixture();
  const ownerA = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const ownerB = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  const p = '11111111-1111-1111-1111-111111111111';
  const verified = `${ownerA}/${p}/health/verified.pdf`;
  const missing = `${ownerA}/${p}/health/missing.pdf`;
  const clientA = {
    from: () => ({select: () => ({in: async () => ({data:[
      {pet_id:p,care_type:'vaccination',attachments:[{path:verified},{path:missing}]},
      {pet_id:'foreign',care_type:'vaccination',attachments:[{path:'foreign/foreign/file'}]}
    ]})})}),
    rpc: async () => ({data:[{pet_id:p,path:verified},{pet_id:p,path:`${ownerB}/${p}/wrong`}]})
  };
  await api.loadPetHealthData(clientA,ownerA,[p]);
  assert.equal(api.healthRecordsForPet(p).length,1);
  assert.equal(api.hasVaccinationDocument(p),true);
  assert.equal(api.hasVaccinationDocument('foreign'),false);
  await api.loadPetHealthData({from:()=>({select:()=>({in:async()=>({data:[]})})}),rpc:async()=>({data:[]})},ownerB,[p]);
  assert.equal(api.hasVaccinationDocument(p),false);
  assert.equal(api.healthRecordsForPet(p).length,0);
});
test('missing backend RPC reports an explicit compatibility error and leaves no Health rows', async () => {
  const api = fixture();
  const client = {
    from: () => ({select: () => ({in: async () => ({data: [{pet_id:'pet',care_type:'vaccination'}],error:null})})}),
    rpc: async () => ({data:null,error:{code:'PGRST202',message:'Could not find customer_vaccination_attachment_paths'}})
  };
  await assert.rejects(api.loadPetHealthData(client,'owner',['pet']), error => error.code === 'FURGO_HEALTH_SCHEMA_REQUIRED');
  assert.match(api.healthBackendCompatibilityIssue(), /backend update/i);
  assert.equal(api.healthRecordsForPet('pet').length, 0);
});
