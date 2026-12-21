import assert from 'node:assert/strict';
import {execFileSync,spawn} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {randomUUID,randomBytes,createHmac,createHash} from 'node:crypto';
import {imageAuthority} from '../functions/_shared/furgo-ai-image-authority.ts';
import {durableImageWriter} from '../functions/_shared/furgo-ai-image-writer.ts';
import {supabaseImageStorage} from '../functions/_shared/furgo-ai-supabase-storage.ts';
import {uploadPrivateImage,signPrivateImage} from '../functions/_shared/furgo-ai-image-storage.ts';
import {cleanupImage} from '../functions/_shared/furgo-ai-image-cleanup.ts';
const DB='furgo-wp068b1-db',STORAGE='furgo-wp068b1-storage',A='99000000-0000-4000-8000-000000000001',B='99000000-0000-4000-8000-000000000002',DIRECTOR='99000000-0000-4000-8000-000000000003',PET='99000000-0000-4000-8000-000000000011',BPET='99000000-0000-4000-8000-000000000013';
const cmd=(args,input)=>execFileSync('docker',args,{input,encoding:'utf8',stdio:['pipe','pipe','pipe']}).trim();
const sql=q=>cmd(['exec','-i',DB,'psql','-XAtq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','postgres'],q).split('\n').at(-1);
const secret=JSON.parse(cmd(['inspect','--format','{{json .Config.Env}}','furgo-wp068b1-auth'])).find(x=>x.startsWith('GOTRUE_JWT_SECRET=')).slice(18);
const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
function jwt(role,sub){const h=enc({alg:'HS256',typ:'JWT'}),p=enc({role,...(sub?{sub}:{}),exp:Math.floor(Date.now()/1000)+3600});return h+'.'+p+'.'+createHmac('sha256',secret).update(h+'.'+p).digest('base64url')}
const resumePath=process.argv[2]==='--resume'?process.argv[3]:null;
const checkpoint=resumePath?readFileSync(resumePath,'utf8'):null;
const token=jwt('service_role');let verifier={id:randomUUID(),secret:randomBytes(32).toString('hex')};
const bytes=Buffer.from('ffd8ffe000104a46494600010100000100010000ffd9','hex'),digest=createHash('sha256').update(bytes).digest('hex');
let storageWrites=0,cascadeOnWrite=false,resumedReceipt=false;
const transport=`let s='';process.stdin.on('data',x=>s+=x);process.stdin.on('end',async()=>{try{const x=JSON.parse(s),r=await fetch('http://127.0.0.1:'+x.port+x.path,{method:x.method,headers:x.headers,redirect:'error',body:x.body===null?undefined:Buffer.from(x.body,'base64'),signal:AbortSignal.timeout(10000)});console.log(JSON.stringify({status:r.status,body:await r.text()}))}catch(e){console.error(e.message);process.exit(1)}});`;
async function fetcher(url,options={}){
 const u=new URL(url),rest=u.pathname.startsWith('/rest/v1/'),path=u.pathname.replace(rest?'/rest/v1':'/storage/v1','')+u.search;
 if(options.method==='POST'&&u.pathname.startsWith('/storage/v1/object/furgo-ai-images/')){
  storageWrites++;const p=decodeURIComponent(u.pathname.split('/object/furgo-ai-images/')[1]);
  assert.equal(sql(`select count(*) from furgo_ai.image_writers w join furgo_ai.image_writer_dispatches d on d.writer_id=w.id where w.object_path='${p}'`),'1');
  console.log('DURABLE CONSUMED PERMIT BEFORE REAL STORAGE HTTP',p);
  if(cascadeOnWrite){cascadeOnWrite=false;const cap=sql('select reserved_bytes from furgo_ai.image_capacity');console.log('ACTUAL ACCOUNT CASCADE',sql(`delete from auth.users where id='${A}' returning id;`));assert.equal(sql('select reserved_bytes from furgo_ai.image_capacity'),cap);console.log('POST CASCADE DURABLE WRITERS',sql(`select jsonb_agg(to_jsonb(w)) from furgo_ai.image_writers w where user_id='${A}'`));const attempt=sql(`select attachment_id from furgo_ai.image_writers where object_path='${p}'`);assert.equal((await rpc('furgo_ai_image_upload_outcome',{p_id:attempt,p_path:p,p_outcome:'uncertain'})).body,'uncertain');assert.equal((await rpc('furgo_ai_image_upload_outcome',{p_id:attempt,p_path:p,p_outcome:'settled'})).body.code,'55000');assert.equal((await rpc('furgo_ai_image_cleanup_claim',{p_id:attempt,p_path:p})).body.code,'55000');assert.equal(sql('select reserved_bytes from furgo_ai.image_capacity'),cap);console.log('PASS unresolved dispatched writer cannot settle or claim cleanup after account cascade');}
 }
 const input=JSON.stringify({port:rest?3000:5000,path,method:options.method||'GET',headers:options.headers||{},body:options.body===undefined?null:Buffer.from(options.body).toString('base64')});
 const result=await new Promise((resolve,reject)=>{const c=spawn('docker',['exec','-i',STORAGE,'node','-e',transport],{stdio:['pipe','pipe','pipe']});let out='',err='';c.stdout.on('data',s=>out+=s);c.stderr.on('data',s=>err+=s);c.on('error',reject);c.on('close',code=>code?reject(Error(err)):resolve(JSON.parse(out)));c.stdin.end(input)});
 console.log('HTTP',options.method||'GET',u.pathname,result.status,u.pathname.includes('/object/sign/')?'[signed response redacted]':result.body);
 return new Response(result.body,{status:result.status});
}
async function rpc(name,args,bearer=token){const r=await fetcher('http://local/rest/v1/rpc/'+name,{method:'POST',headers:{Authorization:'Bearer '+bearer,'Content-Type':'application/json'},body:JSON.stringify(args)});return {status:r.status,body:await r.json()}}
const client=bearer=>({async rpc(n,a){const r=await rpc(n,a,bearer);return r.status===200?{data:r.body,error:null}:{data:null,error:true}}});
const authority=owner=>imageAuthority(owner,client(jwt('authenticated',owner)),client(token));
const storage=supabaseImageStorage('http://local',token,fetcher),receipts=[];
function writer(owner,overrides={}){const a=authority(owner);return durableImageWriter('http://local',token,verifier,{...a,...overrides,receipt:async p=>{receipts.push(p);await a.receipt(p)}},fetcher)}
const financial=()=>sql("select jsonb_build_array("+['furgo_ai.financial_ledger','furgo_ai.executions','furgo_ai.execution_entries','public.pet_assistant_energy_accounts','public.pet_assistant_energy_ledger','public.pet_assistant_energy_reservations','furgo_ai.legacy_reset_reservations'].map(t=>`(select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from ${t} t)`).join(',')+");");
const images=[];const baseline=checkpoint?JSON.parse(checkpoint.split('\n').find(l=>l.startsWith('BASELINE ')).slice(9)):JSON.parse(sql("select jsonb_build_object('capacity',(select to_jsonb(c) from furgo_ai.image_capacity c),'services',(select jsonb_object_agg(service_id,active_version) from furgo_ai.services),'consent',(select jsonb_object_agg(service_id,coalesce(version,'')) from furgo_ai.consent_required),'users',(select count(*) from auth.users where id::text like '99000000-0000-4000-8000-%'));"));
assert.equal(baseline.capacity.reserved_bytes,0);assert.equal(baseline.users,0);console.log('BASELINE',JSON.stringify(baseline));
// Use exact installed argument names through a SQL fixture creator; all writer/receipt calls are HTTP.
function receiptRequest(owner,service,pet){return JSON.parse(sql(`set role service_role;select public.furgo_ai_begin_context_request('${owner}','${service}','${pet}','${randomUUID()}','instant',repeat('a',64));`))}
async function create(owner,service,pet){const r=receiptRequest(owner,service,pet),id=randomUUID();const reg=await authority(owner).register(owner,r.id,id,22);const x={owner,id,path:reg.path,request:r.id};images.push(x);return x}
async function clean(x){const before=Number(sql('select reserved_bytes from furgo_ai.image_capacity')),a=authority(x.owner);let grant;
 await cleanupImage(x.id,x.path,async(p,i)=>{grant=JSON.parse(sql(`set role service_role;select public.furgo_ai_image_cleanup_claim('${p}','${i}');`));return grant},async p=>{await storage.remove(p);assert.equal(await storage.exists(p),false)},async(p,i,t,g)=>{assert.equal((await rpc('furgo_ai_image_cleanup_ack',{p_path:p,p_id:i,p_token:t,p_generation:g})).body,true)});
 assert.equal(Number(sql('select reserved_bytes from furgo_ai.image_capacity')),before-22);assert.equal((await rpc('furgo_ai_image_cleanup_ack',{p_path:x.path,p_id:x.id,p_token:grant.token,p_generation:grant.generation})).body,true);assert.equal(Number(sql('select reserved_bytes from furgo_ai.image_capacity')),before-22);console.log('CONFIRMED CLEANUP EXACTLY ONCE',x.id,before,before-22);
}
try{
 sql("update furgo_ai.services s set active_version=(select max(c.version) from furgo_ai.config_versions c where c.service_id=s.service_id);");
 if(!checkpoint)sql(readFileSync(new URL('./furgo_ai_image_acceptance_local.sql',import.meta.url),'utf8').split('-- Run with psql')[0].replaceAll('wp05-local-v1','wp068b1-connected-'+randomUUID())+'\ncommit;');
 if(checkpoint){
  assert.equal(checkpoint.includes('DURABLE CONSUMED PERMIT BEFORE REAL STORAGE HTTP'),false);
  assert.equal(sql('select reserved_bytes from furgo_ai.image_capacity'),'22');
  const receiptCount=Number(sql('select count(*) from furgo_ai.image_terminal_receipts'));assert.ok([0,1].includes(receiptCount));resumedReceipt=receiptCount===1;
  assert.equal(sql("select count(*) from storage.objects where bucket_id='furgo-ai-images'"),String(receiptCount));
  assert.equal(sql('select count(*) from furgo_ai.image_writer_dispatches'),'1');
  if(resumedReceipt){
   assert.equal(sql('select state from furgo_ai.image_upload_attempts'),'settled');
   receipts.push(JSON.parse(sql("select jsonb_build_object('writer',w.id,'attempt',w.attachment_id,'nonce',w.nonce,'token',r.dispatch_token,'verifier',r.verifier_id,'receipt',r.receipt_id,'object',r.object_id,'version',r.object_version,'status',r.http_status,'signature',r.signature) from furgo_ai.image_terminal_receipts r join furgo_ai.image_writers w on w.id=r.writer_id")));
  }
  verifier=JSON.parse(sql("select jsonb_build_object('id',id,'secret',encode(secret,'hex')) from furgo_ai.image_receipt_verifiers"));
  sql(`update furgo_ai.consent_required c set version=(select e.version from furgo_ai.consent_events e where e.service_id=c.service_id and e.user_id='${A}' order by e.id desc limit 1);update furgo_ai.image_capacity set limit_bytes=10000;`);
  console.log(resumedReceipt?'RESUMED existing verified terminal receipt; no repeat Storage write':'RESUMED exact pre-Storage checkpoint; no permit reissue, no settlement assertion');
 }else sql(`insert into furgo_ai.image_receipt_verifiers(id,secret) values('${verifier.id}',decode('${verifier.secret}','hex'));update furgo_ai.image_capacity set limit_bytes=10000;`);
 const fin=financial();const controlWallet=sql(`select to_jsonb(w) from furgo_ai.energy_wallets w where user_id='${B}' and service_id='nutritionist'`);
 if(!checkpoint)for(const [role,sub] of [['anon',null],['authenticated',B],['authenticated',DIRECTOR]]){
  for(const name of ['furgo_ai_image_writer_prepare','furgo_ai_image_writer_dispatch','furgo_ai_image_terminal_receipt']){const args=name.endsWith('prepare')?{p_user:A,p_id:randomUUID(),p_path:'private-sentinel',p_sha256:digest}:name.endsWith('dispatch')?{p_user:A,p_writer:randomUUID(),p_nonce:randomUUID()}:{p_writer:randomUUID(),p_attempt:randomUUID(),p_nonce:randomUUID(),p_token:randomUUID(),p_verifier:verifier.id,p_receipt:randomUUID(),p_object:randomUUID(),p_version:randomUUID(),p_status:200,p_signature:'0'.repeat(64)};const r=await rpc(name,args,jwt(role,sub));assert.ok([401,403].includes(r.status));assert.equal(JSON.stringify(r.body).includes('private-sentinel'),false);assert.equal(JSON.stringify(r.body).includes(verifier.secret),false)}
 }
 let first,grant,dispatch;const aa=authority(A);
 if(checkpoint){
  const data=line=>JSON.parse(checkpoint.split('\n').find(l=>l.startsWith(line)).slice(line.length));
  grant=data('HTTP POST /rest/v1/rpc/furgo_ai_image_writer_prepare 200 ');
  dispatch=data('HTTP POST /rest/v1/rpc/furgo_ai_image_writer_dispatch 200 ');
  first={owner:A,id:grant.attempt,path:grant.path};images.push(first);
  assert.equal(sql(`select count(*) from furgo_ai.image_writer_dispatches d join furgo_ai.image_writers w on w.id=d.writer_id where w.id='${grant.writer}' and d.token='${dispatch.token}' and w.attachment_id='${first.id}'`),'1');
 }else{
  first=await create(A,'nutritionist',PET);
  assert.equal((await rpc('furgo_ai_image_writer_prepare',{p_user:B,p_id:first.id,p_path:first.path,p_sha256:digest})).body.code,'42501');
  assert.equal((await rpc('furgo_ai_image_upload_outcome',{p_id:first.id,p_path:first.path,p_outcome:'settled'})).body.code,'55000');
  grant=await aa.prepare(A,first.id,first.path,digest);
  const concurrent=await Promise.all([rpc('furgo_ai_image_writer_dispatch',{p_user:A,p_writer:grant.writer,p_nonce:grant.nonce}),rpc('furgo_ai_image_writer_dispatch',{p_user:A,p_writer:grant.writer,p_nonce:grant.nonce})]);
  assert.deepEqual(concurrent.map(r=>r.status).sort(),[200,500]);assert.equal(concurrent.find(r=>r.status===500).body.code,'55000');console.log('PASS actual concurrent HTTP dispatch exactly one winner');
  dispatch=concurrent.find(r=>r.status===200).body;
 }
 if(!resumedReceipt)assert.equal((await rpc('furgo_ai_image_upload_outcome',{p_id:first.id,p_path:first.path,p_outcome:'settled'})).body.code,'55000');
 // Deliver the actual winning RPC grant to the paused one-shot coordinator, then dispatch bytes once.
 if(!resumedReceipt){await writer(A,{prepare:async()=>grant,dispatch:async()=>dispatch}).write(A,first.id,first.path,bytes);await aa.outcome(first.id,first.path,'settled');await aa.authorize(A,first.id,'finalize');}
 else assert.equal(sql(`select created_at<clock_timestamp()-interval '1 hour' and state='pending' from furgo_ai.image_attachments where id='${first.id}'`),'t');
 const oldWrites=storageWrites;await assert.rejects(writer(A).write(A,first.id,first.path,bytes));assert.equal(storageWrites,oldWrites);
 const proof=receipts[0];await aa.receipt(proof);
 const args=p=>({p_writer:p.writer,p_attempt:p.attempt,p_nonce:p.nonce,p_token:p.token,p_verifier:p.verifier,p_receipt:p.receipt,p_object:p.object,p_version:p.version,p_status:p.status,p_signature:p.signature});
 for(const mutation of [{writer:randomUUID()},{attempt:randomUUID()},{nonce:randomUUID()},{token:randomUUID()},{verifier:randomUUID()},{status:500},{signature:'0'.repeat(64)}]){
  const p={...proof,...mutation};
  if(!('signature' in mutation))p.signature=createHmac('sha256',Buffer.from(verifier.secret,'hex')).update(['furgo-image-terminal-v1',p.verifier,p.writer,p.attempt,first.path,p.nonce,p.token,digest,'22',p.object,p.version,String(p.status),p.receipt].join('\n')).digest('hex');
  assert.equal((await rpc('furgo_ai_image_terminal_receipt',args(p))).body.code,'42501');
 }
 const conflict={...proof,receipt:randomUUID()};conflict.signature=createHmac('sha256',Buffer.from(verifier.secret,'hex')).update(['furgo-image-terminal-v1',conflict.verifier,conflict.writer,conflict.attempt,first.path,conflict.nonce,conflict.token,digest,'22',conflict.object,conflict.version,'200',conflict.receipt].join('\n')).digest('hex');
 assert.equal((await rpc('furgo_ai_image_terminal_receipt',args(conflict))).body.code,'55000');
 console.log('PASS actual HTTP duplicate receipt idempotent; forged, stale, wrong writer/attempt/verifier/token and conflicting signed receipt denied');
 const r=receiptRequest(B,'nutritionist',BPET),control={owner:B,id:randomUUID(),path:'',request:r.id};images.push(control);
 const png=new Uint8Array(57);png.set([137,80,78,71,13,10,26,10]);const view=new DataView(png.buffer);view.setUint32(8,13);png.set(Buffer.from('IHDR'),12);view.setUint32(16,16);view.setUint32(20,8);png.set(Buffer.from('IDAT'),37);png.set(Buffer.from('IEND'),49);
 const image={width:16,height:8,quality:0,autoOrient(){},strip(){},resize(){},write(f,fn){return fn(bytes)}};
 const magick={ImageMagick:{read(b,f,fn){return fn(image)}},MagickFormat:{Png:'png',Jpeg:'jpeg'},ResourceLimits:{}};
 const ba=authority(B),wrapped={...ba,register:async(...args)=>{const reg=await ba.register(...args);control.path=reg.path;return reg}};
 await uploadPrivateImage(B,r.id,control.id,png,magick,wrapped,writer(B));
 console.log('PASS full uploadPrivateImage processing/register/permit/receipt/settlement/finalization pipeline');
 const late=await create(A,'pet_assistant',PET);cascadeOnWrite=true;await writer(A).write(A,late.id,late.path,bytes);await aa.outcome(late.id,late.path,'settled');await assert.rejects(aa.authorize(A,late.id,'finalize'));
 assert.equal(sql(`select count(*) from furgo_ai.image_writers where user_id='${A}'`),'2');assert.equal(sql(`select count(*) from furgo_ai.image_terminal_receipts r join furgo_ai.image_writers w on w.id=r.writer_id where w.user_id='${A}'`),'2');assert.equal(sql(`select count(*) from furgo_ai.image_attachments where user_id='${A}'`),'0');
 for(const x of [first,late])await clean(x);
 assert.equal(await storage.exists(control.path),true);const signed=await signPrivateImage(B,control.id,authority(B),storage);assert.equal((await fetcher(signed,{method:'GET'})).status,200);assert.equal(financial(),fin);assert.equal(sql(`select to_jsonb(w) from furgo_ai.energy_wallets w where user_id='${B}' and service_id='nutritionist'`),controlWallet);
 console.log('PASS durable actual Storage receipts after account/attachment/pet cascades; no resurrection; signed isolation retrieval; financial and execution snapshots');
 await authority(B).authorize(B,control.id,'delete');await clean(control);assert.equal(storageWrites+(resumedReceipt?1:0),3);console.log('PASS exactly three Storage writes, three unique consumed permits, three authenticated terminal receipts');
}catch(e){console.error('TEST ERROR',e.stack);process.exitCode=1}
finally{
 for(const [s,v] of Object.entries(baseline.services))sql(`update furgo_ai.services set active_version=${Number(v)} where service_id='${s}'`);
 for(const [s,v] of Object.entries(baseline.consent))sql(`update furgo_ai.consent_required set version=${v?"'"+v.replaceAll("'","''")+"'":'null'} where service_id='${s}'`);
 sql('update furgo_ai.image_capacity set limit_bytes=0');
 if(sql('select reserved_bytes from furgo_ai.image_capacity')==='0')sql(`delete from auth.users where id in ('${A}','${B}','${DIRECTOR}')`);
 console.log('FINAL QA STATE',sql("select jsonb_build_object('capacity',(select to_jsonb(c) from furgo_ai.image_capacity c),'objects',(select count(*) from storage.objects where bucket_id='furgo-ai-images'),'writers',(select count(*) from furgo_ai.image_writers),'dispatches',(select count(*) from furgo_ai.image_writer_dispatches),'receipts',(select count(*) from furgo_ai.image_terminal_receipts),'cleanup',(select jsonb_agg(to_jsonb(q)) from furgo_ai.image_cleanup_queue q),'rollouts',(select jsonb_object_agg(s.service_id,c.rollout) from furgo_ai.services s join furgo_ai.config_versions c on c.service_id=s.service_id and c.version=s.active_version));"));
}
