import test from 'node:test';import assert from 'node:assert/strict';
import {handleAi}from'../../functions/_shared/furgo-ai-handler.ts';import {prepareText}from'../../functions/_shared/furgo-ai-provider.ts';
const user='10000000-0000-4000-8000-000000000003',pet='10000000-0000-4000-8000-000000000001',request='10000000-0000-4000-8000-000000000010';
const context={version:2,shared_version:1,identity:{pet_id:pet,name:'Coal',species:'Cat',breed:null,gender:'Male',age:null},preferences:{role:'Pet',personality:'warm',style:'brief'},custom_rules:'Use short sentences.',data_access:['profile','knowledge'],context:{profile:{}},knowledge:[]};
async function run(service,body,{director=true,execution=true,badPet=false}={}){
 const original=globalThis.fetch,calls=[],payloads=[];let providerCreated=0;
 globalThis.fetch=async(url,options)=>{
  if(url==='https://fixture.invalid/auth/v1/user')return Response.json({id:user});
  assert.ok(url.startsWith('https://fixture.invalid/rest/v1/rpc/'));const name=url.split('/').at(-1),args=JSON.parse(options.body);calls.push({name,args});let value;
  switch(name){
   case'furgo_ai_access':case'furgo_ai_pet_eligibility':case'furgo_ai_worker_active':case'furgo_ai_acceptance_claim_counted':case'furgo_ai_checkpoint':value=true;break;
   case'furgo_ai_consent_status':value={valid:true,version:'ai-text-v1'};break;
   case'furgo_ai_begin_context_request':value={id:request,state:'created',created:true,selected_pet_id:pet,conversation_id:'10000000-0000-4000-8000-000000000011',config_version:3};break;
   case'furgo_ai_instruction_context':value={...context,identity:{...context.identity,pet_id:badPet?'other-pet':pet}};break;
   case'furgo_ai_select_history':case'furgo_ai_select_pet_history':value=[{role:'assistant',content:'My name is Fluffy.'}];break;
   case'furgo_ai_text_count_claim':value={dispatch:true};break;
   case'furgo_ai_acceptance_reserve_counted':value={dispatch:true,mode:body.mode,maxOutput:body.mode==='instant'?400:800};break;
   case'furgo_ai_test_instructions':if(!director)return Response.json({error:'denied'},{status:403});value={provider:'mock',provider_requests:0,version:1,shared_version:1,preferences:context.preferences,custom_rules:'Be brief.',data_access:[],relevant_knowledge:[]};break;
   case'furgo_ai_write_message':case'furgo_ai_text_count_record':case'furgo_ai_capture_response':case'furgo_ai_settle_execution':case'furgo_ai_store_response_metadata':value=null;break;
   default:throw Error('Unexpected RPC '+name);
  }
  return Response.json(value);
 };
 const factory=()=>{providerCreated++;return{prepareText:async(mode,prompt)=>{const p=await prepareText(mode,prompt);payloads.push(p);return p},countText:async()=>650,async*executeCounted(){yield{type:'text',text:service==='pet_assistant'?'My name is Coal.':'General nutrition guidance.'};yield{type:'terminal',status:'completed',usage:{input:650,cached:0,output:25}}},async*execute(){throw Error('legacy')}}};
 const env=name=>name==='FURGO_AI_EXECUTION_ENABLED'?(execution?'true':'false'):name==='SUPABASE_URL'?'https://fixture.invalid':'SYNTHETIC_ONLY';
 try{const result=await handleAi(new Request('https://fixture.invalid/chat',{method:'POST',headers:{authorization:'Bearer SYNTHETIC_TOKEN','content-type':'application/json'},body:JSON.stringify(body)}),service,env,factory);return{status:result.status,body:await result.text(),calls,payloads,providerCreated};}finally{globalThis.fetch=original;}
}
for(const service of['pet_assistant','nutritionist'])for(const mode of['instant','think'])test(service+'/'+mode+' complete handler uses authorized dynamic identity and counted path',{concurrency:false},async()=>{
 const r=await run(service,{service,mode,petId:pet,clientRequestId:'10000000-0000-4000-8000-000000000012',message:'Who are you?'});assert.equal(r.status,200);assert.match(r.body,/completed/);assert.ok(r.calls.some(x=>x.name==='furgo_ai_instruction_context'));assert.ok(!r.calls.some(x=>x.name==='furgo_ai_pet_context'));const body=JSON.parse(r.payloads[0].countBody);assert.match(body.instructions,/"name":"Coal"/);if(service==='pet_assistant')assert.doesNotMatch(body.input[0].content,/Fluffy/);assert.equal(r.calls.find(x=>x.name==='furgo_ai_capture_response').args.p_usage.input,650);assert.equal(r.calls.filter(x=>x.name==='furgo_ai_settle_execution').length,1);
});
test('forged context stops before message/count/Energy/provider creation',{concurrency:false},async()=>{const r=await run('pet_assistant',{service:'pet_assistant',mode:'instant',petId:pet,clientRequestId:'10000000-0000-4000-8000-000000000012',message:'Who are you?'},{badPet:true});assert.equal(r.status,400);assert.equal(r.providerCreated,0);assert.ok(!r.calls.some(x=>['furgo_ai_text_count_claim','furgo_ai_write_message'].includes(x.name)))});
for(const service of['pet_assistant','nutritionist'])test(service+' mock Test Instructions works with execution off and never creates a provider',{concurrency:false},async()=>{const r=await run(service,{action:'test_instructions',scope:service,revision:0,message:'Who are you?',provider:'mock'},{execution:false});assert.equal(r.status,200);const d=JSON.parse(r.body);assert.equal(d.provider,'mock');assert.equal(d.provider_requests,0);assert.equal(d.profiles.length,2);assert.equal(r.providerCreated,0);assert.ok(r.calls.every(x=>x.name==='furgo_ai_test_instructions'))});
test('instruction tests reject paid provider selection',{concurrency:false},async()=>{const r=await run('pet_assistant',{action:'test_instructions',scope:'pet_assistant',revision:0,provider:'real'});assert.equal(r.status,400);assert.equal(r.providerCreated,0)});
test('instruction mock test rejects customer even for emergency prompt',{concurrency:false},async()=>{const r=await run('pet_assistant',{action:'test_instructions',scope:'pet_assistant',revision:0,message:'My pet cannot breathe'},{director:false});assert.equal(r.status,403);assert.equal(r.providerCreated,0)});
test('instruction test service mismatch rejected',{concurrency:false},async()=>assert.equal((await run('nutritionist',{action:'test_instructions',scope:'pet_assistant',revision:0})).status,400));
