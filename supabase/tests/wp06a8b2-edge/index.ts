// Test-only loopback Edge Runtime probe. Never deploy this endpoint.
import {durableImageWriter} from './furgo-ai-image-writer.ts';
const token=Deno.env.get('TEST_SERVICE_JWT')!;
Deno.serve({hostname:'127.0.0.1',port:9000},async(req:Request)=>{
 if(req.headers.get('authorization')!=='Bearer '+token)return new Response(null,{status:401});
 const x=await req.json();if(!['success','drop','redirect','failure','reset'].includes(x.mode))return new Response(null,{status:400});
 const call=async(name:string,args:unknown)=>{const r=await fetch('http://127.0.0.1:3000/rpc/'+name,{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(args)});const data=await r.json();if(!r.ok)throw Error('rpc_'+data.code);return data};
 let receipts=0;
 const authority={prepare:(user:string,id:string,path:string,digest:string)=>call('furgo_ai_image_writer_prepare',{p_user:user,p_id:id,p_path:path,p_sha256:digest}),dispatch:(user:string,writer:string,nonce:string)=>call('furgo_ai_image_writer_dispatch',{p_user:user,p_writer:writer,p_nonce:nonce}),receipt:async(p:any)=>{await call('furgo_ai_image_terminal_receipt',{p_writer:p.writer,p_attempt:p.attempt,p_nonce:p.nonce,p_token:p.token,p_verifier:p.verifier,p_receipt:p.receipt,p_object:p.object,p_version:p.version,p_status:p.status,p_signature:p.signature});receipts++}};
 try{
  const writer=durableImageWriter('http://127.0.0.1:5100/'+x.mode,token,{id:Deno.env.get('TEST_VERIFIER_ID')!,secret:Deno.env.get('TEST_VERIFIER_SECRET')!},authority);
  const bytes=Uint8Array.from('ffd8ffe000104a46494600010100000100010000ffd9'.match(/../g)!,v=>parseInt(v,16));
  await writer.write(x.owner,x.id,x.path,bytes);await call('furgo_ai_image_upload_outcome',{p_id:x.id,p_path:x.path,p_outcome:'settled'});
  return Response.json({outcome:'settled',receipts,runtime:Deno.version});
 }catch(e){await call('furgo_ai_image_upload_outcome',{p_id:x.id,p_path:x.path,p_outcome:'uncertain'}).catch(()=>{});return Response.json({outcome:'uncertain',receipts,error:String(e),runtime:Deno.version})}
});
