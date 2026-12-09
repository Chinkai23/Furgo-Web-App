const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.resolve(__dirname,'../..');
const helper=fs.readFileSync(path.join(root,'js/pages/pet-health-data.js'),'utf8').replace(/^export /gm,'');
const full=fs.readFileSync(path.join(root,'js/pages/pet-health-records.js'),'utf8');
const scan=full.slice(full.indexOf('let lastReminderScan ='),full.indexOf('function yearOptions(')).replace(/^export /gm,'');
const rows=[
 {id:'vaccination',pet_id:'pet',care_type:'vaccination',next_due_on:'2026-12-09',due_state:'outstanding',reminder_days:[0]},
 {id:'dental',pet_id:'pet',care_type:'dental',next_due_on:'2026-12-16',due_state:'outstanding',reminder_days:[7]},
 {id:'closed',pet_id:'pet',care_type:'checkup',next_due_on:'2026-12-09',due_state:'resolved',reminder_days:[0]},
 {id:'bad',pet_id:'pet',care_type:'vaccination',next_due_on:'0008-07-05',due_state:'outstanding',reminder_days:[0]},
];
function fixture(deliver){
 const context={malaysiaPetDate:()=> '2026-12-09',Date,labelFor:record=>record.care_type,createPetReminderInboxNotification:deliver};
 vm.runInNewContext(helper+'\n'+scan+'\nthis.scan=scanHealthRecordReminders;',context);
 const supabase={auth:{getUser:async()=>({data:{user:{id:'owner'}}})},from:()=>({select:()=>({in:async()=>({data:rows,error:null})})})};
 return {scan:ids=>context.scan(supabase,ids)};
}
test('all care types use stable reminder keys, skip invalid and resolved dates, and avoid repeat scans',async()=>{
 const calls=[];const runner=fixture(async(_title,_message,key)=>{calls.push(key);return true});
 await runner.scan(['pet']);await runner.scan(['pet']);
 assert.equal(calls.length,2);assert.ok(calls.some(key=>key.includes('vaccination')));assert.ok(calls.some(key=>key.includes('dental')));
 assert.ok(calls.every(key=>!key.includes('closed')&&!key.includes('bad')));
});
test('a failed inbox write is retried and the same key can be deduplicated across devices',async()=>{
 const calls=[],unique=new Set();let fail=true;
 const deliver=async(_title,_message,key)=>{calls.push(key);if(fail){fail=false;return false}unique.add(key);return true};
 const one=fixture(deliver);await one.scan(['pet']);await one.scan(['pet']);
 const two=fixture(deliver);await two.scan(['pet']);
 assert.equal(unique.size,2);assert.ok(calls.length>unique.size);
});
