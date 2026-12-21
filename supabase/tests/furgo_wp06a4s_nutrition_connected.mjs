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
 for(const [label,owner,serviceName,petId] of [['pet_deleted',user,'nutritionist',pet],['pet_remaining',user,'nutritionist',pet2],['account_nutrition',user2,'nutritionist',pet3]]) {
  const receipt=JSON.parse(service(`select public.furgo_ai_begin_context_request('${owner}','${serviceName}','${petId}','${randomUUID()}','instant',repeat('a',64));`));
  const id=randomUUID(),reg=JSON.parse(service(`select public.furgo_ai_image_register('${owner}','${receipt.id}','${id}',${bytes.length});`));
  const x={label,owner,id,path:reg.path,receipt};images.push(x);
  await storage.write(x.path,bytes,'image/jpeg');service(`select public.furgo_ai_image_upload_outcome('${id}','${x.path}','settled'); select public.furgo_ai_image_authorize('${owner}','${id}','finalize');`);
  assert.equal(await storage.exists(x.path),true);console.log('FIXTURE',label,JSON.stringify(snap(id)));
 }
 const asUser=(u,q)=>sql(`set role authenticated; select set_config('request.jwt.claim.sub','${u}',false); select set_config('request.jwt.claims','{"sub":"${u}","role":"authenticated"}',false); ${q}`);
 const docs={
  'furgo-demo-pet-assistant-preferences':{enabledPetIds:[pet,pet2],selectedPetId:pet},
  'furgo-demo-pet-reminders':{[pet]:[],[pet2]:[]},
  'furgo-demo-pet-records':{[pet]:[],[pet2]:[]}
 };
 for(const [key,value] of Object.entries(docs))asUser(user,`select public.save_versioned_customer_document('${user}','${key}',null,'${JSON.stringify(value)}'::jsonb);`);
 sql(`insert into public.pet_health_records(pet_id,care_type,completed_on,care_name) values ('${pet}','checkup','2025-01-01','target care'),('${pet2}','checkup','2025-01-01','control care');`);
 const versions=sql(`select jsonb_object_agg(storage_key,sync_version) from public.app_data where owner_id='${user}' and storage_key in ('furgo-demo-pet-assistant-preferences','furgo-demo-pet-reminders','furgo-demo-pet-records');`);
 const petVersion=sql(`select pet_data_version from public.pet_profiles where id='${pet}';`);
 const call=`select public.delete_pet_with_care('${user}'::uuid,'${pet}'::uuid,'${petVersion}'::uuid,'${versions}'::jsonb);`;
 try{asUser(user2,call);throw Error('cross-customer deletion unexpectedly succeeded')}catch(e){if(!String(e.stderr||e).includes('42501'))throw e;console.log('CROSS CUSTOMER DENIED',String(e.stderr));}
 try{asUser(user2,`select public.delete_pet_with_care('${user2}'::uuid,'${pet}'::uuid,'${petVersion}'::uuid,'${versions}'::jsonb);`);throw Error('cross-customer pet deletion unexpectedly succeeded')}catch(e){if(!String(e.stderr||e).includes('P0002'))throw e;console.log('CROSS CUSTOMER OWN ACTOR DENIED',String(e.stderr));}
 assert.equal(sql(`select count(*) from public.pet_profiles where id in ('${pet}','${pet2}')`),'2');
 const before=financial(), controls=images.slice(1).map(x=>snap(x.id));
 console.log('CARE BEFORE',sql(`select jsonb_agg(jsonb_build_object('key',storage_key,'payload',payload,'version',sync_version) order by storage_key) from public.app_data where owner_id='${user}' and storage_key in ('furgo-demo-pet-assistant-preferences','furgo-demo-pet-reminders','furgo-demo-pet-records');`));
 const result=asUser(user,call);console.log('PET DELETE RPC RESULT',result);assert.equal(result,pet);
 assert.equal(sql(`select count(*) from public.pet_profiles where id='${pet}';`),'0');
 assert.equal(sql(`select count(*) from public.pet_health_records where pet_id='${pet}';`),'0');
 assert.equal(sql(`select count(*) from public.pet_health_records where pet_id='${pet2}' and care_name='control care';`),'1');
 const care=JSON.parse(sql(`select jsonb_object_agg(storage_key,payload) from public.app_data where owner_id='${user}' and storage_key in ('furgo-demo-pet-assistant-preferences','furgo-demo-pet-reminders','furgo-demo-pet-records');`));console.log('CARE AFTER',JSON.stringify(care));
 assert.deepEqual(care['furgo-demo-pet-assistant-preferences'].enabledPetIds,[pet2]);assert.equal(care['furgo-demo-pet-assistant-preferences'].selectedPetId,pet2);
 for(const key of ['furgo-demo-pet-reminders','furgo-demo-pet-records']){assert.equal(Object.hasOwn(care[key],pet),false);assert.equal(Object.hasOwn(care[key],pet2),true)}
 assert.equal(financial(),before);console.log('FINANCIAL AND EXECUTION SNAPSHOTS UNCHANGED');
 const target=images[0];const state=snap(target.id);console.log('AFTER PET DELETE',JSON.stringify(state));
 assert.equal(state.attachment.state,'deleted');assert.equal(state.attempt.state,'settled');assert.ok(state.cleanup);assert.equal(state.cleanup.confirmed_at,null);assert.equal(state.capacity.reserved_bytes,66);
 for(const action of ['view','finalize'])denied(`select public.furgo_ai_image_authorize('${user}','${target.id}','${action}');`,'42501');
 denied(`select public.furgo_ai_image_provider_authorize('${user}','${target.receipt.id}','${target.id}');`,'42501');
 assert.equal(await storage.exists(target.path),true);
 let grant;await cleanupImage(target.id,target.path,async(p,i)=>{grant=JSON.parse(service(`select public.furgo_ai_image_cleanup_claim('${p}','${i}');`));console.log('PET CLEANUP CLAIM',JSON.stringify(grant));return grant},async p=>{await storage.remove(p);assert.equal(await storage.exists(p),false)},async(p,i,t,g)=>assert.equal(service(`select public.furgo_ai_image_cleanup_ack('${p}','${i}','${t}',${g});`),'t'));
 assert.equal(snap(target.id).capacity.reserved_bytes,44);assert.equal(service(`select public.furgo_ai_image_cleanup_ack('${target.path}','${target.id}','${grant.token}',${grant.generation});`),'t');assert.equal(snap(target.id).capacity.reserved_bytes,44);
 console.log('PET TARGET CLEANED',JSON.stringify(snap(target.id)));
 for(let i=1;i<images.length;i++){const x=images[i],after=snap(x.id);if(x.label==='pet_remaining'){assert.equal(after.attachment.historical_view_allowed,true);assert.deepEqual({...after.attachment,historical_view_allowed:false},controls[i-1].attachment)}else assert.deepEqual(after.attachment,controls[i-1].attachment);assert.deepEqual(after.attempt,controls[i-1].attempt);assert.equal(await storage.exists(x.path),true);const authority={authorize:async(u,id,action)=>JSON.parse(service(`select public.furgo_ai_image_authorize('${u}','${id}','${action}');`))};const signed=await signPrivateImage(x.owner,x.id,authority,storage);const retrieved=await fetcher(signed,{method:'GET',headers:{}});assert.equal(retrieved.status,200);assert.ok((await retrieved.arrayBuffer()).byteLength>0);console.log('CONTROL UNCHANGED, SIGNED AND RETRIEVED',x.label,JSON.stringify(after));}
 assert.equal(financial(),before);console.log('PASS NUTRITIONIST PET LIFECYCLE, SIGNED STORAGE AND ISOLATION');

} catch(e){failed=true;console.error('TEST ERROR',e.stack)}
finally {
 try {
  // Teardown uses the ordinary attachment contract, not a simulated pet/account deletion.
  for(const x of images){
   const state=snap(x.id);if(!state.attempt || state.attempt.state!=='settled'){console.log('UNRESOLVED RETAINED',JSON.stringify(x));continue}
   if(!state.attachment || !state.cleanup || !state.cleanup.confirmed_at){
    if(state.attachment && state.attachment.state!=='deleted') service(`select public.furgo_ai_image_authorize('${x.owner}','${x.id}','delete');`);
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
   if(setup)sql(`delete from auth.users where id in ('${user}','${user2}','99000000-0000-4000-8000-000000000003');`);
   console.log('RESTORED baseline closed capacity and disabled rollouts; synthetic fixtures removed');
  } else {failed=true;console.log('UNRESOLVED EVIDENCE RETAINED',JSON.stringify({images,cap}))}
 }catch(e){failed=true;console.error('TEARDOWN ERROR preserve evidence',e.stack);try{for(const [name,version] of Object.entries(initial.services))sql(`update furgo_ai.services set active_version=${Number(version)} where service_id='${name}';`);sql(`update furgo_ai.image_capacity set limit_bytes=${Number(initial.capacity.limit_bytes)};`)}catch(err){console.error('RESTORATION ERROR',err.stack)}}
}
process.exitCode=failed ? 1 : 0;
