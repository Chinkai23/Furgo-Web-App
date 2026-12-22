import {durableImageWriter} from '../_shared/furgo-ai-image-writer.ts';
import { loadImageProcessor } from './wasm.ts';
import { imageAuthority } from '../_shared/furgo-ai-image-authority.ts';
import { supabaseImageStorage } from '../_shared/furgo-ai-supabase-storage.ts';
import { uploadPrivateImage,signPrivateImage,deletePrivateImage } from '../_shared/furgo-ai-image-storage.ts';
import { inspectImage,type MagickApi } from '../_shared/furgo-ai-image-processing.ts';
import { readImageBody,withImageUploadSlot } from '../_shared/furgo-ai-image-body.ts';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;


Deno.serve(async(req:Request)=>{
 // Cross-origin customer access requires an explicitly configured exact origin.
 const origin=req.headers.get('origin'),approved=Deno.env.get('FURGO_AI_CUSTOMER_ORIGIN');
 const permitted=Boolean(origin&&approved&&origin===approved);
 const cors:Record<string,string>=permitted?{'Access-Control-Allow-Origin':origin!,'Vary':'Origin','Access-Control-Allow-Methods':'POST,OPTIONS','Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info,x-furgo-operation,x-furgo-image-id,x-furgo-request-id'}:{};
 const json=(status:number,data:unknown)=>Response.json(data,{status,headers:{...cors,'Cache-Control':'no-store'}});
 if(req.method==='OPTIONS')return new Response(null,{status:permitted?204:403,headers:cors});

 if(req.method!=='POST')return json(405,{error:'method_not_allowed'});
 const operation=req.headers.get('x-furgo-operation');const id=req.headers.get('x-furgo-image-id');const requestId=req.headers.get('x-furgo-request-id');
 if(!id||!uuid.test(id)||!['upload','view','delete'].includes(operation||'')||(operation==='upload'&&(!requestId||!uuid.test(requestId))))return json(400,{error:'invalid_request'});
 const auth=req.headers.get('authorization')||'';const url=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY'),secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!url||!anon||!secret||!/^Bearer \S+$/i.test(auth))return json(401,{error:'unauthorized'});
 try{
  const identity=await fetch(url+'/auth/v1/user',{headers:{apikey:anon,Authorization:auth}});if(!identity.ok)return json(401,{error:'unauthorized'});
  const user=(await identity.json()).id;if(typeof user!=='string'||!uuid.test(user))return json(401,{error:'unauthorized'});
  const client=(key:string,bearer:string)=>({async rpc(name:string,args:Record<string,unknown>){try{const r=await fetch(url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:key,Authorization:bearer,'Content-Type':'application/json'},body:JSON.stringify(args)});return r.ok?{data:await r.json(),error:null}:{data:null,error:true}}catch{return {data:null,error:true}}}});
  const authority=imageAuthority(user,client(anon,auth),client(secret,'Bearer '+secret));const storage=supabaseImageStorage(url,secret);
  if(operation==='view')return json(200,{url:await signPrivateImage(user,id,authority,storage)});
  if(operation==='delete'){await deletePrivateImage(user,id,authority,storage);return json(200,{deleted:true})}
  if(Deno.env.get('FURGO_AI_EXECUTION_ENABLED')!=='true')return json(503,{error:'service_unavailable'});
  await authority.preflight(user,requestId!);
  const writer=durableImageWriter(url,secret,{id:Deno.env.get('FURGO_AI_IMAGE_RECEIPT_KEY_ID')||'',secret:Deno.env.get('FURGO_AI_IMAGE_RECEIPT_SECRET')||''},authority);
  return await withImageUploadSlot(async()=>{
  const bytes=await readImageBody(req);
  inspectImage(bytes); // Reject invalid headers/size before cold WASM initialization.
  const processor = await loadImageProcessor();
  const result=await uploadPrivateImage(user,requestId!,id,bytes,processor as unknown as MagickApi,authority,writer);
  return json(200,result);
  });
 }catch{return json(400,{error:'image_unavailable'})}
});
