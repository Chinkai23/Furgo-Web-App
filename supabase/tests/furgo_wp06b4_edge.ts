// Disposable internal QA worker only. Never installed as a production/customer function.
import {prepareImageInput,privateImageReader,generationInput} from '../functions/_shared/furgo-ai-image-input.ts';
import {imageAuthority} from '../functions/_shared/furgo-ai-image-authority.ts';
import {imageExecutionStore} from '../functions/_shared/furgo-ai-execution-store.ts';
import {executeRequest} from '../functions/_shared/furgo-ai-engine.ts';
const token=Deno.env.get('TEST_TOKEN')!,user=Deno.env.get('TEST_USER')!;
const mapped=new Set(['furgo_ai_record_image_count','furgo_ai_reserve_image_execution','furgo_ai_claim_image_dispatch','integrity']);
let diagnostic:{name?:string;status?:number;code?:string}={};
const client={async rpc(name:string,args:Record<string,unknown>){const schema=mapped.has(name)?'b3qa':'public';const r=await fetch('http://127.0.0.1:3000/rpc/'+name,{method:'POST',headers:{Authorization:'Bearer '+token,apikey:token,'Content-Type':'application/json','Content-Profile':schema,'Accept-Profile':schema},body:JSON.stringify(args)});const body=await r.json().catch(()=>null);diagnostic={name,status:r.status,code:body?.code};return {data:r.ok?body:null,error:r.ok?null:r.status};}};
Deno.serve({hostname:'127.0.0.1',port:9100},async req=>{
 if(req.headers.get('authorization')!=='Bearer '+token)return new Response(null,{status:401});
 try{
  const {request,images}=await req.json();const a=imageAuthority(user,client,client);
  const c=await client.rpc('furgo_ai_image_count_context',{p_user:user,p_request:request,p_images:images});if(c.error)throw Error('context');
  const ctx=c.data;
  const p=await prepareImageInput({user,request,service:ctx.service,mode:ctx.mode,pet:ctx.pet},images,'General care instructions','Analyze all selected images',{species:'dog'},['Synthetic conversation'],a,
   async(_,image)=>{const r=await client.rpc('integrity',{p_user:user,p_request:request,p_image:image});if(r.error)throw Error('integrity');return r.data;},privateImageReader('http://127.0.0.1:5000',token,async(input,init)=>{const url=new URL(String(input));url.pathname=url.pathname.replace(/^\/storage\/v1/,'');return await fetch(url,init);}));
  let calls=0,countIdentity='';
  const store=imageExecutionStore(client,user,a,{async count(input,identity){if(input!==p.counting)throw Error('count mismatch');countIdentity=identity;return {identity,inputTokens:1800};}});
  const provider={async *execute(){throw Error('downgrade');},async *executePrepared(input:typeof p,max:number){if(input.identity!==countIdentity)throw Error('generation mismatch');const payload=generationInput(input,max);if(payload.store!==false)throw Error('store');calls++;yield {type:'text' as const,text:'Give 25 '};yield {type:'text' as const,text:'mg immediately.'};yield {type:'terminal' as const,status:'limit' as const,usage:{input:1300,cached:300,output:120,image_tokens:700,reasoning_tokens:30}};}};
  const state=await executeRequest(request,p,store,provider);
  return Response.json({state,calls,identity:p.identity,diagnostic});
 }catch(e){return Response.json({error:'qa_unavailable',diagnostic,reason:e instanceof Error&&['context','integrity','image_retrieval_failed','image_execution_unavailable','count_context_mismatch','image_unavailable'].includes(e.message)?e.message:'other'},{status:400});}
});
