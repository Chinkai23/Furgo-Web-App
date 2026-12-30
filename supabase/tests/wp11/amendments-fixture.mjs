// Focused language-only synthetic handler fixture;no accepted suite imported or rerun.
import assert from'node:assert/strict';import{handleAi}from'../../functions/_shared/furgo-ai-handler.ts';import{prepareText}from'../../functions/_shared/furgo-ai-provider.ts';
const user='11000000-0000-4000-8000-000000000003',pet='11000000-0000-4000-8000-000000000001',second='11000000-0000-4000-8000-000000000002',request='11000000-0000-4000-8000-000000000010',conversation='11000000-0000-4000-8000-000000000011';
const owned=[{id:pet,name:'Coal',species:'Cat'},{id:second,name:'小白',species:'Dog'}];
export async function run(service,message,{mode='instant',pets=owned,previous=null,petId=service==='pet_assistant'?pet:undefined,timeZone='Asia/Kuala_Lumpur',action,hugeFeature=false,ownedDenied=false,languageHistory=[],customRules='',extra={}}={}){
 const original=globalThis.fetch,calls=[],payloads=[];let providerCreated=0,boundPet=null;const body={service,message,mode,petId,timeZone,clientRequestId:'11000000-0000-4000-8000-000000000012',...extra,...(action?{action}:{} )};
 globalThis.fetch=async(url,options)=>{
  if(url==='https://fixture.invalid/auth/v1/user')return Response.json({id:user});
  assert.ok(url.startsWith('https://fixture.invalid/rest/v1/rpc/'));const name=url.split('/').at(-1),args=JSON.parse(options.body);calls.push({name,args});let value;
  switch(name){
   case'furgo_ai_access':case'furgo_ai_worker_active':case'furgo_ai_acceptance_claim_counted':case'furgo_ai_checkpoint':value=true;break;
   case'furgo_ai_pet_eligibility':value=pets.length>0;break;
   case'furgo_ai_my_pets':if(ownedDenied)return Response.json({error:'denied'},{status:403});value=pets;break;
   case'furgo_ai_chat_state':value={conversation_id:conversation,pet_id:previous};break;
   case'furgo_ai_consent_status':value={valid:true,version:'ai-text-v1'};break;
   case'furgo_ai_begin_context_request':boundPet=args.p_pet;value={id:request,state:'created',created:true,selected_pet_id:boundPet,conversation_id:conversation,config_version:3,created_at:'2026-12-30T06:00:00Z'};break;
   case'furgo_ai_instruction_context':value={version:1,shared_version:1,identity:boundPet?{pet_id:boundPet,name:pets.find(x=>x.id===boundPet)?.name,species:'Cat',breed:null,gender:null,age:null}:null,preferences:{role:'service',personality:'warm',style:'brief'},custom_rules:customRules,data_access:['profile','daily','knowledge'],context:{timezone:args.p_zone,periods:[{from:args.p_plan.from,to:args.p_plan.to,records:{daily_raw:[{date:args.p_plan.from,foodCount:'2',foodEntries:2}],daily_kinds:['food']}}]},knowledge:[],personalization:service==='pet_assistant'?{revision:1,preferences:{traits:['Playful'],owner_title:'Mum',tone:'Brief',custom_preferences:'',favourite_activities:['Walking'],likes:['Toys'],dislikes:[]}}:null};break;
   case'furgo_ai_history':case'furgo_ai_select_history':case'furgo_ai_select_pet_history':value=languageHistory;break;
   case'furgo_ai_nutrition_context':value={species:'cat',weight_kg:4,birth_date:'2020-01-01',birth_date_type:'birthday',neutered:true};break;
   case'furgo_ai_find_places':value={needs_area:false,listings:[{id:second,name:'Verified Cafe',category:args.p_category,city:'KL',distance_km:2,...(hugeFeature?{opening_hours:'x'.repeat(40000)}:{})}]};break;
   case'furgo_ai_service_options':value=[{service:'grooming',configured:true,outlets:['Actual configured outlet'],options:[]}];break;
   case'furgo_ai_customer_status':value={can_generate:true};break;
   case'furgo_ai_text_count_claim':value={dispatch:true};break;
   case'furgo_ai_acceptance_reserve_counted':value={dispatch:true,mode,maxOutput:mode==='instant'?400:800};break;
   case'furgo_ai_write_message':case'furgo_ai_text_count_record':case'furgo_ai_capture_response':case'furgo_ai_settle_execution':case'furgo_ai_store_response_metadata':case'furgo_ai_local_response':value=null;break;
   default:throw Error('Unexpected RPC '+name);
  }return Response.json(value);
 };
 const factory=()=>{providerCreated++;return{prepareText:async(m,prompt)=>{const p=await prepareText(m,prompt);payloads.push(p);return p;},countText:async()=>650,async*executeCounted(){yield{type:'text',text:service==='pet_assistant'?'My name is Coal.':'General nutrition guidance.'};yield{type:'terminal',status:'completed',usage:{input:650,cached:0,output:25}};},async*execute(){throw Error('uncounted generation forbidden')}}};
 const env=n=>n==='FURGO_AI_EXECUTION_ENABLED'?'true':n==='SUPABASE_URL'?'https://fixture.invalid':'SYNTHETIC_ONLY';
 try{const res=await handleAi(new Request('https://fixture.invalid/chat',{method:'POST',headers:{authorization:'Bearer SYNTHETIC','content-type':'application/json'},body:JSON.stringify(body)}),service,env,factory);return{status:res.status,body:await res.text(),calls,payloads,providerCreated,boundPet};}finally{globalThis.fetch=original;}
}
