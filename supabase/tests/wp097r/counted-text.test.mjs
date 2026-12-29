import test from 'node:test';
import assert from 'node:assert/strict';
import {responsesProvider,prepareText,boundedPrompt,MODELS,standardTextCostBound} from '../../functions/_shared/furgo-ai-provider.ts';
import {executeRequest,energyUnits} from '../../functions/_shared/furgo-ai-engine.ts';
import {executionStore} from '../../functions/_shared/furgo-ai-execution-store.ts';
import {handleAi} from '../../functions/_shared/furgo-ai-handler.ts';
const prompt=boundedPrompt('Existing safety instructions','Explain ordinary pet play',{pet:{name:'Synthetic',id:'owned'}},['prior conversation']);
const reply=(mode='instant',count=40)=>({model:MODELS[mode].model,service_tier:'default',reasoning:{effort:MODELS[mode].effort},prompt_cache_options:{mode:'explicit',ttl:'30m'},usage:{input_tokens:count,input_tokens_details:{cached_tokens:0,cache_write_tokens:0},output_tokens:20,total_tokens:count+20}});
const wire=(r,text='General pet care information.')=>new Response('data: '+JSON.stringify({type:'response.output_text.delta',delta:text})+'\n\n'+'data: '+JSON.stringify({type:'response.completed',response:r})+'\n\n');
function transport(mode='instant',count=40,mutate=x=>x){const calls=[];return {calls,fetch:async(url,opt)=>{calls.push({url,body:JSON.parse(opt.body)});if(url.endsWith('/input_tokens'))return Response.json({object:'response.input_tokens',input_tokens:count});return wire(mutate(reply(mode,count)));}};}
for(const mode of ['instant','think'])test(`${mode}: immutable canonical fields match across supported endpoint projections`,async()=>{
 const tr=transport(mode),p=responsesProvider('synthetic',tr.fetch),input=await p.prepareText(mode,prompt);assert.ok(Object.isFrozen(input));assert.match(input.identity,/^[0-9a-f]{64}$/);
 assert.throws(()=>{input.countBody='changed';});assert.equal(await p.countText(input),40);
 const events=[];for await(const e of p.executeCounted(input,MODELS[mode].max))events.push(e);
 const c=tr.calls[0].body,g=tr.calls[1].body;for(const key of ['model','reasoning','instructions','input'])assert.deepEqual(c[key],g[key]);
 assert.equal(c.model,MODELS[mode].model);assert.equal(c.reasoning.effort,MODELS[mode].effort);assert.deepEqual(Object.keys(c),['model','reasoning','instructions','input']);
 for(const key of ['max_output_tokens','service_tier','prompt_cache_options','store','stream'])assert.ok(!Object.hasOwn(c,key));
 assert.equal(g.service_tier,'default');assert.deepEqual(g.prompt_cache_options,{mode:'explicit',ttl:'30m'});assert.equal(g.max_output_tokens,MODELS[mode].max);assert.equal(g.store,false);assert.equal(g.stream,true);assert.deepEqual(JSON.parse(c.input[0].content).history,['prior conversation']);
 assert.deepEqual(events.at(-1).usage,{input:40,cached:0,output:20});
 await assert.rejects(p.countText(input),/count_already_attempted/);await assert.rejects(async()=>{for await(const _ of p.executeCounted(input,400)){};},/qualified_count_required/);assert.equal(tr.calls.length,2);
});
test('no generation before a valid count, no cross-provider proof, no legacy estimate dispatch',async()=>{
 const a=transport(),p=responsesProvider('synthetic',a.fetch),q=responsesProvider('synthetic',a.fetch),input=await p.prepareText('instant',prompt);
 await assert.rejects(async()=>{for await(const _ of p.executeCounted(input,128)){};});await assert.rejects(async()=>{for await(const _ of p.execute('instant',prompt,128)){};});
 await p.countText(input);await assert.rejects(async()=>{for await(const _ of q.executeCounted(input,128)){};});assert.equal(a.calls.length,1);
});
for(const n of [undefined,null,'40',0,-1,1.1,4001,NaN])test(`invalid count ${String(n)}: no generation or automatic retry`,async()=>{
 let calls=0;const p=responsesProvider('synthetic',async()=>{calls++;return Response.json({object:'response.input_tokens',input_tokens:n});}),input=await p.prepareText('instant',prompt);
 await assert.rejects(p.countText(input));await assert.rejects(p.countText(input));await assert.rejects(async()=>{for await(const _ of p.executeCounted(input,128)){};});assert.equal(calls,1);
});
for(const status of [400,401,403,429,500])test(`count HTTP ${status}: one failed attempt, no generation`,async()=>{
 let calls=0;const p=responsesProvider('synthetic',async()=>{calls++;return new Response('{}',{status});}),i=await p.prepareText('instant',prompt);await assert.rejects(p.countText(i),/count_unavailable/);await assert.rejects(p.countText(i));assert.equal(calls,1);
});
test('count network uncertainty cannot be retried',async()=>{let calls=0;const p=responsesProvider('synthetic',async()=>{calls++;throw Error('timeout');}),i=await p.prepareText('instant',prompt);await assert.rejects(p.countText(i));await assert.rejects(p.countText(i));assert.equal(calls,1);});
test('qualified 4000 count accepted even when UTF8 envelope exceeds 4000 bytes',async()=>{
 const prompt=boundedPrompt('system','General care',{notes:'x'.repeat(5000)},[]),tr=transport('instant',4000),p=responsesProvider('synthetic',tr.fetch),i=await p.prepareText('instant',prompt);assert.ok(prompt.length>4000);assert.equal(await p.countText(i),4000);for await(const _ of p.executeCounted(i,128)){};assert.equal(tr.calls.length,2);
});
test('different model/history/context/profile inputs change canonical identity',async()=>{
 const a=await prepareText('instant',prompt),b=await prepareText('think',prompt),c=await prepareText('instant',boundedPrompt('Existing safety instructions','Explain ordinary pet play',{pet:{name:'Other'}},[]));assert.notEqual(a.identity,b.identity);assert.notEqual(a.identity,c.identity);
});
function memoryStore(log,fail){let claimed=false;return {async reserveAndAuthorize(){throw Error('legacy reservation forbidden');},async reserveCountedText(id,p,provider){log.push('count_claim');if(claimed)return {dispatch:false,state:'already_claimed'};claimed=true;if(fail==='admission')throw Error('limit');const count=await provider.countText(p);log.push(['count_record',count]);log.push(['energy_reserve',count]);return {dispatch:true,mode:p.mode,maxOutput:MODELS[p.mode].max};},async claimTextDispatch(id,hash){log.push(['generation_claim',hash]);return true;},async reauthorizeDisclosure(){return true;},async capture(id,r){log.push(['capture',r.usage]);},async settle(){log.push('settle');},async markUnknown(){log.push('unknown');}};}
for(const mode of ['instant','think'])test(`${mode}: engine orders count claim,count,qualified reserve,generation claim,settlement`,async()=>{
 const log=[],tr=transport(mode),p=responsesProvider('synthetic',tr.fetch),store=memoryStore(log);assert.equal(await executeRequest('id',prompt,store,p,()=>{},undefined,mode),'completed');assert.equal(log[0],'count_claim');assert.deepEqual(log[1],['count_record',40]);assert.deepEqual(log[2],['energy_reserve',40]);assert.equal(log[3][0],'generation_claim');assert.equal(log.at(-1),'settle');assert.equal(await executeRequest('id',prompt,store,p,()=>{},undefined,mode),'already_claimed');assert.equal(tr.calls.length,2);
});
test('durable admission error prevents even the free count call',async()=>{const tr=transport(),log=[];assert.equal(await executeRequest('id',prompt,memoryStore(log,'admission'),responsesProvider('synthetic',tr.fetch),()=>{},undefined,'instant'),'recovery_pending');assert.equal(tr.calls.length,0);});
for(const [name,mutate] of [['cache read',r=>{r.usage.input_tokens_details.cached_tokens=1;return r;}],['cache write',r=>{r.usage.input_tokens_details.cache_write_tokens=1;return r;}],['tier',r=>{r.service_tier='priority';return r;}],['mismatched input count',r=>{r.usage.input_tokens=41;return r;}],['output overrun',r=>{r.usage.output_tokens=401;return r;}],['missing usage',r=>{r.usage=null;return r;}]])test(`unexpected ${name} retains generation uncertainty with no disclosure or settlement`,async()=>{
 const log=[],disclosed=[],tr=transport('instant',40,mutate),p=responsesProvider('synthetic',tr.fetch);assert.equal(await executeRequest('id',prompt,memoryStore(log),p,x=>disclosed.push(x),undefined,'instant'),'recovery_pending');assert.deepEqual(disclosed,[]);assert.ok(!log.includes('settle'));assert.equal(log.at(-1),'unknown');assert.equal(tr.calls.length,2);
});
test('real Responses provider cannot fall back to a legacy store or missing mode',async()=>{const tr=transport(),log=[];assert.equal(await executeRequest('id',prompt,memoryStore(log),responsesProvider('synthetic',tr.fetch)),'recovery_pending');assert.equal(tr.calls.length,0);});
test('locked-price Energy calculation unchanged for qualified input',()=>{const p={input:'0.10',cached:'0.01',output:'0.50',fx:'4.5',multiplier:'1.25',energyPerMyr:'10000',buffer:'1.05'};assert.equal(energyUnits(p,{input:40,cached:0,output:20}),78750000n);assert.equal(standardTextCostBound('instant',4000,400).maximumUsd,'0.00060000');});
test('both services keep execution/images disabled before any provider or database call',async()=>{let calls=0;const old=globalThis.fetch;globalThis.fetch=async()=>{calls++;throw Error('forbidden');};try{for(const service of ['pet_assistant','nutritionist'])for(const body of [{message:'General care',service},{message:'General care',images:[]}]){const r=await handleAi(new Request('http://local',{method:'POST',body:JSON.stringify(body)}),service,n=>n==='FURGO_AI_EXECUTION_ENABLED'?'false':undefined);assert.equal(r.status,503);}assert.equal(calls,0);}finally{globalThis.fetch=old;}});
