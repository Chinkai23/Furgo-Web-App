import test from 'node:test';
import assert from 'node:assert/strict';
import {responsesProvider,boundedPrompt,MODELS}from'../../functions/_shared/furgo-ai-provider.ts';
import {executeRequest,energyUnits}from'../../functions/_shared/furgo-ai-engine.ts';
import {handleAi}from'../../functions/_shared/furgo-ai-handler.ts';
const zero=()=>({image_gen:{input_tokens:0,input_tokens_details:{image_tokens:0,text_tokens:0},output_tokens:0,total_tokens:0,cached_tokens:0,cached_tokens_details:{cached_image_tokens:0,cached_text_tokens:0},output_tokens_details:{image_tokens:0,text_tokens:0}},web_search:{num_requests:0}});
const prompt=boundedPrompt('PRIVATE_SYSTEM_SENTINEL','PRIVATE_PROMPT_SENTINEL',{pet:'PRIVATE_PET_SENTINEL'},['PRIVATE_HISTORY_SENTINEL']);
const response=mode=>({model:MODELS[mode].model,reasoning:{effort:MODELS[mode].effort},service_tier:'default',prompt_cache_options:{mode:'explicit',ttl:'30m'},tool_usage:zero(),output:[{type:'message'}],usage:{input_tokens:362,input_tokens_details:{cached_tokens:0,cache_write_tokens:0,cache_write_tokens_details:{ttl_30m_tokens:0,ttl_12h_tokens:0}},output_tokens:60,output_tokens_details:{reasoning_tokens:0},total_tokens:422}});
async function run({mode='instant',service='pet_assistant',mutate=r=>r,status=200,wire,header='req_safe_provider_id',throwTransport=false}={}){
 const logs=[],calls=[],effects=[],disclosed=[];const warn=console.warn;console.warn=x=>logs.push(JSON.parse(x));
 const fetcher=async(url,options)=>{
  calls.push({url,body:JSON.parse(options.body)});
  if(url.endsWith('/input_tokens'))return Response.json({object:'response.input_tokens',input_tokens:362});
  if(throwTransport)throw Error('PRIVATE_NETWORK_ERROR sk-PRIVATE_CREDENTIAL');
  const r=mutate(response(mode));return new Response(wire??'data: '+JSON.stringify({type:'response.output_text.delta',delta:'PRIVATE_RESPONSE_SENTINEL'})+'\n\n'+'data: '+JSON.stringify({type:'response.completed',response:r})+'\n\n',{status,headers:{'x-request-id':header}});
 };
 const p=responsesProvider('PRIVATE_CREDENTIAL_SENTINEL',fetcher,{service,requestId:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'});
 const price={input:mode==='instant'?'0.1':'1',cached:mode==='instant'?'0.01':'0.05',output:mode==='instant'?'0.5':'5',fx:'4.159219',multiplier:service==='pet_assistant'?'1.25':'1.50',energyPerMyr:'10000',buffer:'1.05'};
 let reserved,charged;const store={async reserveAndAuthorize(){throw Error('legacy forbidden');},async reserveCountedText(id,prepared,provider){effects.push('count_claim');const count=await provider.countText(prepared);effects.push(['count_record',count]);reserved=energyUnits(price,{input:count,cached:0,output:MODELS[mode].max},true);return{dispatch:true,mode,maxOutput:MODELS[mode].max};},async claimTextDispatch(){effects.push('generation_claim');return true;},async reauthorizeDisclosure(){return true;},async capture(id,r){effects.push('capture');charged=energyUnits(price,r.usage);},async settle(){effects.push('settle');},async markUnknown(){effects.push('unknown');}};
 let result;try{result=await executeRequest('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',prompt,store,p,x=>disclosed.push(x),undefined,mode);}finally{console.warn=warn;}
 return{result,logs,calls,effects,disclosed,reserved,charged};
}
for(const service of['pet_assistant','nutritionist'])for(const mode of['instant','think'])test(`${service}/${mode}: known zero tools, exact profile and settlement accepted`,async()=>{
 const r=await run({service,mode});assert.equal(r.result,'completed');assert.equal(r.calls.length,2);assert.equal(r.logs.length,0);assert.equal(r.effects.at(-1),'settle');assert.equal(r.disclosed.length,1);assert.ok(r.reserved>=r.charged);
 for(const k of['model','reasoning','instructions','input'])assert.deepEqual(r.calls[0].body[k],r.calls[1].body[k]);assert.equal(r.calls[1].body.service_tier,'default');assert.deepEqual(r.calls[1].body.prompt_cache_options,{mode:'explicit',ttl:'30m'});assert.equal(r.calls[1].body.tools,undefined);
 if(service==='pet_assistant'&&mode==='instant')assert.equal(r.charged,344175372n);
});
for(const [name,mutate,rule]of[
 ['web nonzero',r=>r.tool_usage.web_search.num_requests=1,'tool_web_search_nonzero'],
 ['image nonzero',r=>r.tool_usage.image_gen.input_tokens=1,'tool_image_counter_nonzero'],
 ['image input detail nonzero',r=>r.tool_usage.image_gen.input_tokens_details.image_tokens=1,'tool_image_input_nonzero'],
 ['cached detail nonzero',r=>r.tool_usage.image_gen.cached_tokens_details.cached_text_tokens=1,'tool_image_cached_nonzero'],
 ['output detail nonzero',r=>r.tool_usage.image_gen.output_tokens_details.text_tokens=1,'tool_image_output_nonzero'],
 ['unknown family',r=>r.tool_usage.shell={calls:0},'tool_usage_shape'],
 ['unknown counter',r=>r.tool_usage.web_search.free_requests=0,'tool_web_search_shape'],
 ['missing family',r=>delete r.tool_usage.web_search,'tool_usage_shape'],
 ['unknown image key',r=>r.tool_usage.image_gen.unknown=0,'tool_image_shape'],
 ['missing cached total unknown',r=>delete r.tool_usage.image_gen.cached_tokens,'tool_image_shape'],
 ['null family',r=>r.tool_usage.image_gen=null,'tool_image_shape'],
 ['array tools',r=>r.tool_usage=[],'tool_usage_shape'],
 ['empty tools',r=>r.tool_usage={},'tool_usage_shape'],
 ['string zero',r=>r.tool_usage.web_search.num_requests='0','tool_web_search_invalid'],
 ['negative',r=>r.tool_usage.web_search.num_requests=-1,'tool_web_search_invalid'],
 ['boolean',r=>r.tool_usage.web_search.num_requests=false,'tool_web_search_invalid'],
 ['fraction',r=>r.tool_usage.web_search.num_requests=.5,'tool_web_search_invalid'],
 ['missing usage',r=>r.usage=null,'usage_missing_or_malformed'],
 ['cache read',r=>r.usage.input_tokens_details.cached_tokens=1,'cache_read_nonzero'],
 ['cache write',r=>r.usage.input_tokens_details.cache_write_tokens=1,'cache_write_nonzero'],
 ['missing cache write count',r=>delete r.usage.input_tokens_details.cache_write_tokens,'cache_write_tokens_invalid'],
 ['unknown cache detail',r=>r.usage.input_tokens_details.cache_write_tokens_details.unknown=0,'cache_write_breakdown_shape'],
 ['unexpected model',r=>r.model='PRIVATE_MODEL_SENTINEL','profile_model'],
 ['unexpected reasoning',r=>r.reasoning.effort='high','profile_reasoning'],
 ['priority tier',r=>r.service_tier='priority','profile_tier'],
 ['standard is not default API echo',r=>r.service_tier='standard','profile_tier'],
 ['cache implicit',r=>r.prompt_cache_options.mode='implicit','profile_cache_mode'],
 ['cache TTL change',r=>r.prompt_cache_options.ttl='12h','profile_cache_ttl'],
 ['missing profile echo',r=>delete r.prompt_cache_options,'profile_cache_mode'],
 ['input mismatch',r=>r.usage.input_tokens=363,'input_count_mismatch'],
 ['output overrun',r=>r.usage.output_tokens=401,'output_limit_exceeded'],
 ['unknown usage category',r=>r.usage.extra=0,'usage_unknown_fields'],
 ['malformed reasoning counter',r=>r.usage.output_tokens_details.reasoning_tokens='0','output_details_invalid'],
 ['unsupported output item',r=>r.output=[{type:'web_search_call'}],'output_item_unsupported'],
])test(`${name}: exact rule diagnostic; retain uncertainty, no disclosure/settlement`,async()=>{
 const r=await run({mutate:x=>{mutate(x);return x;}});assert.equal(r.result,'recovery_pending');assert.deepEqual(r.disclosed,[]);assert.equal(r.effects.at(-1),'unknown');assert.ok(!r.effects.includes('capture'));assert.ok(!r.effects.includes('settle'));assert.equal(r.logs.length,1);assert.equal(r.logs[0].rule,rule);assert.equal(r.logs[0].requestId,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');assert.equal(r.logs[0].providerRequestId,'req_safe_provider_id');
 const s=JSON.stringify(r.logs);for(const marker of['PRIVATE_SYSTEM','PRIVATE_PROMPT','PRIVATE_PET','PRIVATE_HISTORY','PRIVATE_RESPONSE','PRIVATE_CREDENTIAL','PRIVATE_MODEL'])assert.ok(!s.includes(marker),marker);
});
for(const value of[undefined,null])test(`optional tool_usage ${value} retains previous compatibility`,async()=>{assert.equal((await run({mutate:r=>{r.tool_usage=value;return r;}})).result,'completed');});
test('documented optional image detail fields may be omitted with explicit zero aggregate cache count',async()=>{assert.equal((await run({mutate:r=>{delete r.tool_usage.image_gen.cached_tokens_details;delete r.tool_usage.image_gen.output_tokens_details;return r;}})).result,'completed');});
for(const [name,opts,rule]of[
 ['HTTP rejection',{status:403},'generation_http_rejected'],
 ['transport',{throwTransport:true},'generation_transport_or_stream'],
 ['invalid JSON',{wire:'data: {bad}\n\n'},'stream_invalid_json'],
 ['no terminal',{wire:'data: {"type":"response.output_text.delta","delta":"PRIVATE_RESPONSE_SENTINEL"}\n\n'},'stream_missing_terminal'],
])test(`${name}: sanitized diagnostic without response body or exception text`,async()=>{const r=await run(opts);assert.equal(r.result,'recovery_pending');assert.equal(r.logs[0].rule,rule);assert.deepEqual(r.disclosed,[]);assert.ok(!JSON.stringify(r.logs).includes('PRIVATE_'));});
test('untrusted provider request ID is omitted from logs',async()=>{const r=await run({status:403,header:'PRIVATE_CREDENTIAL_SENTINEL'});assert.equal(r.logs[0].providerRequestId,undefined);});
test('disabled execution and independent image admission remain fail closed for both services',async()=>{let calls=0;const old=fetch;globalThis.fetch=async()=>{calls++;throw Error('forbidden');};try{for(const service of['pet_assistant','nutritionist'])for(const body of[{message:'Synthetic ordinary care',service},{message:'Synthetic ordinary care',service,images:[]}]){const r=await handleAi(new Request('http://local',{method:'POST',body:JSON.stringify(body)}),service,()=>undefined);assert.equal(r.status,503);}assert.equal(calls,0);}finally{globalThis.fetch=old;}});

test('documented optional nullable details accepted only with explicit zero aggregate counters',async()=>{assert.equal((await run({mutate:r=>{r.tool_usage.image_gen.cached_tokens_details=null;r.tool_usage.image_gen.output_tokens_details=null;return r;}})).result,'completed');});
test('null aggregate cache count remains unknown and rejected',async()=>{const r=await run({mutate:r=>{r.tool_usage.image_gen.cached_tokens=null;return r;}});assert.equal(r.result,'recovery_pending');assert.equal(r.logs[0].rule,'tool_image_counter_invalid');assert.deepEqual(r.disclosed,[]);});
