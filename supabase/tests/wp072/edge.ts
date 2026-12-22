// Isolated local QA only. Never deployed; no real provider transport or eligibility override.
import {handleAi} from '../../functions/_shared/furgo-ai-handler.ts';
import {validateEnvelope,beginAiRequest,requestFingerprint} from '../../functions/_shared/furgo-ai-foundation.ts';
import {prepareImageInput,privateImageReader} from '../../functions/_shared/furgo-ai-image-input.ts';
import {imageAuthority} from '../../functions/_shared/furgo-ai-image-authority.ts';
import {imageExecutionStore} from '../../functions/_shared/furgo-ai-execution-store.ts';
import {executeRequest} from '../../functions/_shared/furgo-ai-engine.ts';
import {safetyFilteredProvider} from '../../functions/_shared/furgo-ai-safety.ts';
import {smartActions} from '../../functions/_shared/furgo-ai-actions.ts';
const base=Deno.env.get('SUPABASE_URL')!,serviceKey=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const mapping=new Set(['furgo_ai_record_image_count','furgo_ai_reserve_image_execution','furgo_ai_claim_image_dispatch']);
const mockFactory=(_key:string)=>({async *execute(_mode:any,input:string,_max:number,signal?:AbortSignal){
 const message=JSON.parse(input).message as string;
 if(message.includes('unsafe-output')){yield{type:'text' as const,text:'Give 25 mg of medication immediately.'};yield{type:'terminal' as const,status:'completed' as const,usage:{input:1000,cached:500,output:100}};return;}
 for(let i=0;i<4;i++){await new Promise(r=>setTimeout(r,message.includes('slow')?3000:80));if(signal?.aborted){yield{type:'terminal' as const,status:'cancelled' as const,usage:{input:100,cached:0,output:0}};return;}yield{type:'text' as const,text:i===0?'**Safe local mock response**\nHello 你好 Selamat pagi.\n':'General pet care information. '};}
 yield{type:'terminal' as const,status:message.includes('limit')?'limit' as const:'completed' as const,usage:{input:1000,cached:500,output:100}};
}});
export async function chat(req:Request,svc:'pet_assistant'|'nutritionist'){
 if(req.headers.get('x-wp072-fixture-key')!==Deno.env.get('WP072_FIXTURE_KEY'))return new Response(null,{status:401});
 let body:any;try{body=await req.clone().json()}catch{return new Response(null,{status:400})}
 if(body.action==='production_prepare_probe')return handleAi(new Request(req,{body:JSON.stringify({...body,action:'prepare_images'})}),svc,n=>Deno.env.get(n),mockFactory);
 if(body.action!=='prepare_images'&&!body.imageIds?.length)return handleAi(req,svc,n=>Deno.env.get(n),mockFactory);
 const bearer=req.headers.get('authorization')||'';
 const auth=await fetch(base+'/auth/v1/user',{headers:{Authorization:bearer}});if(!auth.ok)return new Response(null,{status:401});const user=(await auth.json()).id;
 async function raw(name:string,args:Record<string,unknown>,token='Bearer '+serviceKey,schema='public'){
  const url=schema==='public'?base+'/rest/v1':'http://127.0.0.1:3001';
  const r=await fetch(url+'/rpc/'+name,{method:'POST',headers:{Authorization:token,'Content-Type':'application/json','Content-Profile':schema,'Accept-Profile':schema},body:JSON.stringify(args)});
  const data=await r.json().catch(()=>null);return {data:r.ok?data:null,error:r.ok?null:data?.code||r.status};
 }
 const userClient={rpc:(n:string,a:Record<string,unknown>)=>raw(n,a,bearer),auth:{getUser:async()=>({data:{user:{id:user}},error:null})}};
 const server={async rpc(n:string,a:Record<string,unknown>){if(mapping.has(n)){const denied=await raw(n,a);if(denied.error!=='42501')throw Error('production_gate_changed');return raw(n,a,'Bearer '+serviceKey,'c5qa')}return raw(n,a);}};
 try{
  const input=validateEnvelope(body);if(input.service!==svc)throw Error('service');
  let receipt:any;
  if(body.action==='continue_paused'||body.continuationAction==='continue_paused'){
   const result=await raw('furgo_ai_begin_paused',{p_user:user,p_service:svc,p_pet:input.petId??null,p_client_request_id:input.clientRequestId,p_mode:input.mode,p_fingerprint:await requestFingerprint({...input,parentId:undefined}),p_parent:body.parentId});if(result.error)throw Error('continuation');receipt=result.data;
  }else receipt=await beginAiRequest(input,userClient,server);
  const capability=await userClient.rpc('furgo_ai_chat_state',{p_service:svc,p_pet:input.petId??null});
  if(capability.error||capability.data?.images_available!==false)throw Error('production_gate_changed');
  if(body.action==='prepare_images')return Response.json({id:receipt.id,conversationId:receipt.conversation_id,petId:receipt.selected_pet_id});
  if(receipt.id!==body.preparedRequestId||receipt.conversation_id!==body.preparedConversationId)throw Error('prepared_identity');
  const pet=receipt.selected_pet_id??input.petId??null;
  const authority=imageAuthority(user,userClient,server);
  const prepared=await prepareImageInput({user,request:receipt.id,service:svc,mode:input.mode,pet},body.imageIds,
   'Provide general read-only pet care information.',input.message,{},[],authority,async(_,id)=>{const result=await raw('integrity',{p_user:user,p_request:receipt.id,p_image:id},'Bearer '+serviceKey,'c5qa');if(result.error)throw Error('integrity');return result.data;},privateImageReader(base,serviceKey));
  if(!input.parentId){const saved=await raw('furgo_ai_write_message',{p_user:user,p_request:receipt.id,p_role:'user',p_content:input.message,p_pet:pet});if(saved.error)throw Error('message');}
  const store=imageExecutionStore(server,user,authority,{async count(_input,identity){return{identity,inputTokens:1800}}});
  const provider=safetyFilteredProvider({async *execute(){throw Error('no_text_downgrade');},async *executePrepared(){
   const check=await raw('audit_dispatch',{p_request:receipt.id,p_identity:prepared.identity,p_payload_hash:prepared.identity},'Bearer '+serviceKey,'c5qa');if(check.error||!check.data)throw Error('claim');
   yield{type:'text' as const,text:'**Private image mock response**\nPrepared images were authorized for this exact request. 你好。'};
   yield{type:'terminal' as const,status:'completed' as const,usage:{input:1300,cached:300,output:120}};
  }});
  const metadata={safety:{readOnly:true},actions:smartActions(input.message,pet)};
  const encoder=new TextEncoder();let connected=true;
  return new Response(new ReadableStream({start(controller){const send=(e:unknown)=>{if(connected)try{controller.enqueue(encoder.encode('data: '+JSON.stringify(e)+'\n\n'))}catch{connected=false}};
   const task=(async()=>{try{send({type:'request',id:receipt.id,conversationId:receipt.conversation_id});send({type:'metadata',metadata});const state=await executeRequest(receipt.id,prepared,store,provider,t=>send({type:'text',text:t}));await raw('furgo_ai_store_response_metadata',{p_request:receipt.id,p_metadata:metadata});send({type:'state',state});}catch{send({type:'error',error:'unavailable'})}finally{if(connected)controller.close();}})();EdgeRuntime.waitUntil(task);
  },cancel(){connected=false}}),{headers:{'Content-Type':'text/event-stream','Cache-Control':'no-store'}});
 }catch(e){return Response.json({error:'qa_request_unavailable',reason:e instanceof Error?e.message:'unknown'},{status:400})}
}
