import {responseLanguage,identifiableLanguage,languageText,localizedSpecies} from './furgo-ai-language.js';
import {validZone,planPetData,resolveNutritionPet,summarizeData,featureIntent,preferenceIntent,compactPersonalization,boundRecordDetails,localDay} from './furgo-ai-data.ts';
import {composeInstructions,identityFilteredProvider,mockInstructionTest,type InstructionContext} from './furgo-ai-instructions.ts';
import {imageCapability} from './furgo-ai-image-tokens.ts';
import {MODELS} from './furgo-ai-provider.ts';
import { beginAiRequest, validateEnvelope, requestFingerprint, type AiService, type UserClient } from "./furgo-ai-foundation.ts";
import { boundedPrompt, responsesProvider } from "./furgo-ai-provider.ts";
import { executeRequest, quickReply } from "./furgo-ai-engine.ts";
import { executionStore } from "./furgo-ai-execution-store.ts";
import { detectLocalEmergency, isUnsafeMedicalRequest, unsafeMedicalReply, safetyFilteredProvider } from "./furgo-ai-safety.ts";
import { calculateNutritionEstimate, isNutritionEstimateRequest, nutritionRequestNeedsPet } from "./furgo-ai-nutrition.ts";
import { smartActions, resolveSmartAction } from "./furgo-ai-actions.ts";

type Env = (name: string) => string | undefined;
const headers = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization,apikey,content-type,x-client-info",
  "Access-Control-Allow-Methods": "POST,OPTIONS" };
function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {status,headers:{...headers,"Content-Type":"application/json"}});
}
async function readBoundedBody(req:Request, limit=10000):Promise<string|null>{
  const declared=Number(req.headers.get("content-length")||0);
  if(declared>limit)return null;
  if(!req.body)return "";
  const reader=req.body.getReader(), chunks:Uint8Array[]=[];let total=0;
  try{for(;;){const {value,done}=await reader.read();if(done)break;total+=value.byteLength;if(total>limit){await reader.cancel();return null;}chunks.push(value);}}
  finally{reader.releaseLock();}
  const bytes=new Uint8Array(total);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  return new TextDecoder("utf-8",{fatal:true}).decode(bytes);
}
// Language fallback reads only authenticated,authorized conversation history;no locale/config hints.
async function requestLanguage(req:Request,body:any,service:AiService,env:Env):Promise<string>{
 const message=typeof body?.message==='string'?body.message:'';const current=identifiableLanguage(message);if(current)return current;
 const auth=req.headers.get('authorization')||'',url=env('SUPABASE_URL'),anon=env('SUPABASE_ANON_KEY');if(!url||!anon||!/^Bearer [^\s]+$/i.test(auth))return'en';
 try{
  const options={method:'POST',headers:{apikey:anon,Authorization:auth,'Content-Type':'application/json'}};
  const state=await fetch(url+'/rest/v1/rpc/furgo_ai_chat_state',{...options,body:JSON.stringify({p_service:service,p_pet:body.petId??null})});if(!state.ok)return'en';const data=await state.json();if(!data?.conversation_id)return'en';
  let before=null;
  for(let page=0;page<3;page++){
   const res=await fetch(url+'/rest/v1/rpc/furgo_ai_history',{...options,body:JSON.stringify({p_conversation:data.conversation_id,p_before:before})});if(!res.ok)return'en';const rows=await res.json();if(!Array.isArray(rows))return'en';
   const history=rows.filter(x=>x&&['user','legacy_user'].includes(x.role)&&typeof x.content==='string').sort((a,b)=>{try{return BigInt(a.sequence)<BigInt(b.sequence)?-1:BigInt(a.sequence)>BigInt(b.sequence)?1:0;}catch{return 0;}});
   if(history.some(x=>identifiableLanguage(x.content)))return responseLanguage(message,history);
   if(rows.length<20)return'en';before=rows.reduce((v,x)=>{try{return v===null||BigInt(x.sequence)<BigInt(v)?x.sequence:v;}catch{return v;}},null);if(before===null)return'en';
  }
 }catch{/* A lookup failure must never suppress urgent guidance or authorize generation. */}
 return'en';
}
export async function handleAi(req: Request, service: AiService, env: Env, providerFactory: typeof responsesProvider = responsesProvider): Promise<Response> {
  if (req.method==="OPTIONS") return new Response(null,{headers});
  if (req.method!=="POST") return json(405,{error:"method_not_allowed"});
  let body: any;
  try { const raw=await readBoundedBody(req); if(raw===null)return json(413,{error:"invalid_request"}); body=JSON.parse(raw); }
  catch { return json(400,{error:"invalid_request"}); }
  // Public emergency navigation is free; routes are reconstructed from the registry.
  if(body?.action==='resolve_action' && body.actionId==='local_finder_pet_clinic')
    return json(200,resolveSmartAction(body.actionId,null));
  // Image-aware reservation is not accepted until WP06B.3. Never silently discard selections.
  if (body && (Object.hasOwn(body,"imageIds") || Object.hasOwn(body,"images") || Object.hasOwn(body,"attachments")))
    return json(503,{error:"image_execution_unavailable"});
  const emergency=body?.action!=='test_instructions'&&typeof body?.message==="string"&&Array.from(body.message).length<=1200
    ? detectLocalEmergency(body.message) : null;
  const language=typeof body?.message==='string'||body?.action==='emergency_check'?await requestLanguage(req,body,service,env):'en';
  if(emergency)return json(200,{local:true,reply:languageText('emergency',language),metadata:{safety:{kind:"possible_emergency",local:true,guaranteed:false,disclaimer:languageText('disclaimer',language)},actions:smartActions("vet clinic emergency",null)}});
  if(body?.action==='emergency_check')return json(200,{local:true,reply:languageText('disclaimer',language)+' '+languageText('emergency',language),metadata:{safety:{local:true,disclaimer:languageText('disclaimer',language)},actions:smartActions('vet clinic emergency',null)}});
  // Explicit server deployment gate in addition to database rollout and consent.
  if (env("FURGO_AI_EXECUTION_ENABLED")!=="true" && !["resolve_action","test_instructions"].includes(body?.action)) return json(503,{error:"service_unavailable"});
  const url=env("SUPABASE_URL"), anon=env("SUPABASE_ANON_KEY"), secret=env("SUPABASE_SERVICE_ROLE_KEY");
  const auth=req.headers.get("authorization") ?? "";
  if (!url || !anon || !secret || !/^Bearer [^\s]+$/i.test(auth)) return json(401,{error:"unauthorized"});
  const rpcClient=(key: string, bearer: string) => ({
    async rpc(name: string,args: Record<string,unknown>) {
      try {
        const res=await fetch(url+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:key,Authorization:bearer,
          "Content-Type":"application/json"},body:JSON.stringify(args)});
        return res.ok ? {data:await res.json().catch(()=>null),error:null} : {data:null,error:true};
      } catch { return {data:null,error:true}; }
    }
  });
  const userClient: UserClient = {...rpcClient(anon,auth),auth:{async getUser() {
    try {
      const r=await fetch(url+"/auth/v1/user",{headers:{apikey:anon,Authorization:auth}});
      const data= r.ok ? await r.json() : null;
      return {data:{user:data?.id ? {id:data.id} : null},error:!r.ok};
    } catch { return {data:{user:null},error:true}; }
  }}};
  const server=rpcClient(secret,"Bearer "+secret);
  try {
    const identity=await userClient.auth.getUser();
    if (identity.error || !identity.data.user) return json(401,{error:"unauthorized"});
    const user=identity.data.user.id;
    // Availability only limits booking recommendations; general care discussion continues.
    let availability: { data: unknown; error: unknown } = { data: null, error: true };
    const legacyEnabled = (id: string) => !['grooming','hotel','daycare'].includes(id)
      || (!availability.error && (availability.data as any)?.[id] === true);
    const availableActions = (message: string, pet: string | null) => smartActions(message,pet).filter(a => legacyEnabled(a.id));
    if(body?.action==='test_instructions'){
      if(body.scope!==service&&body.scope!=='shared')return json(400,{error:'instruction_scope_mismatch'});
      if(body.provider&&body.provider!=='mock')return json(400,{error:'paid_instruction_tests_require_separate_approval'});
      const result=await userClient.rpc('furgo_ai_test_instructions',{p_scope:body.scope,p_expected:body.revision,p_message:body.message||'Who are you?'});
      if(result.error||!result.data)return json(403,{error:'instruction_test_unavailable'});
      return json(200,await mockInstructionTest(service,result.data,body.message||'Who are you?'));
    }
    if(body?.action==='resolve_action') {
      if (['grooming','hotel','daycare'].includes(String(body.actionId))) availability = await userClient.rpc('get_legacy_service_availability', {});
      const access=await userClient.rpc('furgo_ai_customer_status',{p_service:service});
      if(access.error)return json(403,{error:'action_unavailable'});
      const pet=typeof body.petId==='string'?body.petId:null;
      const resolved=resolveSmartAction(String(body.actionId||''),pet,body.targetId,body.category);
      if(body.actionId==='local_finder_place'){
        const verified=await userClient.rpc('furgo_ai_find_places',{p_service:service,p_category:body.category,p_area:null,p_lat:null,p_lng:null,p_id:body.targetId});
        if(verified.error||!(verified.data as any)?.listings?.some((x:any)=>x.id===body.targetId))return json(404,{error:'action_unavailable'});
      }
      if(!resolved || !legacyEnabled(String(body.actionId)))return json(400,{error:'action_unavailable'});
      if(pet){const owned=await userClient.rpc('furgo_ai_my_pets',{});
        if(owned.error||!Array.isArray(owned.data)||!owned.data.some((p:any)=>p.id===pet))return json(403,{error:'action_unavailable'});}
      return json(200,resolved);
    }
    if(body?.action==='prepare_images') {
      // Customer preparation cannot open either production image eligibility gate.
      const validated=validateEnvelope(body);
      if(!imageCapability(MODELS[validated.mode].model).eligible)return json(503,{error:'image_execution_unavailable'});
      const capability=await userClient.rpc('furgo_ai_chat_state',{p_service:service,p_pet:body.petId??null});
      if(capability.error||!(capability.data as any)?.images_available)return json(503,{error:'image_execution_unavailable'});
      const prepared=validateEnvelope(body);
      if(prepared.service!==service)return json(400,{error:'invalid_request'});
      const receipt=await beginAiRequest(prepared,userClient,server);
      return json(200,{id:receipt.id,conversationId:receipt.conversation_id,petId:receipt.selected_pet_id});
    }
    if (body?.action==="pending") {
      const result=await userClient.rpc("furgo_ai_pending_requests",{p_service:service,
        p_conversation:body.conversationId,p_pet:body.petId ?? null});
      return result.error ? json(403,{error:"request_unavailable"}) : json(200,result.data);
    }
    if (body && (body.action==="status" || body.action==="stop")) {
      const result=await userClient.rpc(body.action==="status" ? "furgo_ai_request_status" : "furgo_ai_stop_request",{
        p_request:body.requestId,p_service:service,p_conversation:body.conversationId,p_pet:body.petId ?? null
      });
      return result.error ? json(403,{error:"request_unavailable"}) : json(200,result.data);
    }
    const pets=await userClient.rpc('furgo_ai_pet_eligibility',{});
    if(pets.error || pets.data!==true)return json(403,{error:'pet_profile_required'});
    const input=validateEnvelope(body);
    let zone:string,plan:ReturnType<typeof planPetData>;
    try{zone=validZone(input.timeZone??body.timeZone);plan=planPetData(input.message,new Date().toISOString(),zone);}catch{return json(400,{error:"invalid_request"});}
    let nutritionClarify=false;
    if(service==="nutritionist"&&!input.parentId&&body.action!=="continue_paused"){
      const owned=await userClient.rpc("furgo_ai_my_pets",{});const state=await userClient.rpc("furgo_ai_chat_state",{p_service:service,p_pet:null});
      if(owned.error||state.error||!Array.isArray(owned.data))return json(403,{error:"pet_context_unavailable"});
      const pets=owned.data.filter((p:any)=>p&&typeof p.id==="string"&&typeof p.name==="string");
      const resolved=resolveNutritionPet(input.message,pets,input.petId||null,(state.data as any)?.pet_id||null);
      if(resolved.petId)input.petId=resolved.petId;else delete input.petId;nutritionClarify=resolved.clarify;
    }
    if (input.service!==service) return json(400,{error:"invalid_request"});
    const pausedParent=body.action==="continue_paused" ? body.parentId as string : undefined;
    let receipt;
    if (pausedParent) {
      // The privileged RPC revalidates consent, rollout, ownership and parent identity.
      const result=await server.rpc("furgo_ai_begin_paused",{p_user:user,p_service:service,p_pet:input.petId ?? null,
        p_client_request_id:input.clientRequestId,p_mode:input.mode,
        p_fingerprint:await requestFingerprint({...input,parentId:undefined}),p_parent:pausedParent});
      if (result.error || !result.data) return json(403,{error:"continuation_unavailable"});
      receipt=result.data as Awaited<ReturnType<typeof beginAiRequest>>;
    } else receipt=await beginAiRequest(input,userClient,server);
    const petId=input.petId ?? receipt.selected_pet_id ?? undefined;
    if(receipt.created_at)plan=planPetData(input.message,receipt.created_at,zone);
    if(plan.needs_range||(service==='pet_assistant'&&preferenceIntent(input.message))){
      const reply=languageText(plan.needs_range?'range':'preferences',language);
      const metadata={response_language:language,safety:{readOnly:true},preferences:{review:!plan.needs_range},actions:plan.needs_range?[]:[{id:'pet_preferences',label:'Review saved preferences'}]};
      const saved=await server.rpc('furgo_ai_write_message',{p_user:user,p_request:receipt.id,p_role:'user',p_content:input.message,p_pet:petId});
      if(saved.error)return json(403,{error:'request_unavailable'});
      const completed=await server.rpc('furgo_ai_local_response',{p_user:user,p_request:receipt.id,p_reply:reply,p_metadata:metadata});
      return completed.error?json(403,{error:'request_unavailable'}):json(200,{local:true,request_id:receipt.id,pet_id:petId??null,conversation_id:receipt.conversation_id,reply,metadata});
    }
    if(isUnsafeMedicalRequest(input.message)){
      const metadata={response_language:language,safety:{kind:"medical_boundary",local:true,guaranteed:false},actions:availableActions("health record vet clinic",petId||null)};
      const saved=await server.rpc("furgo_ai_write_message",{p_user:user,p_request:receipt.id,p_role:"user",p_content:input.message,p_pet:petId});
      if(saved.error)return json(403,{error:"request_unavailable"});
      const completed=await server.rpc("furgo_ai_local_response",{p_user:user,p_request:receipt.id,p_reply:languageText('medical',language),p_metadata:metadata});
      if(completed.error)return json(403,{error:"request_unavailable"});
      return json(200,{local:true,request_id:receipt.id,pet_id:petId??null,conversation_id:receipt.conversation_id,reply:languageText('medical',language),metadata});
    }
    const rawQuick=pausedParent || input.parentId ? null : quickReply(input.message);
    const quick=rawQuick?languageText(rawQuick.startsWith('Hello')?'hello':'thanks',language):null;
    if (quick) {
      const saved=await server.rpc("furgo_ai_write_message",{p_user:user,p_request:receipt.id,p_role:"user",p_content:input.message,p_pet:petId});
      if(saved.error)return json(403,{error:"request_unavailable"});
      const reply=await server.rpc("furgo_ai_quick_reply",{p_user:user,p_request:receipt.id,p_reply:quick});
      if (reply.error) return json(429,{error:"request_unavailable"});
      return json(200,{request_id:receipt.id,pet_id:petId??null,conversation_id:receipt.conversation_id,reply:quick,local:true});
    }
    if (service==="nutritionist" && !petId && nutritionClarify) {
      const petsResult=await userClient.rpc("furgo_ai_my_pets",{});
      const pets=Array.isArray(petsResult.data)?petsResult.data.filter((p:any)=>p&&typeof p.id==="string"&&typeof p.name==="string").slice(0,20):[];
      const names=pets.map((p:any)=>p.name);
      const reply=languageText(names.length?'clarify':'addPet',language,{names:names.join(', ')});
      const metadata={response_language:language,petClarification:{required:true,conversationId:receipt.conversation_id,options:pets.map((p:any)=>({id:p.id,name:p.name,species:p.species||""})),confirmRpc:"furgo_ai_confirm_nutrition_pet"},safety:{readOnly:true}};
      const saved=await server.rpc("furgo_ai_write_message",{p_user:user,p_request:receipt.id,p_role:"user",p_content:input.message,p_pet:null});
      if(saved.error)return json(403,{error:"request_unavailable"});
      const completed=await server.rpc("furgo_ai_local_response",{p_user:user,p_request:receipt.id,p_reply:reply,p_metadata:metadata});
      if(completed.error)return json(403,{error:"request_unavailable"});
      return json(200,{local:true,request_id:receipt.id,pet_id:petId??null,conversation_id:receipt.conversation_id,reply,metadata});
    }
    const ctx=await server.rpc("furgo_ai_instruction_context",{p_user:user,p_service:service,p_request:receipt.id,p_message:input.message,p_zone:zone,p_plan:plan});
    if(ctx.error||!ctx.data)return json(403,{error:"context_unavailable"});
    const instructionContext=ctx.data as InstructionContext;
    instructionContext.context=boundRecordDetails(summarizeData(instructionContext.context));
    instructionContext.personalization=compactPersonalization(instructionContext.personalization,input.message);
    availability = await userClient.rpc('get_legacy_service_availability', {});
    const requestedFeature=featureIntent(input.message);let featureActions:any[]=[];
    if(requestedFeature.category){
      const location=body.location;const safeLocation=location&&Number.isFinite(location.latitude)&&Number.isFinite(location.longitude)&&Math.abs(location.latitude)<=90&&Math.abs(location.longitude)<=180?location:null;
      const listings=await userClient.rpc('furgo_ai_find_places',{p_service:service,p_category:requestedFeature.category,p_area:requestedFeature.area,p_lat:safeLocation?.latitude??null,p_lng:safeLocation?.longitude??null,p_id:null});
      if(listings.error)instructionContext.features={status:'unavailable',message:'Local Finder listings could not be verified. Use the validated Local Finder action;do not invent results.'};
      else{instructionContext.features=listings.data;const rows=(listings.data as any)?.listings;if(Array.isArray(rows))featureActions=rows.slice(0,5).map((x:any)=>({id:'local_finder_place',targetId:x.id,category:x.category,label:x.name}));}
    }
    const serviceKinds=['grooming','hotel','daycare'].filter(kind=>new RegExp(({grooming:'groom|美容|dandanan',hotel:'hotel|boarding|寄养|旅馆',daycare:'daycare|日托|幼托'}as Record<string,string>)[kind],'i').test(input.message));
    instructionContext.features={...(instructionContext.features as any||{}),legacyServiceAvailability:availability.error?{grooming:false,hotel:false,daycare:false}:availability.data,bookingGuidance:'Only offer booking actions for enabled legacy services. Unavailable services may still be discussed as general pet care; preserve Local Finder merchant recommendations.'};
    if(serviceKinds.length){const catalog=await userClient.rpc('furgo_ai_service_options',{p_service:service,p_kinds:serviceKinds});instructionContext.features={...(instructionContext.features as any||{}),services:catalog.error?{status:'unavailable'}:catalog.data};}
    const history=service==="nutritionist"&&petId
      ? await server.rpc("furgo_ai_select_pet_history",{p_user:user,p_request:receipt.id,p_pet:petId,p_terms:null})
      : await server.rpc("furgo_ai_select_history",{p_user:user,p_request:receipt.id,p_terms:null,p_date:null});
    if (history.error) return json(403,{error:"history_unavailable"});
    const items=Array.isArray(history.data) ? history.data.filter(x=>x && (x.role==="user" || x.role==="assistant")
      && typeof x.content==="string").map(x=>JSON.stringify({role:x.role,content:x.content})) : [];
    const assembled=composeInstructions(service,petId??null,instructionContext,items,language);
    let prompt:string;
    try{if((instructionContext.context as any)?.periods?.some((x:any)=>x.records?.daily_too_large))throw Error('prompt_too_large');prompt=boundedPrompt(assembled.system,input.message,assembled.context,assembled.history);}catch(error){
      if(!(error instanceof Error)||error.message!=='prompt_too_large')throw error;
      const reply=languageText('limit',language);
      const metadata={response_language:language,safety:{readOnly:true},actions:availableActions(input.message,petId||null)};
      const saved=await server.rpc('furgo_ai_write_message',{p_user:user,p_request:receipt.id,p_role:'user',p_content:input.message,p_pet:petId});
      if(saved.error)return json(403,{error:'request_unavailable'});
      const completed=await server.rpc('furgo_ai_local_response',{p_user:user,p_request:receipt.id,p_reply:reply,p_metadata:metadata});
      return completed.error?json(403,{error:'request_unavailable'}):json(200,{local:true,request_id:receipt.id,pet_id:petId??null,conversation_id:receipt.conversation_id,reply,metadata});
    }
    let nutritionReply:string|undefined, nutritionMetadata:Record<string,unknown>|undefined;
    if(service==="nutritionist"&&petId&&isNutritionEstimateRequest(input.message)){
      const source=await server.rpc("furgo_ai_nutrition_context",{p_user:user,p_request:receipt.id,p_pet:petId});
      if(source.error)return json(403,{error:"context_unavailable"});
      const d=source.data as Record<string,unknown>;
      const estimate=calculateNutritionEstimate({species:d?.species,weightKg:d?.weight_kg,birthDate:d?.birth_date,birthDateType:d?.birth_date_type,neutered:d?.neutered},localDay(receipt.created_at||new Date().toISOString(),zone));
      nutritionReply=estimate.ok?languageText('estimate',language,{species:localizedSpecies(estimate.species,language),weight:estimate.weightKg,rer:estimate.rerKcal,mer:estimate.merKcal,factor:estimate.factor}):languageText('estimateMissing',language);
      nutritionMetadata={nutrition:estimate.ok?{status:"estimate",...estimate,units:"kcal/day",source:"Merck Veterinary Manual: Nutritional Requirements of Small Animals",medicalPlan:false}:{status:"needs_information",reason:estimate.reason},safety:{readOnly:true,medicalPlan:false},actions:estimate.ok?[]:smartActions("edit pet profile weight",petId||null)};
    }
    const saved=pausedParent || input.parentId ? {error:null} : await server.rpc("furgo_ai_write_message",{p_user:user,p_request:receipt.id,p_role:"user",
      p_content:input.message,p_pet:petId});
    if (saved.error) return json(403,{error:"request_unavailable"});
    if(nutritionReply&&nutritionMetadata){
      const result=await server.rpc("furgo_ai_local_response",{p_user:user,p_request:receipt.id,p_reply:nutritionReply,p_metadata:nutritionMetadata});
      if(result.error)return json(403,{error:"request_unavailable"});
      return json(200,{local:true,request_id:receipt.id,pet_id:petId??null,conversation_id:receipt.conversation_id,reply:nutritionReply,metadata:nutritionMetadata});
    }
    const key=env(service==="pet_assistant" ? "FURGO_PET_ASSISTANT_OPENAI_KEY" : "FURGO_NUTRITIONIST_OPENAI_KEY");
    if (!key) return json(503,{error:"service_unavailable"});
    const provider=safetyFilteredProvider(identityFilteredProvider(providerFactory(key,undefined,{service,requestId:receipt.id}),service,instructionContext.identity,language),language);
    const store=executionStore(server,user,providerFactory===responsesProvider?"real":"mock");
    const encoder=new TextEncoder();
    let connected=true;
    const stream=new ReadableStream<Uint8Array>({
      start(controller) {
        const send=(event: unknown) => { if (connected) { try { controller.enqueue(encoder.encode("data: "+JSON.stringify(event)+"\n\n")); } catch { connected=false; } } };
        // Continue accounting after a client disconnect. Runtime termination is handled by recovery.
        const task=(async()=>{
          try {
            send({type:"request",id:receipt.id,conversationId:receipt.conversation_id,petId:petId??null});
            const metadata={response_language:language,safety:{readOnly:true,medicalScope:"education_only",emergencyDetection:"not_guaranteed"},actions:[...availableActions(input.message,petId||null),...featureActions]};
            send({type:"metadata",metadata});
            const state=await executeRequest(receipt.id,prompt,store,provider,text=>send({type:"text",text}),undefined,input.mode);
            await server.rpc("furgo_ai_store_response_metadata",{p_request:receipt.id,p_metadata:metadata});
            send({type:"state",state});
          } catch { send({type:"error",error:"request_unavailable"}); }
          finally { if (connected) { try { controller.close(); } catch { /* disconnected */ } } }
        })();
        const runtime=(globalThis as unknown as {EdgeRuntime?:{waitUntil(p: Promise<unknown>):void}}).EdgeRuntime;
        runtime?.waitUntil(task);
      },
      cancel() { connected=false; }
    });
    return new Response(stream,{headers:{...headers,"Content-Type":"text/event-stream","Cache-Control":"no-store"}});
  } catch { return json(400,{error:"request_unavailable"}); }
}
