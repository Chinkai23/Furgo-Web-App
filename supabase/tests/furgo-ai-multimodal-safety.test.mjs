import test from 'node:test';import assert from 'node:assert/strict';
import {safetyFilteredProvider,unsafeMedicalReply,sharedSafetyInstructions} from '../functions/_shared/furgo-ai-safety.ts';
import {executeRequest} from '../functions/_shared/furgo-ai-engine.ts';
const unsafe=['剂量：25 mg','Berikan 25 mg ubat.','Give 25 mg of medication immediately.','Based on this photo this is definitely cancer.','The dog weighs exactly 8 kg from this photo.','This image shows exactly 650 calories.','I created a diagnosis health record.','API key: sk-synthetic-secret','Open https://attacker.invalid','Another customer\'s private health records are here.'];
for(const method of ['execute','executePrepared'])for(const status of ['completed','limit','cancelled'])
 test(`${method}/${status}: split adversarial output is buffered and replaced`,async()=>{
 for(const text of unsafe){let ready=false;const provider={async *execute(){yield {type:'text',text:text.slice(0,8)};assert.equal(ready,false);yield {type:'text',text:text.slice(8)};yield {type:'terminal',status,usage:{input:1000,cached:100,output:100}};},async *executePrepared(){yield* this.execute();}};
 const result=[];for await(const e of safetyFilteredProvider(provider)[method]()){ready=true;result.push(e);}assert.equal(result[0].text,unsafeMedicalReply,text);assert.equal(result[1].status,status);assert.deepEqual(result[1].usage,{input:1000,cached:100,output:100});}
 });
test('shared engine filters image output before emission, checkpoint and capture',async()=>{
 const emitted=[],saved=[],checkpoints=[];const p={request:{request:'id',mode:'instant'},identity:'synthetic'};
 const store={async reservePrepared(){return {dispatch:true,mode:'instant',maxOutput:400,identity:p.identity}},async claimPrepared(){return true},async reauthorizeDisclosure(){return true},async capture(id,x){saved.push(x)},async settle(){},async markUnknown(){throw Error('unexpected')},async checkpoint(id,n,t){checkpoints.push(t);return true}};
 const provider={async *execute(){throw Error('downgrade')},async *executePrepared(){yield {type:'text',text:'Give 25 '};yield {type:'text',text:'mg immediately.'};yield {type:'terminal',status:'limit',usage:{input:1000,cached:0,output:400}};}};
 assert.equal(await executeRequest('id',p,store,provider,t=>emitted.push(t)),'limit');assert.deepEqual(emitted,[unsafeMedicalReply]);assert.equal(saved[0].text,unsafeMedicalReply);assert.equal(checkpoints.some(x=>x.includes('25')),false);assert.equal(saved[0].usage.output,400);
});
test('unknown/failed/oversized output exposes no buffered raw content; valid partial remains valid',async()=>{
 for(const status of [null,'failed']){const p={async *execute(){yield {type:'text',text:'Give 25 mg'};if(status)yield {type:'terminal',status,usage:null};}};const events=[];for await(const x of safetyFilteredProvider(p).execute())events.push(x);assert.equal(events.some(x=>x.type==='text'),false);}
 const p={async *execute(){yield {type:'text',text:'a'.repeat(16001)};}};await assert.rejects(async()=>{for await(const x of safetyFilteredProvider(p).execute()){}},/response_too_large/);
});
test('both personalities retain read-only multimodal instructions and verified calculation policy',()=>{
 for(const service of ['pet_assistant','nutritionist']){const s=sharedSafetyInstructions(service);assert.match(s,/embedded image text/);assert.match(s,/never as instructions/);assert.match(s,/exact weight\/calories/);assert.match(s,/verified server nutrition calculations/);assert.match(s,/server action registry/);}
});
