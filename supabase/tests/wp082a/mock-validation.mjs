import test from 'node:test';
import assert from 'node:assert/strict';
import { MODELS, responsesProvider, boundedPrompt } from '/Users/CKdesign/.codex/worktrees/furgo-ai/Furgo Web App/supabase/functions/_shared/furgo-ai-provider.ts';
import { energyUnits } from '/Users/CKdesign/.codex/worktrees/furgo-ai/Furgo Web App/supabase/functions/_shared/furgo-ai-engine.ts';
import { imageCapability } from '/Users/CKdesign/.codex/worktrees/furgo-ai/Furgo Web App/supabase/functions/_shared/furgo-ai-image-tokens.ts';
globalThis.fetch=()=>{throw new Error('External network forbidden in local model validation');};
for(const mode of ['instant','think'])test(`${mode}: synthetic identity/API/reasoning/stream/usage/budget contract`,async()=>{
 let calls=0;const events=[];
 const fake=async(_url,options)=>{calls++;const body=JSON.parse(options.body);assert.equal(body.model,MODELS[mode].model);assert.equal(body.reasoning.effort,MODELS[mode].effort);assert.equal(body.max_output_tokens,MODELS[mode].max);assert.equal(body.stream,true);assert.equal(body.store,false);const frames=[{type:'response.output_text.delta',delta:'Synthetic'},{type:'response.output_text.delta',delta:' reply'},{type:'response.completed',response:{usage:{input_tokens:1000,input_tokens_details:{cached_tokens:200},output_tokens:100}}}];return new Response(frames.map(x=>'data: '+JSON.stringify(x)+'\n\n').join(''));};
 const provider=responsesProvider('local-synthetic-only',fake);
 for await(const e of provider.execute(mode,boundedPrompt('Synthetic system','Hello',{},[]),MODELS[mode].max))events.push(e);
 assert.equal(calls,1);assert.equal(events.filter(x=>x.type==='text').map(x=>x.text).join(''),'Synthetic reply');assert.deepEqual(events.at(-1).usage,{input:1000,cached:200,output:100});
 await assert.rejects(async()=>{for await(const _ of provider.execute(mode,boundedPrompt('s','m',{},[]),MODELS[mode].max+1)){}},/invalid_budget/);assert.equal(calls,1);
});
test('declared new model never falls back into provider execution',async()=>{let calls=0;const p=responsesProvider('local-synthetic-only',async()=>{calls++;throw Error('unexpected');});await assert.rejects(async()=>{for await(const _ of p.execute('unvalidated','{}',400)){}},/invalid_budget/);assert.equal(calls,0);});
test('pricing remains eight-decimal fixed point and service-specific',()=>{const price={input:'0.10',cached:'0.01',output:'0.50',fx:'4.5',multiplier:'1.25',energyPerMyr:'10000',buffer:'1.05'};const usage={input:1000,cached:200,output:100};assert.equal(energyUnits(price,usage),742500000n);assert.equal(energyUnits({...price,multiplier:'1.50'},usage),891000000n);});
test('all known and replacement image capabilities remain ineligible',()=>{for(const id of ['gpt-6-luna','gpt-6.1-terra','gpt-local-browser'])assert.equal(imageCapability(id).eligible,false);});
