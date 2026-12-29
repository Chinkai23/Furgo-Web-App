import test from 'node:test';
import assert from 'node:assert/strict';
import {responsesProvider,boundedPrompt,MODELS,STANDARD_TEXT_PROFILE}from'../../functions/_shared/furgo-ai-provider.ts';
import {executeRequest,energyUnits}from'../../functions/_shared/furgo-ai-engine.ts';
const zero=()=>({image_gen:{input_tokens:0,input_tokens_details:{image_tokens:0,text_tokens:0},output_tokens:0,total_tokens:0,cached_tokens:0,cached_tokens_details:{cached_image_tokens:0,cached_text_tokens:0},output_tokens_details:{image_tokens:0,text_tokens:0}},web_search:{num_requests:0}});
const prompt=boundedPrompt('PRIVATE_SYSTEM_SENTINEL','PRIVATE_PROMPT_SENTINEL',{pet:'PRIVATE_PET_SENTINEL'},['PRIVATE_HISTORY_SENTINEL']);
const response=mode=>({model:MODELS[mode].model,reasoning:{effort:MODELS[mode].effort},tools:[],tool_choice:'none',service_tier:'default',prompt_cache_options:{mode:'explicit',ttl:'30m'},tool_usage:zero(),output:[{type:'message'}],usage:{input_tokens:360,input_tokens_details:{cached_tokens:0,cache_write_tokens:0,cache_write_tokens_details:{ttl_30m_tokens:0,ttl_12h_tokens:0}},output_tokens:44,output_tokens_details:{reasoning_tokens:0},total_tokens:404}});
async function run({mode='instant',service='pet_assistant',mutate=r=>r,status=200,wire,header='req_safe_provider_id',throwTransport=false}={}){
 const logs=[],calls=[],effects=[],disclosed=[];const warn=console.warn;console.warn=x=>logs.push(JSON.parse(x));
 const fetcher=async(url,options)=>{
  calls.push({url,body:JSON.parse(options.body)});
  if(url.endsWith('/input_tokens'))return Response.json({object:'response.input_tokens',input_tokens:360});
  if(throwTransport)throw Error('PRIVATE_NETWORK_ERROR sk-PRIVATE_CREDENTIAL');
  const r=mutate(response(mode));return new Response(wire??'data: '+JSON.stringify({type:'response.output_text.delta',delta:'PRIVATE_RESPONSE_SENTINEL'})+'\n\n'+'data: '+JSON.stringify({type:'response.completed',response:r})+'\n\n',{status,headers:{'x-request-id':header}});
 };
 const p=responsesProvider('PRIVATE_CREDENTIAL_SENTINEL',fetcher,{service,requestId:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'});
 const price={input:mode==='instant'?'0.1':'1',cached:mode==='instant'?'0.01':'0.05',output:mode==='instant'?'0.5':'5',fx:'4.16761',multiplier:service==='pet_assistant'?'1.25':'1.50',energyPerMyr:'10000',buffer:'1.05'};
 let reserved,charged;const store={async reserveAndAuthorize(){throw Error('legacy forbidden');},async reserveCountedText(id,prepared,provider){effects.push('count_claim');const count=await provider.countText(prepared);effects.push(['count_record',count]);reserved=energyUnits(price,{input:count,cached:0,output:MODELS[mode].max},true);return{dispatch:true,mode,maxOutput:MODELS[mode].max};},async claimTextDispatch(){effects.push('generation_claim');return true;},async reauthorizeDisclosure(){return true;},async capture(id,r){effects.push('capture');charged=energyUnits(price,r.usage);},async settle(){effects.push('settle');},async markUnknown(){effects.push('unknown');}};
 let result;try{result=await executeRequest('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',prompt,store,p,x=>disclosed.push(x),undefined,mode);}finally{console.warn=warn;}
 return{result,logs,calls,effects,disclosed,reserved,charged};
}


// NEW explicit-no-tools candidate only. Every fetch is injected/mock; no network.
const optional=(obj,key,variant)=>{if(variant==='omitted')delete obj[key];else if(variant==='null')obj[key]=null;};
for(const service of['pet_assistant','nutritionist'])for(const mode of['instant','think']){
 for(const cache of['omitted','null','zero'])test(`${service}/${mode} proven inactive tool cache ${cache}`,async()=>{
  const r=await run({service,mode,mutate:x=>{if(cache!=='zero')optional(x.tool_usage.image_gen,'cached_tokens',cache);delete x.tool_usage.image_gen.cached_tokens_details;return x;}});
  assert.equal(r.result,'completed');assert.equal(r.logs.length,0);assert.equal(r.effects.at(-1),'settle');assert.equal(r.disclosed.length,1);assert.equal(r.calls.length,2);assert.ok(r.reserved>=r.charged);
  for(const k of['model','reasoning','instructions','input','tools','tool_choice'])assert.deepEqual(r.calls[0].body[k],r.calls[1].body[k]);
  assert.deepEqual(r.calls[0].body.tools,[]);assert.equal(r.calls[0].body.tool_choice,'none');assert.equal(r.calls[1].body.service_tier,'default');assert.deepEqual(r.calls[1].body.prompt_cache_options,{mode:'explicit',ttl:'30m'});
  if(service==='nutritionist'&&mode==='instant'){assert.equal(r.reserved,1549100637n);assert.equal(r.charged,362582070n);assert.equal(r.reserved-r.charged,1186518567n);}
 });
 for(const [label,mutate,rule]of[
  ['tool choice auto',x=>x.tool_choice='auto','profile_tools_not_disabled'],
  ['tool choice missing',x=>delete x.tool_choice,'profile_tools_not_disabled'],
  ['tool list missing',x=>delete x.tools,'profile_tools_not_disabled'],
  ['tool available',x=>x.tools=[{type:'image_generation'}],'profile_tools_not_disabled'],
  ['tool output',x=>x.output=[{type:'image_generation_call'}],'output_item_unsupported'],
  ['output missing',x=>delete x.output,'output_item_unsupported'],
  ['nonzero tool input',x=>x.tool_usage.image_gen.input_tokens=1,'tool_image_counter_nonzero'],
  ['nonzero tool cache',x=>x.tool_usage.image_gen.cached_tokens=1,'tool_image_counter_nonzero'],
  ['malformed tool cache',x=>x.tool_usage.image_gen.cached_tokens='0','tool_image_counter_invalid'],
  ['nonzero cache breakdown',x=>{delete x.tool_usage.image_gen.cached_tokens;x.tool_usage.image_gen.cached_tokens_details.cached_image_tokens=1;},'tool_image_cached_nonzero'],
  ['unknown tool field',x=>x.tool_usage.image_gen.PRIVATE_PET_SENTINEL=0,'tool_image_shape'],
  ['base cache write',x=>x.usage.input_tokens_details.cache_write_tokens=1,'cache_write_nonzero'],
  ['missing terminal usage',x=>x.usage=null,'usage_missing_or_malformed'],
  ['count mismatch',x=>x.usage.input_tokens=361,'input_count_mismatch'],
  ['output over bound',x=>x.usage.output_tokens=MODELS[mode].max+1,'output_limit_exceeded'],
 ])test(`${service}/${mode} ${label} retains hold`,async()=>{
  const r=await run({service,mode,mutate:x=>{delete x.tool_usage.image_gen.cached_tokens;mutate(x);return x;}});
  assert.equal(r.result,'recovery_pending');assert.equal(r.effects.at(-1),'unknown');assert.ok(!r.effects.includes('capture'));assert.ok(!r.effects.includes('settle'));assert.deepEqual(r.disclosed,[]);assert.equal(r.logs[0].rule,rule);
  const str=JSON.stringify(r.logs);assert.ok(str.length<10000);for(const word of['PRIVATE_PROMPT','PRIVATE_PET','PRIVATE_RESPONSE','PRIVATE_CREDENTIAL','PRIVATE_SYSTEM','PRIVATE_HISTORY'])assert.ok(!str.includes(word));
 });
}
test('new identity domain cannot claim old profile compatibility',()=>{assert.equal(STANDARD_TEXT_PROFILE,'furgo-text-standard-no-cache-no-tools-v2');});
test('unproven legacy profile with omitted image cache is not retrospectively qualified',async()=>{const r=await run({mutate:x=>{delete x.tool_choice;delete x.tools;delete x.tool_usage.image_gen.cached_tokens;return x;}});assert.equal(r.result,'recovery_pending');assert.ok(!r.effects.includes('capture'));});
