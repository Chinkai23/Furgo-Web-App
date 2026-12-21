import assert from 'node:assert/strict';
import {execFileSync, spawn} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {randomUUID,createHmac} from 'node:crypto';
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
async function accessible(x){const signed=await signPrivateImage(x.owner,x.id,{authorize:async(o,i,a)=>JSON.parse(service(`select public.furgo_ai_image_authorize('${o}','${i}','${a}');`))},storage);assert.equal((await fetcher(signed,{method:'GET',headers:{}})).status,200);console.log('SIGNED RETRIEVAL PASS',x.label);}

const fixture=readFileSync(new URL('./furgo_ai_image_acceptance_local.sql',import.meta.url),'utf8').split('-- Run with psql')[0].replaceAll('wp05-local-v1','lifecycle-'+randomUUID());
const user2='99000000-0000-4000-8000-000000000002',pet3='99000000-0000-4000-8000-000000000013';
const recovery=process.argv[2]==='--resume-teardown'?process.argv[3]:null;
const initial=recovery?JSON.parse(readFileSync(recovery,'utf8').split('\n').find(l=>l.startsWith('BASELINE ')).slice(9)):JSON.parse(sql(`select jsonb_build_object('capacity',(select row_to_json(c) from furgo_ai.image_capacity c),'services',(select jsonb_object_agg(service_id,active_version) from furgo_ai.services),'consent',(select jsonb_object_agg(service_id,coalesce(version,'')) from furgo_ai.consent_required),'fixture_users',(select count(*) from auth.users where id in ('${user}','${user2}','99000000-0000-4000-8000-000000000003','99000000-0000-4000-8000-000000000004')));`));
console.log('BASELINE',JSON.stringify(initial));assert.equal(initial.capacity.limit_bytes,0);assert.equal(initial.capacity.reserved_bytes,0);assert.equal(initial.fixture_users,0);
const images=[];let setup=false,failed=false;
try {
 if(recovery){
  images.push(...JSON.parse(sql("select coalesce(jsonb_agg(jsonb_build_object('id',t.attachment_id,'path',t.object_path,'owner',a.user_id,'label','recovery')), '[]') from furgo_ai.image_upload_attempts t left join furgo_ai.image_attachments a on a.id=t.attachment_id where left(t.object_path,36) in ('99000000-0000-4000-8000-000000000001','99000000-0000-4000-8000-000000000002','99000000-0000-4000-8000-000000000004');"))); setup=true;
 } else {
 sql("update furgo_ai.services s set active_version=(select max(c.version) from furgo_ai.config_versions c where c.service_id=s.service_id);");
 sql(fixture+'\ncommit;');setup=true;
 const assistantVersion=sql("select version from furgo_ai.consent_required where service_id='pet_assistant';");
 sql(`set role authenticated; select set_config('request.jwt.claim.sub','${user2}',false); select set_config('request.jwt.claims','{"sub":"${user2}","role":"authenticated"}',false); select public.furgo_ai_set_consent('pet_assistant','${assistantVersion}',true,true);`);
 sql('update furgo_ai.image_capacity set limit_bytes=10000;');
 const bytes=Buffer.from('ffd8ffe000104a46494600010100000100010000ffd9','hex');
 const lateUser='99000000-0000-4000-8000-000000000004',latePet='99000000-0000-4000-8000-000000000014';
 async function add(owner,petId,serviceName,label,write=true){const receipt=JSON.parse(service(`select public.furgo_ai_begin_context_request('${owner}','${serviceName}','${petId}','${randomUUID()}','instant',repeat('a',64));`));const id=randomUUID(),reg=JSON.parse(service(`select public.furgo_ai_image_register('${owner}','${receipt.id}','${id}',${bytes.length});`));const x={owner,id,path:reg.path,receipt,label};images.push(x);if(write){await storage.write(x.path,bytes,'image/jpeg');service(`select public.furgo_ai_image_upload_outcome('${id}','${x.path}','settled');select public.furgo_ai_image_authorize('${owner}','${id}','finalize');`)}return x;}
 async function clean(x){const prior=snap(x.id).capacity.reserved_bytes;let grant;await cleanupImage(x.id,x.path,async(p,i)=>{grant=JSON.parse(service(`select public.furgo_ai_image_cleanup_claim('${p}','${i}');`));console.log('CLAIM',x.label,JSON.stringify(grant));return grant},async p=>{await storage.remove(p);assert.equal(await storage.exists(p),false)},async(p,i,t,g)=>assert.equal(service(`select public.furgo_ai_image_cleanup_ack('${p}','${i}','${t}',${g});`),'t'));assert.equal(snap(x.id).capacity.reserved_bytes,prior-bytes.length);service(`select public.furgo_ai_image_cleanup_ack('${x.path}','${x.id}','${grant.token}',${grant.generation});`);assert.equal(snap(x.id).capacity.reserved_bytes,prior-bytes.length);console.log('CLEANED',x.label,JSON.stringify(snap(x.id)));}
 const n=await add(user,pet,'nutritionist','settled_nutrition'),p=await add(user,pet,'pet_assistant','settled_assistant'),control=await add(user2,pet3,'nutritionist','independent');
 const retainedTables=tables.filter(t=>t!=='furgo_ai.energy_wallets');const retained=()=>sql('select jsonb_build_array('+retainedTables.map(t=>`(select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from ${t} t)`).join(',')+');');const financialBefore=retained(),controlBefore=snap(control.id).attachment;const controlWallet=sql(`select to_jsonb(w) from furgo_ai.energy_wallets w where user_id='${user2}' and service_id='nutritionist';`);
 console.log('BEFORE CASCADE',JSON.stringify(images.map(x=>({label:x.label,state:snap(x.id)}))));
 console.log('CASCADE settled actual auth.users DELETE',sql(`delete from auth.users where id='${user}' returning id;`));assert.equal(sql(`select count(*) from auth.users where id='${user}'`),'0');
 for(const x of [n,p]){const state=snap(x.id);console.log('AFTER ACCOUNT CASCADE',x.label,JSON.stringify(state));assert.equal(state.attachment,null);assert.equal(state.attempt.state,'settled');assert.ok(state.cleanup&&!state.cleanup.confirmed_at);for(const action of ['view','finalize'])denied(`select public.furgo_ai_image_authorize('${x.owner}','${x.id}','${action}');`,'42501');await clean(x)}
 assert.deepEqual(snap(control.id).attachment,controlBefore);assert.equal(await storage.exists(control.path),true);await accessible(control);assert.equal(retained(),financialBefore);assert.equal(sql(`select to_jsonb(w) from furgo_ai.energy_wallets w where user_id='${user2}' and service_id='nutritionist';`),controlWallet);console.log('PASS settled account cascade and customer isolation');
 sql(`insert into auth.users(id,email,email_confirmed_at) values ('${lateUser}','account-late@example.test',now());insert into furgo_registration.legacy_accounts(user_id) values ('${lateUser}');insert into public.pet_profiles(id,user_id,name,species,weight_kg,birth_date,birth_date_type,neutered) values ('${latePet}','${lateUser}','Late Synthetic Dog','Dog',10,'2020-01-01','birthday',true);`);
 const consent=sql("select version from furgo_ai.consent_required where service_id='nutritionist'");sql(`set role authenticated;select set_config('request.jwt.claim.sub','${lateUser}',false);select set_config('request.jwt.claims','{"sub":"${lateUser}","role":"authenticated"}',false);select public.furgo_ai_set_consent('nutritionist','${consent}',true,true);`);
 const u=await add(lateUser,latePet,'nutritionist','unresolved',false);let entered=new Promise(r=>arrived=r);hold=new Promise(r=>resumed=r);const writer=storage.write(u.path,bytes,'image/jpeg');await entered;const cap=snap(u.id).capacity.reserved_bytes;console.log('BEFORE UNRESOLVED CASCADE',JSON.stringify(snap(u.id)));
 console.log('CASCADE unresolved actual auth.users DELETE',sql(`delete from auth.users where id='${lateUser}' returning id;`));let state=snap(u.id);console.log('AFTER UNRESOLVED ACCOUNT CASCADE',JSON.stringify(state));assert.equal(state.attachment,null);assert.equal(state.attempt.state,'in_flight');assert.ok(state.cleanup&&!state.cleanup.confirmed_at);assert.equal(state.capacity.reserved_bytes,cap);denied(`select public.furgo_ai_image_cleanup_claim('${u.path}','${u.id}');`,'55000');
 for(const action of ['view','finalize'])denied(`select public.furgo_ai_image_authorize('${lateUser}','${u.id}','${action}');`,'42501');
 resumed();hold=null;await writer;assert.equal(await storage.exists(u.path),true);console.log('WRITER observed successful late Storage response after account cascade');denied(`select public.furgo_ai_image_authorize('${lateUser}','${u.id}','finalize');`,'42501');assert.equal(snap(u.id).attachment,null);service(`select public.furgo_ai_image_upload_outcome('${u.id}','${u.path}','settled');`);await clean(u);assert.equal(retained(),financialBefore);assert.equal(await storage.exists(control.path),true);await accessible(control);console.log('PASS unresolved account cascade, definitive settlement and trusted cleanup');
 sql(readFileSync(new URL('./furgo_wp06a7_financial_retention.sql',import.meta.url),'utf8'));console.log('PASS rolled-back financial retention and immutable DELETE denial probe');
 const guards=sql("select count(*) from pg_trigger where tgname in ('immutable_financial','guard_legacy_ledger','guard_legacy_accounts','guard_legacy_reservations') and tgenabled='O';");assert.equal(guards,'4');console.log('PASS financial snapshots unchanged; immutable and legacy guards enabled. Ledger-linked account deletion compatibility remains WP09 gate');

 }
} catch(e){failed=true;console.error('TEST ERROR',e.stack)}
finally {
 try {
  // Teardown uses the ordinary attachment contract, not a simulated pet/account deletion.
  for(const x of images){
   const state=snap(x.id);if(!state.attempt || state.attempt.state!=='settled'){console.log('UNRESOLVED RETAINED',JSON.stringify(x));continue}
   if(!state.cleanup?.confirmed_at){
    if(state.attachment && !['deleted','expired'].includes(state.attachment.state)) service(`select public.furgo_ai_image_authorize('${x.owner}','${x.id}','delete');`);
    let grant;const before=Number(snap(x.id).capacity.reserved_bytes);
    await cleanupImage(x.id,x.path,async(p,i)=>{grant=JSON.parse(service(`select public.furgo_ai_image_cleanup_claim('${p}','${i}');`));return grant},async p=>{await storage.remove(p);assert.equal(await storage.exists(p),false)},async(p,i,t,g)=>assert.equal(service(`select public.furgo_ai_image_cleanup_ack('${p}','${i}','${t}',${g});`),'t'));
    assert.equal(Number(snap(x.id).capacity.reserved_bytes),before-22);assert.equal(service(`select public.furgo_ai_image_cleanup_ack('${x.path}','${x.id}','${grant.token}',${grant.generation});`),'t');assert.equal(Number(snap(x.id).capacity.reserved_bytes),before-22);console.log('TEARDOWN CLEANED',x.label,JSON.stringify(snap(x.id)));
   }
  }
  for(const [name,version] of Object.entries(initial.services))sql(`update furgo_ai.services set active_version=${Number(version)} where service_id='${name}';`);
  sql(`update furgo_ai.image_capacity set limit_bytes=${Number(initial.capacity.limit_bytes)};`);
  const cap=JSON.parse(sql('select row_to_json(c) from furgo_ai.image_capacity c;'));
  if(cap.reserved_bytes===0){
   for(const x of images)sql(`delete from furgo_ai.image_attachments where id='${x.id}'; delete from furgo_ai.image_cleanup_queue where attachment_id='${x.id}' and confirmed_at is not null; delete from furgo_ai.image_upload_attempts where attachment_id='${x.id}';`);
   for(const [name,version] of Object.entries(initial.consent))sql(`update furgo_ai.consent_required set version=${version?"'"+version.replaceAll("'","''")+"'":'null'} where service_id='${name}';`);
   if(setup)sql(`delete from auth.users where id in ('${user}','${user2}','99000000-0000-4000-8000-000000000003','99000000-0000-4000-8000-000000000004');`);
   console.log('RESTORED baseline closed capacity and disabled rollouts; synthetic fixtures removed');
  } else {failed=true;console.log('UNRESOLVED EVIDENCE RETAINED',JSON.stringify({images,cap}))}
 }catch(e){failed=true;console.error('TEARDOWN ERROR preserve evidence',e.stack);try{for(const [name,version] of Object.entries(initial.services))sql(`update furgo_ai.services set active_version=${Number(version)} where service_id='${name}';`);sql(`update furgo_ai.image_capacity set limit_bytes=${Number(initial.capacity.limit_bytes)};`)}catch(err){console.error('RESTORATION ERROR',err.stack)}}
}
process.exitCode=failed ? 1 : 0;
