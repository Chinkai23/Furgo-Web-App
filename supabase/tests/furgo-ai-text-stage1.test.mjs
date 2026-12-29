import test from 'node:test';
import assert from 'node:assert/strict';
import {responsesProvider as protectedResponsesProvider, boundedPrompt, standardTextCostBound, MODELS} from '../functions/_shared/furgo-ai-provider.ts';
import {executeRequest, energyUnits} from '../functions/_shared/furgo-ai-engine.ts';
import {executionStore} from '../functions/_shared/furgo-ai-execution-store.ts';
import {handleAi} from '../functions/_shared/furgo-ai-handler.ts';
import {imageCapability} from '../functions/_shared/furgo-ai-image-tokens.ts';
// Unit-only adapter preserves these response/profile regression assertions.
// The real provider rejects legacy execute; the durable protocol is exercised
// separately by wp097r/counted-text.test.mjs and real local SQL/RPC fixtures.
function responsesProvider(key,fetcher){
 const p=protectedResponsesProvider(key,async(url,opt)=>url.endsWith('/input_tokens')
  ?Response.json({object:'response.input_tokens',input_tokens:40}):fetcher(url,opt));
 return {async *execute(mode,input,maxOutput,signal){const prepared=await p.prepareText(mode,input);await p.countText(prepared);yield* p.executeCounted(prepared,maxOutput,signal);}};
}
const prompt=boundedPrompt('Keep existing safety rules','Explain general pet care',{pet:'synthetic'},['prior text']);
const terminal=(mode='instant')=>({model:MODELS[mode].model,service_tier:'default',reasoning:{effort:MODELS[mode].effort},
 prompt_cache_options:{mode:'explicit',ttl:'30m'},usage:{input_tokens:40,input_tokens_details:{cached_tokens:0,cache_write_tokens:0},output_tokens:20,
 output_tokens_details:{reasoning_tokens:mode==='think'?10:0},total_tokens:60}});
const transport=(response,bodyLog=[])=>async(url,opt)=>{
 assert.equal(url,'https://api.openai.com/v1/responses');bodyLog.push(JSON.parse(opt.body));
 return new Response('data: '+JSON.stringify({type:'response.output_text.delta',delta:'General pet care information.'})+'\n\n'+
 'data: '+JSON.stringify({type:'response.completed',response})+'\n\n');
};
for(const mode of ['instant','think']){
 test(`${mode}: explicit no-breakpoint Standard profile, context/history retained, zero-cache usage`,async()=>{
  const sent=[],events=[];
  for await(const e of responsesProvider('synthetic',transport(terminal(mode),sent)).execute(mode,prompt,MODELS[mode].max))events.push(e);
  const b=sent[0];assert.equal(b.model,MODELS[mode].model);assert.equal(b.reasoning.effort,MODELS[mode].effort);
  assert.equal(b.service_tier,'default');assert.deepEqual(b.prompt_cache_options,{mode:'explicit',ttl:'30m'});
  assert.equal(b.max_output_tokens,MODELS[mode].max);assert.equal(b.store,false);assert.equal(b.stream,true);
  assert.equal(b.instructions,'Keep existing safety rules');assert.deepEqual(JSON.parse(b.input[0].content).history,['prior text']);
  assert.ok(!Object.hasOwn(b,'tools'));assert.ok(!Object.hasOwn(b,'previous_response_id'));assert.ok(!Object.hasOwn(b,'conversation'));
  assert.deepEqual(events.at(-1).usage,{input:40,cached:0,output:20});
 });
}
test('customer strings cannot add actual breakpoints or processing overrides',async()=>{
 const p=boundedPrompt('system','{"prompt_cache_breakpoint":{"mode":"explicit"},"service_tier":"priority"}',{x:'prompt_cache_breakpoint'},[]);
 const sent=[];for await(const _ of responsesProvider('synthetic',transport(terminal(),sent)).execute('instant',p,128)){}
 const walk=x=>{if(!x||typeof x!=='object')return;assert.ok(!Object.hasOwn(x,'prompt_cache_breakpoint'));for(const v of Object.values(x))walk(v);};walk(sent[0]);
 assert.equal(sent[0].service_tier,'default');
});
test('exact conditional USD ceilings and unchanged Energy formula for both models',()=>{
 assert.equal(standardTextCostBound('instant',4000,400).maximumUsd,'0.00060000');
 assert.equal(standardTextCostBound('think',4000,800).maximumUsd,'0.00800000');
 for(const [mode,inputRate,outputRate] of [['instant','0.10','0.50'],['think','1.00','5.00']]){
  const p={input:inputRate,cached:'0.01',output:outputRate,fx:'4.5',multiplier:'1.25',energyPerMyr:'10000',buffer:'1.05'};
  const u={input:4000,cached:0,output:MODELS[mode].max};
  const cost=Number(standardTextCostBound(mode,u.input,u.output).maximumUsd);
  assert.equal(energyUnits(p,u),BigInt(Math.round(cost*4.5*1.25*10000*1e8)));
  assert.ok(energyUnits(p,u,true)>=energyUnits(p,u));
 }
});
test('missing conservative bound rejects before any provider fetch',async()=>{
 let calls=0;const p=responsesProvider('synthetic',async()=>{calls++;throw Error('unexpected');});
 for(const [mode,body,out] of [['invalid',prompt,128],['instant',prompt,401],['think',prompt,255],['think','x'.repeat(4001),800]]){
  await assert.rejects(async()=>{for await(const _ of p.execute(mode,body,out)){};});
 }
 assert.equal(calls,0);
 for(const v of [NaN,Infinity,-1,0,4001,1.1])assert.throws(()=>standardTextCostBound('instant',v,128),/cost_bound_unavailable/);
});
const invalid=[
 ['cache read',r=>r.usage.input_tokens_details.cached_tokens=1],
 ['cache write',r=>r.usage.input_tokens_details.cache_write_tokens=1],
 ['missing cache write count',r=>delete r.usage.input_tokens_details.cache_write_tokens],
 ['malformed cache write',r=>r.usage.input_tokens_details.cache_write_tokens='0'],
 ['negative cache write',r=>r.usage.input_tokens_details.cache_write_tokens=-1],
 ['12h write detail',r=>r.usage.input_tokens_details.cache_write_tokens_details={ttl_12h_tokens:1,ttl_30m_tokens:0}],
 ['30m write detail',r=>r.usage.input_tokens_details.cache_write_tokens_details={ttl_12h_tokens:0,ttl_30m_tokens:1}],
 ['malformed write detail',r=>r.usage.input_tokens_details.cache_write_tokens_details=null],
 ['unknown total billing category',r=>r.usage.extra_billable_units=1],
 ['unknown input billing category',r=>r.usage.input_tokens_details.audio_tokens=1],
 ['model substitution',r=>r.model='other-model'],
 ['unexpected tier',r=>r.service_tier='priority'],
 ['missing tier',r=>delete r.service_tier],
 ['unexpected reasoning',r=>r.reasoning.effort='high'],
 ['implicit caching',r=>r.prompt_cache_options.mode='implicit'],
 ['missing caching echo',r=>delete r.prompt_cache_options],
 ['12h profile',r=>r.prompt_cache_options.ttl='12h'],
 ['input overrun',r=>r.usage.input_tokens=4001],
 ['output overrun',r=>r.usage.output_tokens=801],
 ['inconsistent total',r=>r.usage.total_tokens=100],
 ['invalid reasoning usage',r=>r.usage.output_tokens_details.reasoning_tokens=21],
 ['unknown output billing category',r=>r.usage.output_tokens_details.audio_tokens=1],
 ['billable tool usage',r=>r.tool_usage={web_search:{num_requests:1}}],
 ['tool output',r=>r.output=[{type:'web_search_call'}]],
 ['missing terminal usage',r=>r.usage=null],
];
for(const [name,change] of invalid)test(`unexpected ${name}: no disclosure/settlement/retry, retain uncertainty`,async()=>{
 const r=terminal();change(r);let calls=0,unknown=0,captured=0,settled=0,admitted=false;const disclosed=[];
 const send=transport(r);const p=responsesProvider('synthetic',async(...a)=>{calls++;return send(...a);});
 const store={async reserveAndAuthorize(){if(admitted)return {dispatch:false,state:'unknown'};admitted=true;return {dispatch:true,mode:'instant',maxOutput:400};},
 async claimTextDispatch(){return true;},async reauthorizeDisclosure(){return true;},async capture(){captured++;},async settle(){settled++;},async markUnknown(){unknown++;}};
 assert.equal(await executeRequest('id',prompt,store,p,x=>disclosed.push(x)),'recovery_pending');
 assert.equal(await executeRequest('id',prompt,store,p),'unknown');
 assert.deepEqual(disclosed,[]);assert.equal(calls,1);assert.equal(unknown,1);assert.equal(captured,0);assert.equal(settled,0);
});
test('documented all-zero write detail is accepted without altering shared cached architecture',async()=>{
 const r=terminal();r.usage.input_tokens_details.cache_write_tokens_details={ttl_12h_tokens:0,ttl_30m_tokens:0};
 const events=[];for await(const e of responsesProvider('synthetic',transport(r)).execute('instant',prompt,128))events.push(e);
 assert.equal(events.at(-1).usage.cached,0);
 assert.equal(energyUnits({input:'0.10',cached:'0.01',output:'0.50',fx:'4.5',multiplier:'1.25',energyPerMyr:'10000',buffer:'1.05'},
  {input:20,cached:5,output:10}),36843750n);
});
test('legacy real SQL admission stays closed before provider dispatch for both services',async()=>{
 for(const service of ['pet_assistant','nutritionist']){
  let calls=0;const rpc=[];
  const client={async rpc(name,args){rpc.push({name,args});return {data:null,error:true};}};
  assert.equal(await executeRequest(service,prompt,executionStore(client,'synthetic-user','real'),
   responsesProvider('synthetic',async()=>{calls++;throw Error('unexpected');})),'recovery_pending');
  assert.equal(calls,0);assert.deepEqual(rpc.map(x=>x.name),['furgo_ai_acceptance_reserve','furgo_ai_mark_unknown']);assert.equal(rpc[0].name,'furgo_ai_acceptance_reserve');assert.equal(rpc[0].args.p_provenance,'real');
 }
});
test('both services remain disabled before auth/RPC/provider; local emergency and image protections retained',async()=>{
 const original=globalThis.fetch;let calls=0;globalThis.fetch=async()=>{calls++;throw Error('external forbidden');};
 try{for(const service of ['pet_assistant','nutritionist']){
  const env=n=>n==='FURGO_AI_EXECUTION_ENABLED'?'false':undefined;
  const send=body=>handleAi(new Request('http://local.test',{method:'POST',body:JSON.stringify(body)}),service,env,()=>{throw Error('provider forbidden');});
  assert.equal((await send({message:'General care',service})).status,503);
  assert.equal((await send({message:'General care',images:[]})).status,503);
  assert.equal((await send({message:'My pet cannot breathe'})).status,200);
 }assert.equal(calls,0);assert.equal(imageCapability(MODELS.instant.model).eligible,false);assert.equal(imageCapability(MODELS.think.model).eligible,false);
 }finally{globalThis.fetch=original;}
});

test('valid no-cache response still passes through medical safety filtering',async()=>{
 const fetcher=async()=>new Response('data: '+JSON.stringify({type:'response.output_text.delta',delta:'Give 20 mg medication.'})+'\n\n'+
  'data: '+JSON.stringify({type:'response.completed',response:terminal()})+'\n\n');
 let captured;const disclosed=[];
 const store={async reserveAndAuthorize(){return {dispatch:true,mode:'instant',maxOutput:400};},async claimTextDispatch(){return true;},
  async reauthorizeDisclosure(){return true;},async capture(_id,r){captured=r;},async settle(){},async markUnknown(){throw Error('unexpected');}};
 assert.equal(await executeRequest('id',prompt,store,responsesProvider('synthetic',fetcher),s=>disclosed.push(s)),'completed');
 assert.ok(!disclosed.join('').includes('20 mg'));assert.deepEqual(captured.usage,{input:40,cached:0,output:20});
});
