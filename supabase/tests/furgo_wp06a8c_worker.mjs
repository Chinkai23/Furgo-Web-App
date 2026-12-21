// Test-only process running the unchanged production writer/authority/cleanup modules.
import {durableImageWriter} from './furgo-ai-image-writer.ts';
import {imageAuthority} from './furgo-ai-image-authority.ts';
import {supabaseImageStorage} from './furgo-ai-supabase-storage.ts';
import {cleanupImage} from './furgo-ai-image-cleanup.ts';
let resume;const emit=(kind,data={})=>process.send?.({kind,pid:process.pid,...data});
const pause=async(stage,data={})=>{emit('barrier',{stage,...data});await new Promise(r=>resume=r)};
let started=false;
process.on('message',async job=>{
 if(job.command==='continue_cleanup'){resume?.();return}if(started)return;started=true;
 const observed=async(url,options={})=>{emit('http_issue',{method:options.method||'GET',path:new URL(url).pathname});const r=await fetch(url,options);emit('http_response',{method:options.method||'GET',path:new URL(url).pathname,status:r.status,body:new URL(url).pathname.includes('/object/sign/')?'[signed]':await r.clone().text()});return r};
 const client=bearer=>({async rpc(name,args){const r=await observed('http://127.0.0.1:3000/rpc/'+name,{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+bearer,'Content-Type':'application/json'},body:JSON.stringify(args)});return r.ok?{data:await r.json(),error:null}:{data:null,error:true}}});
 const authority=imageAuthority(job.owner,client(job.userToken),client(job.token));
 const storage=supabaseImageStorage('http://127.0.0.1:5000',job.token,async(url,o)=>observed(url.replace('/storage/v1/','/'),o));
 try{
  if(job.mode==='upload'){
   const a={...authority,receipt:async p=>{await authority.receipt(p);if(job.crashPoint==='receipt')await pause('durable_receipt',{writer:p.writer,receipt:p.receipt})}};
   const writer=durableImageWriter(job.transport==='drop'?'http://127.0.0.1:5100/drop':'http://127.0.0.1:5000',job.token,job.verifier,a,async(url,o)=>observed(job.transport==='drop'?url:url.replace('/storage/v1/','/'),o));
   const bytes=Uint8Array.from('ffd8ffe000104a46494600010100000100010000ffd9'.match(/../g),v=>parseInt(v,16));
   try{await writer.write(job.owner,job.id,job.path,bytes)}catch(e){await authority.outcome(job.id,job.path,'uncertain').catch(()=>{});emit('finish',{result:'uncertain',error:String(e)});return}
   await authority.outcome(job.id,job.path,'settled');await authority.authorize(job.owner,job.id,'finalize');
   if(job.crashPoint==='settled')await pause('settled_before_cleanup');
   emit('finish',{result:'uploaded'});
  }else{
   await authority.outcome(job.id,job.path,'settled');
   await authority.authorize(job.owner,job.id,'delete');let grant;
   await cleanupImage(job.id,job.path,async(path,id)=>{const r=await client(job.token).rpc('furgo_ai_image_cleanup_claim',{p_path:path,p_id:id});if(r.error)throw Error('claim_unavailable');grant=r.data;if(job.barrier==='claim')await pause('claim_acquired',{grant});return grant},async path=>{await storage.remove(path);if(await storage.exists(path))throw Error('object_still_present')},async(path,id,token,generation)=>authority.acknowledge(path,id,token,generation));
   emit('finish',{result:'cleaned',grant});
  }
 }catch(e){emit('finish',{result:'rejected',error:String(e)})}
 finally{if(process.connected)process.send({kind:'done',pid:process.pid},()=>process.exit(0));else process.exit(0)}
});
