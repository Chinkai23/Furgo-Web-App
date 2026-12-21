// QA-only composition. No OpenAI transport or deployment configuration exists here.
import {prepareImageInput,privateImageReader,generationInput,sha256}from'../functions/_shared/furgo-ai-image-input.ts';
import {imageAuthority}from'../functions/_shared/furgo-ai-image-authority.ts';
import {imageExecutionStore,executionStore}from'../functions/_shared/furgo-ai-execution-store.ts';
import {executeRequest}from'../functions/_shared/furgo-ai-engine.ts';
import {boundedPrompt}from'../functions/_shared/furgo-ai-provider.ts';
const base=Deno.env.get('SUPABASE_URL')!,service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,fixture=Deno.env.get('C5_FIXTURE_KEY')!;
const mapped=new Set(['furgo_ai_record_image_count','furgo_ai_reserve_image_execution','furgo_ai_claim_image_dispatch']);
Deno.serve(async req=>{
 if(req.headers.get('x-c5-fixture-key')!==fixture)return new Response(null,{status:401});
 if(req.method==='GET')return Response.json({ready:true});
 const auth=req.headers.get('authorization')||'';const identityResponse=await fetch(base+'/auth/v1/user',{headers:{Authorization:auth}});if(!identityResponse.ok)return new Response(null,{status:401});const user=(await identityResponse.json()).id;
 const guards:{name:string;status:number;code:unknown}[]=[];let diagnostic:unknown;
 async function raw(name:string,args:Record<string,unknown>,schema='public',bearer='Bearer '+service){const r=await fetch((schema==='public'?base+'/rest/v1':'http://127.0.0.1:3001')+'/rpc/'+name,{method:'POST',headers:{Authorization:bearer,'content-type':'application/json','Accept-Profile':schema,'Content-Profile':schema},body:JSON.stringify(args)});const data=await r.json().catch(()=>null);diagnostic={name,status:r.status,code:data?.code};return{data:r.ok?data:null,error:r.ok?null:data?.code||r.status,status:r.status};}
 const client={async rpc(name:string,args:Record<string,unknown>){if(mapped.has(name)){const deny=await raw(name,args);guards.push({name,status:deny.status,code:deny.error});if(deny.status!==403||deny.error!=='42501')throw Error('production_gate_open');return raw(name,args,'c5qa')}return raw(name,args);}};
 try{
  const q=await req.json(),request=q.request,images=q.images as string[],scenario=q.scenario||'normal',label=q.label as string;
  const info=await raw('furgo_ai_request_status',{p_request:request,p_service:q.service,p_conversation:q.conversation,p_pet:q.pet},'public',auth);if(info.error)throw Error('request_identity');
  const ctx=await raw('furgo_ai_pet_context',{p_user:user,p_service:q.service,p_pet:q.pet,p_topics:['profile'],p_request:request});if(ctx.error)throw Error('context');
  const history=await raw(q.service==='nutritionist'?'furgo_ai_select_pet_history':'furgo_ai_select_history',q.service==='nutritionist'?{p_user:user,p_request:request,p_pet:q.pet,p_terms:null}:{p_user:user,p_request:request,p_terms:null,p_date:null});if(history.error)throw Error('history');
  const items=Array.isArray(history.data)?history.data.map((x:{role:string;content:string})=>JSON.stringify({role:x.role,content:x.content})):[];
  const message='C5 '+label+' general pet care summary';
  const saved=await raw('furgo_ai_write_message',{p_user:user,p_request:request,p_role:'user',p_content:message,p_pet:q.pet});if(saved.error)throw Error('message');
  const authority=imageAuthority(user,{rpc:(n,a)=>raw(n,a,'public',auth)},client);
  let countIdentity='',countHash='',generationHash='',calls=0,rawUsage:unknown=null,hook=false;const emitted:string[]=[];
  const usage=scenario==='unknown_usage'?null:scenario==='overage'?{input:5000,cached:0,output:2000,image_tokens:2000,reasoning_tokens:1000}:{input:1300,cached:300,output:120,image_tokens:700,reasoning_tokens:30};
  const prepared=images.length?await prepareImageInput({user,request,service:q.service,mode:q.mode,pet:q.pet},images,'Provide general pet care information.',message,ctx.data,items,authority,async(_,image)=>{const r=await raw('integrity',{p_user:user,p_request:request,p_image:image},'c5qa');if(r.error)throw Error('integrity');return r.data;},privateImageReader(base,service)):null;
  const store=prepared?imageExecutionStore(client,user,authority,{async count(input,identity){if(!Object.isFrozen(input)||input!==prepared.counting)throw Error('mutable_count');countIdentity=identity;countHash=await sha256(new TextEncoder().encode(JSON.stringify(input)));return{identity,inputTokens:1800}}}):executionStore(client,user);
  if(prepared&&['delete_before_claim','withdraw_before_claim'].includes(scenario)){const original=store.claimPrepared!;store.claimPrepared=async p=>{hook=true;if(scenario==='delete_before_claim'){const r=await fetch(base+'/functions/v1/furgo-ai-image',{method:'POST',headers:{Authorization:auth,'x-furgo-operation':'delete','x-furgo-image-id':images[0]}});if(!r.ok)throw Error('delete_hook')}else{const r=await raw('furgo_ai_set_consent',{p_service:q.service,p_version:'c5-v1',p_grant:false,p_explicit:false},'public',auth);if(r.error)throw Error('consent_hook')}return original(p);};}
  const provider={async *execute(){calls++;if(images.length)throw Error('text_downgrade');yield{type:'text' as const,text:'C5 text-only general care summary.'};yield{type:'terminal' as const,status:'completed' as const,usage:{input:130,cached:30,output:60}};},async *executePrepared(p:NonNullable<typeof prepared>,max:number){calls++;if(p!==prepared||p.identity!==countIdentity)throw Error('identity_changed');const wire=generationInput(p,max);if(wire.input!==p.counting.input||wire.store!==false||wire.input[0].content.length!==images.length+1)throw Error('wire_changed');generationHash=await sha256(new TextEncoder().encode(JSON.stringify(p.counting)));if(generationHash!==countHash)throw Error('count_generation_mismatch');const raw=JSON.stringify(wire);for(const secret of [service,fixture,Deno.env.get('SUPABASE_ANON_KEY')!,'SYNTHETIC_PRIVATE'])if(raw.includes(secret))throw Error('private_disclosure');for(const item of wire.input[0].content)if(item.type==='input_image'){const b=Uint8Array.from(atob(item.image_url.split(',')[1]),c=>c.charCodeAt(0));if(new TextDecoder().decode(b).includes('SYNTHETIC_PRIVATE'))throw Error('metadata_leak')}
   for(const forbidden of [q.forbidden,...(label==='pet_isolation'?['nutrition_instant','nutrition_think']:[])].filter(Boolean))if(raw.includes(forbidden))throw Error('pet_isolation');
   const audit=await rawCallAudit(request,p.identity,generationHash);if(!audit)throw Error('claim_missing');
   if(scenario==='concurrent')await new Promise(resolve=>setTimeout(resolve,200));
   yield{type:'text' as const,text:'C5 '+label+' general pet care summary.'};
   if(scenario==='interrupted')throw Error('deterministic_provider_disconnect');
   rawUsage=usage;yield{type:'terminal' as const,status:scenario==='failed'?'failed' as const:scenario==='partial'||scenario==='overage'?'limit' as const:'completed' as const,usage};
  }};
  async function rawCallAudit(id:string,identity:string,payload:string){const r=await raw('audit_dispatch',{p_request:id,p_identity:identity,p_payload_hash:payload},'c5qa');if(r.error)throw Error('audit');return r.data===true;}
  const result=await executeRequest(request,prepared||boundedPrompt('General care',message,ctx.data,items),store,provider,text=>emitted.push(text));
  return Response.json({state:result,calls,identity:prepared?.identity,countHash,generationHash,imageCount:images.length,rawUsage,hook,emitted:emitted.join(''),guards,pet:q.pet});
 }catch(e){return Response.json({error:'c5_execution_unavailable',diagnostic,reason:e instanceof Error?e.message:'other',guards},{status:400});}
});
