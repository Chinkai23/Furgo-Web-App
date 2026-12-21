import assert from 'node:assert/strict';
import {execFileSync, spawn} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {randomUUID,createHmac} from 'node:crypto';
import {scanReconciliationPage,reconciliationTransport} from '../functions/_shared/furgo-ai-image-reconciliation.ts';
import {cleanupImage} from '../functions/_shared/furgo-ai-image-cleanup.ts';
import {signPrivateImage} from '../functions/_shared/furgo-ai-image-storage.ts';
import {supabaseImageStorage} from '../functions/_shared/furgo-ai-supabase-storage.ts';
const DB='furgo-wp01-db-b1430001', STORAGE='furgo-b143-storage';
const user='99000000-0000-4000-8000-000000000001', pet='99000000-0000-4000-8000-000000000011';
function cmd(args,input){return execFileSync('docker',args,{input,encoding:'utf8',stdio:['pipe','pipe','pipe']}).trim()}
function sql(q){return cmd(['exec','-i',DB,'psql','-XAtq','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose','-U','supabase_admin','-d','postgres'],q).split('\n').at(-1)}
const service=q=>sql('set role service_role; '+q);
function denied(q,code){try{service(q);throw Error('unexpected authorization success')}catch(e){if(!String(e.stderr||e).includes(code))throw e; console.log('DENIED',code)}}
function snap(a){return JSON.parse(sql(`select jsonb_build_object('capacity',(select row_to_json(c) from furgo_ai.image_capacity c),'attachment',(select to_jsonb(a) from furgo_ai.image_attachments a where id='${a}'),'attempt',(select to_jsonb(t) from furgo_ai.image_upload_attempts t where attachment_id='${a}'),'cleanup',(select to_jsonb(q) from furgo_ai.image_cleanup_queue q where attachment_id='${a}'));`))}
const tables=['furgo_ai.energy_wallets','furgo_ai.financial_ledger','furgo_ai.executions','furgo_ai.execution_entries','public.pet_assistant_energy_accounts','public.pet_assistant_energy_ledger','public.pet_assistant_energy_reservations','furgo_ai.legacy_reset_reservations'];
const financial=()=>sql('select jsonb_build_array('+tables.map(t=>`(select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from ${t} t)`).join(',')+');');
const auth=JSON.parse(cmd(['inspect','--format','{{json .Config.Env}}','furgo-b143-auth']));
const secret=auth.find(x=>x.startsWith('GOTRUE_JWT_SECRET=')).slice(18);
const b=x=>Buffer.from(JSON.stringify(x)).toString('base64url'); const h=b({alg:'HS256',typ:'JWT'}),p=b({role:'service_role',exp:Math.floor(Date.now()/1000)+3600});
const token=h+'.'+p+'.'+createHmac('sha256',secret).update(h+'.'+p).digest('base64url');
const networkScript=`let s='';process.stdin.on('data',x=>s+=x);process.stdin.on('end',async()=>{try{let x=JSON.parse(s);let r=await fetch('http://127.0.0.1:5000'+x.path,{method:x.method,headers:x.headers,body:x.body?Buffer.from(x.body,'base64'):undefined});console.log(JSON.stringify({status:r.status,body:await r.text()}))}catch(e){console.error(String(e));process.exit(1)}});`;
let hold=null, arrived=null, resumed=null;
async function fetcher(url,options){
 if(options.method==='POST' && url.includes('/object/furgo-ai-images/') && hold){arrived();await hold;}
 const parsed=new URL(url);const path=parsed.pathname.replace(/^\/storage\/v1/,'')+parsed.search;
 const body=options.body===undefined?null:Buffer.from(options.body).toString('base64');
 const req=JSON.stringify({path,method:options.method,headers:options.headers,body});
 const result=await new Promise((resolve,reject)=>{const c=spawn('docker',['exec','-i',STORAGE,'node','-e',networkScript],{stdio:['pipe','pipe','pipe']});let out='',err='';c.stdout.on('data',x=>out+=x);c.stderr.on('data',x=>err+=x);c.on('error',reject);c.on('close',code=>code?reject(Error(err)):resolve(JSON.parse(out)));c.stdin.end(req)});
 console.log('STORAGE',options.method,path.split('?')[0],result.status,path.includes('/object/sign/')?'[signed response]':result.body);
 return new Response(result.body,{status:result.status});
}
const storage=supabaseImageStorage('http://local',token,fetcher);

const fixture=readFileSync(new URL('./furgo_ai_image_acceptance_local.sql',import.meta.url),'utf8').split('-- Run with psql')[0].replaceAll('wp05-local-v1','lifecycle-'+randomUUID());
const user2='99000000-0000-4000-8000-000000000002',pet2='99000000-0000-4000-8000-000000000012',pet3='99000000-0000-4000-8000-000000000013';
const initial=JSON.parse(sql(`select jsonb_build_object('capacity',(select row_to_json(c) from furgo_ai.image_capacity c),'services',(select jsonb_object_agg(service_id,active_version) from furgo_ai.services),'consent',(select jsonb_object_agg(service_id,coalesce(version,'')) from furgo_ai.consent_required),'fixture_users',(select count(*) from auth.users where id in ('${user}','${user2}','99000000-0000-4000-8000-000000000003')));`));
console.log('BASELINE',JSON.stringify(initial));assert.equal(initial.capacity.limit_bytes,0);assert.equal(initial.capacity.reserved_bytes,0);assert.equal(initial.fixture_users,0);
const images=[];let setup=false,failed=false;
try {
 sql("update furgo_ai.services s set active_version=(select max(c.version) from furgo_ai.config_versions c where c.service_id=s.service_id);");
 sql(fixture+'\ncommit;');setup=true;
 const assistantVersion=sql("select version from furgo_ai.consent_required where service_id='pet_assistant';");
 sql(`set role authenticated; select set_config('request.jwt.claim.sub','${user2}',false); select set_config('request.jwt.claims','{"sub":"${user2}","role":"authenticated"}',false); select public.furgo_ai_set_consent('pet_assistant','${assistantVersion}',true,true);`);
 sql('update furgo_ai.image_capacity set limit_bytes=10000;');
 const bytes=Buffer.from('ffd8ffe000104a46494600010100000100010000ffd9','hex');
 const scanSecret='synthetic-only-0123456789-0123456789-abcdef';let unknownPath=null,unknownWritten=false,writer=null;
 async function add(label,reserved=bytes.length,write=true){const receipt=JSON.parse(service(`select public.furgo_ai_begin_context_request('${user}','nutritionist','${pet}','${randomUUID()}','instant',repeat('a',64));`));const id=randomUUID(),reg=JSON.parse(service(`select public.furgo_ai_image_register('${user}','${receipt.id}','${id}',${reserved});`));const x={label,owner:user,id,path:reg.path,receipt,reserved};images.push(x);if(write){await storage.write(x.path,bytes,'image/jpeg');service(`select public.furgo_ai_image_upload_outcome('${id}','${x.path}','settled');select public.furgo_ai_image_authorize('${user}','${id}','finalize');`)}return x;}
 const valid=await add('valid'),queued=await add('cleanup'),missing=await add('missing'),mismatch=await add('mismatch',bytes.length+3),unresolved=await add('unresolved',bytes.length,false);
 service(`select public.furgo_ai_image_authorize('${user}','${queued.id}','delete');`);await storage.remove(missing.path);assert.equal(await storage.exists(missing.path),false);
 unknownPath='wp06a6r2a-'+randomUUID()+'/unknown.jpg';await storage.write(unknownPath,bytes,'image/jpeg');unknownWritten=true;
 let entered=new Promise(r=>arrived=r);hold=new Promise(r=>resumed=r);writer=storage.write(unresolved.path,bytes,'image/jpeg');await entered;
 const storageSnapshot=()=>sql(`select coalesce(jsonb_agg(to_jsonb(o) order by name),'[]') from storage.objects o where bucket_id='furgo-ai-images';`);const storageBefore=storageSnapshot();
 const before=financial(),dbBefore=sql(`select jsonb_build_object('capacity',(select to_jsonb(c) from furgo_ai.image_capacity c),'attachments',(select jsonb_agg(to_jsonb(a) order by id) from furgo_ai.image_attachments a where id in ('${valid.id}','${queued.id}','${missing.id}','${mismatch.id}','${unresolved.id}')),'attempts',(select jsonb_agg(to_jsonb(t) order by attachment_id) from furgo_ai.image_upload_attempts t where attachment_id in ('${valid.id}','${queued.id}','${missing.id}','${mismatch.id}','${unresolved.id}')),'queue',(select jsonb_agg(to_jsonb(q) order by attachment_id) from furgo_ai.image_cleanup_queue q where attachment_id in ('${valid.id}','${queued.id}','${missing.id}','${mismatch.id}','${unresolved.id}')));`);
 const esc=x=>"'"+x.replaceAll("'","''")+"'";const adapter=async(url,opts)=>{if(url.includes('/rest/v1/rpc/')){const x=JSON.parse(opts.body);const paths=x.p_paths===null?'null':'array['+x.p_paths.map(esc).join(',')+']::text[]';const after=x.p_after===null?'null':esc(x.p_after);const v=service(`select public.furgo_ai_reconciliation_read(${paths},${after},${x.p_limit});`);return new Response(v,{status:200,headers:{'Content-Type':'application/json'}})}return fetcher(url,opts)};
 const deps=reconciliationTransport('http://local',token,adapter);let cursor={phase:'storage',cursor:null},pages=0,findings=[];
 do{const out=await scanReconciliationPage(deps,scanSecret,cursor,2,30000);console.log('SCAN',JSON.stringify({...out,continuation:{phase:out.continuation.phase,cursor:out.continuation.cursor?'[withheld]':null}}));assert.equal(out.status,'advisory');assert.equal(out.consistentSnapshot,false);assert.equal(out.verifiedAvailableCapacity,null);findings.push(...out.findings);cursor=out.continuation;pages++;assert.ok(pages<30)}while(cursor.phase!=='done');
 const id=p=>createHmac('sha256',scanSecret).update(p).digest('hex');for(const [x,category] of [[valid,'valid_active'],[queued,'known_cleanup'],[missing,'missing_settled'],[mismatch,'size_mismatch'],[unresolved,'unresolved_writer'],[{path:unknownPath},'unknown_provenance']])assert.equal(findings.filter(f=>f.id===id(x.path)&&f.category===category).length,1,category);
 assert.ok(pages>=4);const incomplete=await scanReconciliationPage({...deps,list:async()=>{throw Error('injected failure')}},scanSecret,{phase:'storage',cursor:null},2,1000);assert.equal(incomplete.status,'incomplete');assert.equal(incomplete.traversalComplete,false);assert.equal(incomplete.verifiedAvailableCapacity,null);console.log('PASS listing failure incomplete');
 for(const role of ['anon','authenticated']){try{sql(`set role ${role};select public.furgo_ai_reconciliation_read(null,null,2);`);throw Error('unauthorized success')}catch(e){if(!String(e.stderr||e).includes('42501'))throw e;console.log('DENIED',role)}}
 const dbAfter=sql(`select jsonb_build_object('capacity',(select to_jsonb(c) from furgo_ai.image_capacity c),'attachments',(select jsonb_agg(to_jsonb(a) order by id) from furgo_ai.image_attachments a where id in ('${valid.id}','${queued.id}','${missing.id}','${mismatch.id}','${unresolved.id}')),'attempts',(select jsonb_agg(to_jsonb(t) order by attachment_id) from furgo_ai.image_upload_attempts t where attachment_id in ('${valid.id}','${queued.id}','${missing.id}','${mismatch.id}','${unresolved.id}')),'queue',(select jsonb_agg(to_jsonb(q) order by attachment_id) from furgo_ai.image_cleanup_queue q where attachment_id in ('${valid.id}','${queued.id}','${missing.id}','${mismatch.id}','${unresolved.id}')));`);assert.equal(dbBefore,dbAfter);assert.equal(storageSnapshot(),storageBefore);assert.equal(financial(),before);assert.equal(await storage.exists(unknownPath),true);assert.equal(await storage.exists(valid.path),true);assert.equal(snap(unresolved.id).attempt.state,'in_flight');console.log('PASS all six classifications, pagination, access control and unchanged database');
 resumed();hold=null;await writer;service(`select public.furgo_ai_image_upload_outcome('${unresolved.id}','${unresolved.path}','settled');`);console.log('WRITER observed HTTP completion; settled for teardown');
 // The test created this exact unknown object and observed its writer complete; no scanner decision authorizes deletion.
 await storage.remove(unknownPath);assert.equal(await storage.exists(unknownPath),false);unknownWritten=false;console.log('UNKNOWN FIXTURE manually removed by test owner after scan');

} catch(e){failed=true;console.error('TEST ERROR',e.stack)}
finally {
 try {
  // Teardown uses the ordinary attachment contract, not a simulated pet/account deletion.
  for(const x of images){
   const state=snap(x.id);if(!state.attempt || state.attempt.state!=='settled'){console.log('UNRESOLVED RETAINED',JSON.stringify(x));continue}
   if(!state.attachment || !state.cleanup || !state.cleanup.confirmed_at){
    if(state.attachment && !['deleted','expired'].includes(state.attachment.state)) service(`select public.furgo_ai_image_authorize('${x.owner}','${x.id}','delete');`);
    let grant;const before=Number(snap(x.id).capacity.reserved_bytes);
    await cleanupImage(x.id,x.path,async(p,i)=>{grant=JSON.parse(service(`select public.furgo_ai_image_cleanup_claim('${p}','${i}');`));return grant},async p=>{await storage.remove(p);assert.equal(await storage.exists(p),false)},async(p,i,t,g)=>assert.equal(service(`select public.furgo_ai_image_cleanup_ack('${p}','${i}','${t}',${g});`),'t'));
    assert.equal(Number(snap(x.id).capacity.reserved_bytes),before-x.reserved);assert.equal(service(`select public.furgo_ai_image_cleanup_ack('${x.path}','${x.id}','${grant.token}',${grant.generation});`),'t');assert.equal(Number(snap(x.id).capacity.reserved_bytes),before-x.reserved);console.log('TEARDOWN CLEANED',x.label,JSON.stringify(snap(x.id)));
   }
  }
  for(const [name,version] of Object.entries(initial.services))sql(`update furgo_ai.services set active_version=${Number(version)} where service_id='${name}';`);
  sql(`update furgo_ai.image_capacity set limit_bytes=${Number(initial.capacity.limit_bytes)};`);
  const cap=JSON.parse(sql('select row_to_json(c) from furgo_ai.image_capacity c;'));
  if(cap.reserved_bytes===0){
   for(const x of images)sql(`delete from furgo_ai.image_attachments where id='${x.id}'; delete from furgo_ai.image_cleanup_queue where attachment_id='${x.id}' and confirmed_at is not null; delete from furgo_ai.image_upload_attempts where attachment_id='${x.id}';`);
   for(const [name,version] of Object.entries(initial.consent))sql(`update furgo_ai.consent_required set version=${version?"'"+version.replaceAll("'","''")+"'":'null'} where service_id='${name}';`);
   if(setup)sql(`delete from auth.users where id in ('${user}','${user2}','99000000-0000-4000-8000-000000000003');`);
   console.log('RESTORED baseline closed capacity and disabled rollouts; synthetic fixtures removed');
  } else {failed=true;console.log('UNRESOLVED EVIDENCE RETAINED',JSON.stringify({images,cap}))}
 }catch(e){failed=true;console.error('TEARDOWN ERROR preserve evidence',e.stack);try{for(const [name,version] of Object.entries(initial.services))sql(`update furgo_ai.services set active_version=${Number(version)} where service_id='${name}';`);sql(`update furgo_ai.image_capacity set limit_bytes=${Number(initial.capacity.limit_bytes)};`)}catch(err){console.error('RESTORATION ERROR',err.stack)}}
}
process.exitCode=failed ? 1 : 0;
