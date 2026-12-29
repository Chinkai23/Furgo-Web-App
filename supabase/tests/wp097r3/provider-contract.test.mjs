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

// Official Responses + generated SDK schema reviewed 2026-12-28.
// No network provider, no customer data. Every fetch is the in-process mock.
const variants=['omitted','null','object'];
const optional=(obj,key,variant)=>{if(variant==='omitted')delete obj[key];else if(variant==='null')obj[key]=null;};
for(const service of['pet_assistant','nutritionist'])for(const mode of['instant','think']){
 for(const cache of variants)for(const imageCache of variants)for(const imageOutput of variants){
  test(`${service}/${mode} nullable/optional details ${cache}/${imageCache}/${imageOutput}`,async()=>{
   const r=await run({service,mode,mutate:x=>{optional(x.usage.input_tokens_details,'cache_write_tokens_details',cache);optional(x.tool_usage.image_gen,'cached_tokens_details',imageCache);optional(x.tool_usage.image_gen,'output_tokens_details',imageOutput);return x;}});
   assert.equal(r.result,'completed');assert.equal(r.logs.length,0);assert.equal(r.effects.at(-1),'settle');assert.equal(r.disclosed.length,1);assert.equal(r.calls.length,2);assert.ok(r.reserved>=r.charged);
   for(const k of['model','reasoning','instructions','input'])assert.deepEqual(r.calls[0].body[k],r.calls[1].body[k]);assert.equal(r.calls[1].body.service_tier,'default');assert.deepEqual(r.calls[1].body.prompt_cache_options,{mode:'explicit',ttl:'30m'});assert.equal(r.calls[1].body.tools,undefined);
  });
 }
 for(const t of ['omitted','null'])test(`${service}/${mode} optional tool object ${t}`,async()=>{const r=await run({service,mode,mutate:x=>{optional(x,'tool_usage',t);return x;}});assert.equal(r.result,'completed');assert.equal(r.effects.at(-1),'settle');});
 for(const [label,mutate,rule]of[
  ['optional unknown image cache omitted',x=>delete x.tool_usage.image_gen.cached_tokens,'tool_image_cache_unknown'],
  ['optional unknown image cache null',x=>x.tool_usage.image_gen.cached_tokens=null,'tool_image_cache_unknown'],
  ['nullable aggregate base cache forbidden',x=>x.usage.input_tokens_details.cache_write_tokens=null,'cache_write_tokens_invalid'],
  ['nonzero tool',x=>x.tool_usage.web_search.num_requests=1,'tool_web_search_nonzero'],
  ['nonzero image cache',x=>x.tool_usage.image_gen.cached_tokens=1,'tool_image_counter_nonzero'],
  ['nonzero nullable cache breakdown',x=>x.usage.input_tokens_details.cache_write_tokens_details.ttl_12h_tokens=1,'cache_write_breakdown_nonzero'],
  ['unknown usage',x=>x.usage.extra_counter=0,'usage_unknown_fields'],
  ['unknown image field',x=>x.tool_usage.image_gen.PRIVATE_PET_SENTINEL=0,'tool_image_shape'],
  ['unknown family',x=>x.tool_usage.PRIVATE_PROMPT_SENTINEL={calls:0},'tool_usage_shape'],
  ['missing required image count',x=>delete x.tool_usage.image_gen.total_tokens,'tool_image_shape'],
  ['null required image input details',x=>x.tool_usage.image_gen.input_tokens_details=null,'tool_image_input_shape'],
  ['null required output details',x=>x.usage.output_tokens_details=null,'output_details_invalid'],
  ['unsupported nested image output',x=>x.output=[{type:'image_generation_call'}],'output_item_unsupported'],
  ['nonzero base read',x=>x.usage.input_tokens_details.cached_tokens=1,'cache_read_nonzero'],
  ['nonzero base write',x=>x.usage.input_tokens_details.cache_write_tokens=1,'cache_write_nonzero'],
  ['tier spelling standard unqualified',x=>x.service_tier='standard','profile_tier'],
  ['tier optional null unqualified',x=>x.service_tier=null,'profile_tier'],
  ['tier auto unqualified',x=>x.service_tier='auto','profile_tier'],
  ['tier premium',x=>x.service_tier='priority','profile_tier'],
  ['missing optional profile unqualified',x=>delete x.prompt_cache_options,'profile_cache_mode'],
  ['null reasoning unqualified',x=>x.reasoning=null,'profile_reasoning'],
  ['changed model',x=>x.model='unapproved-model','profile_model'],
  ['cache mode implicit',x=>x.prompt_cache_options.mode='implicit','profile_cache_mode'],
  ['cache TTL 12h',x=>x.prompt_cache_options.ttl='12h','profile_cache_ttl'],
  ['missing terminal usage',x=>x.usage=null,'usage_missing_or_malformed'],
  ['count mismatch',x=>x.usage.input_tokens=363,'input_count_mismatch'],
  ['output cap',x=>x.usage.output_tokens=MODELS[mode].max+1,'output_limit_exceeded'],
 ])test(`${service}/${mode} ${label} remains uncertain`,async()=>{
  const r=await run({service,mode,mutate:x=>{mutate(x);return x;}});assert.equal(r.result,'recovery_pending');assert.equal(r.logs[0].rule,rule);assert.equal(r.logs[0].version,2);assert.equal(r.effects.at(-1),'unknown');assert.ok(!r.effects.includes('capture'));assert.ok(!r.effects.includes('settle'));assert.deepEqual(r.disclosed,[]);
  const str=JSON.stringify(r.logs);assert.ok(str.length<10000);for(const p of['PRIVATE_PROMPT','PRIVATE_PET','PRIVATE_RESPONSE','PRIVATE_CREDENTIAL','PRIVATE_SYSTEM','PRIVATE_HISTORY'])assert.ok(!str.includes(p),p);
 });
 test(`${service}/${mode} irrelevant response metadata does not affect cost`,async()=>{const r=await run({service,mode,mutate:x=>{x.created_at=123;x.status='completed';x.metadata={private:'PRIVATE_PET_SENTINEL'};x.prompt_cache_diagnostics=null;x.reasoning.summary=null;x.prompt_cache_options.comparison_response_id=null;x.output=[{type:'reasoning',summary:[],encrypted_content:'PRIVATE_RESPONSE_SENTINEL'},{type:'message',role:'assistant',content:[{type:'output_text',text:'PRIVATE_RESPONSE_SENTINEL',annotations:[]}]}];return x;}});assert.equal(r.result,'completed');assert.equal(r.logs.length,0);});
}
test('shape diagnostic identifies optional missing cache without assuming zero',async()=>{const r=await run({mutate:x=>{delete x.tool_usage.image_gen.cached_tokens;return x;}});assert.deepEqual(r.logs[0].metadataShape.image.fields.cached_tokens,{type:'missing'});assert.equal(r.logs[0].metadataShape.image.fields.input_tokens.value,0);assert.equal(r.logs[0].metadataShape.image.unknownKeyCount,0);});
test('shape diagnostics bound unknown fields, arrays, values and private nesting',async()=>{const r=await run({mutate:x=>{x.tool_usage.image_gen.PRIVATE_PROMPT_SENTINEL={pet:'PRIVATE_PET_SENTINEL'};x.tool_usage.image_gen.cached_tokens_details={PRIVATE_RESPONSE_SENTINEL:123};x.metadata={apiKey:'PRIVATE_CREDENTIAL_SENTINEL'};x.error={message:'PRIVATE_PET_SENTINEL'};x.output=Array.from({length:100},()=>({type:'PRIVATE_RESPONSE_SENTINEL',content:'PRIVATE_PROMPT_SENTINEL'}));return x;}});const a=r.logs[0].metadataShape;assert.equal(a.image.unknownKeyCount,1);assert.equal(a.imageCache.unknownKeyCount,1);assert.equal(a.output.itemTypes.length,16);assert.ok(!JSON.stringify(r.logs).includes('PRIVATE_'));assert.ok(JSON.stringify(r.logs).length<10000);});
test('malformed and enormous numeric counters do not become diagnostic values',async()=>{const r=await run({mutate:x=>{x.tool_usage.image_gen.input_tokens=1e100;return x;}});assert.deepEqual(r.logs[0].metadataShape.image.fields.input_tokens,{type:'number'});assert.equal(r.result,'recovery_pending');});
for(const [label,wire]of[['no terminal','data: {"type":"response.output_text.delta","delta":"PRIVATE_RESPONSE_SENTINEL"}\n\n'],['bad JSON','data: {broken}\n\n']])test(label,async()=>{const r=await run({wire});assert.equal(r.result,'recovery_pending');assert.ok(!JSON.stringify(r.logs).includes('PRIVATE_'));assert.deepEqual(r.disclosed,[]);});
test('disabled execution stays fail closed for both services and image requests',async()=>{let calls=0;const old=fetch;globalThis.fetch=async()=>{calls++;throw Error('forbidden');};try{for(const service of['pet_assistant','nutritionist'])for(const body of[{message:'Synthetic ordinary care',service},{message:'Synthetic ordinary care',service,images:[]}]){const r=await handleAi(new Request('http://local',{method:'POST',body:JSON.stringify(body)}),service,()=>undefined);assert.equal(r.status,503);}assert.equal(calls,0);}finally{globalThis.fetch=old;}});
