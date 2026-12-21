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

// No production recovery code: this harness deliberately preserves ambiguous attempts.
const fixture=readFileSync(new URL('./furgo_ai_image_acceptance_local.sql',import.meta.url),'utf8').split('-- Run with psql')[0].replaceAll('wp05-local-v1','writer-probe-'+randomUUID());
const successOnly=process.argv[2]==='--success-only';
const baseline=JSON.parse(sql(`select jsonb_build_object('capacity',(select to_jsonb(c) from furgo_ai.image_capacity c),'services',(select jsonb_object_agg(service_id,active_version) from furgo_ai.services),'consent',(select jsonb_object_agg(service_id,coalesce(version,'')) from furgo_ai.consent_required),'fixture_users',(select count(*) from auth.users where id::text like '99000000-0000-4000-8000-%'));`));
if(!successOnly)assert.equal(baseline.capacity.reserved_bytes,0);assert.equal(baseline.capacity.limit_bytes,0);assert.equal(baseline.fixture_users,successOnly?3:0);console.log('BASELINE',JSON.stringify(baseline));
const records=[];
const financial=()=>sql('select jsonb_build_array('+tables.map(t=>`(select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from ${t} t)`).join(',')+');');
try{
 sql("update furgo_ai.services s set active_version=(select max(c.version) from furgo_ai.config_versions c where c.service_id=s.service_id);");if(!successOnly)sql(fixture+'\ncommit;');else sql(`update furgo_ai.consent_required r set version=(select e.version from furgo_ai.consent_events e where e.user_id='${user}' and e.service_id=r.service_id order by e.id desc limit 1);`);sql('update furgo_ai.image_capacity set limit_bytes=2000000;');
 const before=financial();
 for(const mode of (successOnly?['success_before_settlement']:['partial','complete_disconnect','success_before_settlement'])){
  const receipt=JSON.parse(service(`select public.furgo_ai_begin_context_request('${user}','nutritionist','${pet}','${randomUUID()}','instant',repeat('a',64));`));
  const id=randomUUID(),reg=JSON.parse(service(`select public.furgo_ai_image_register('${user}','${receipt.id}','${id}',${mode==='partial'?1048576:22});`));
  const record={mode,id,path:reg.path};records.push(record);console.log('REGISTERED',JSON.stringify({record,state:snap(id)}));
  const result=JSON.parse(await new Promise((resolve,reject)=>{const c=spawn('docker',['exec','-i',STORAGE,'node','-e',readFileSync(new URL('./furgo_wp06a8a_storage_worker_probe.cjs',import.meta.url),'utf8')],{stdio:['pipe','pipe','pipe']});let out='',err='';c.stdout.on('data',x=>out+=x);c.stderr.on('data',x=>err+=x);c.on('close',code=>{if(!out)reject(Error(err));else resolve(out.trim())});c.on('error',reject);c.stdin.end(JSON.stringify({...record,token}));}));
  console.log('ACTUAL STORAGE EXPERIMENT',mode,JSON.stringify(result));assert.equal(result.ok,true);
  assert.equal(snap(id).attempt.state,'in_flight');console.log('BEFORE OUTCOME',JSON.stringify(snap(id)));
  service(`select public.furgo_ai_image_authorize('${user}','${id}','delete');`);
  if(mode==='success_before_settlement'){
   // Supervisor actually received the single writer's complete HTTP 200, then joined its death.
   // This is test-only evidence; ordinary crashed Edge workers do not supply this receipt.
   service(`select public.furgo_ai_image_upload_outcome('${id}','${reg.path}','settled');`);
   const cap=snap(id).capacity.reserved_bytes;let grant;
   await cleanupImage(id,reg.path,async(p,i)=>{grant=JSON.parse(service(`select public.furgo_ai_image_cleanup_claim('${p}','${i}');`));return grant},async p=>{await storage.remove(p);assert.equal(await storage.exists(p),false)},async(p,i,t,g)=>{service(`select public.furgo_ai_image_cleanup_ack('${p}','${i}','${t}',${g});`)});
   assert.equal(snap(id).capacity.reserved_bytes,cap-22);console.log('CONTROL CLEANED',JSON.stringify(snap(id)));
  }else{
   service(`select public.furgo_ai_image_upload_outcome('${id}','${reg.path}','uncertain');`);
   const cap=snap(id).capacity.reserved_bytes;
   denied(`select public.furgo_ai_image_cleanup_claim('${reg.path}','${id}');`,'55000');denied(`select public.furgo_ai_image_upload_outcome('${id}','${reg.path}','settled');`,'55000');assert.equal(snap(id).capacity.reserved_bytes,cap);console.log('UNRESOLVED EVIDENCE PRESERVED',JSON.stringify(snap(id)));
  }
 }
 assert.equal(financial(),before);console.log('PASS financial wallets reservations ledger executions unchanged during experiments');
}catch(e){console.error('EXPERIMENT ERROR',e.stack);process.exitCode=1}
finally{
 for(const [name,version] of Object.entries(baseline.services))sql(`update furgo_ai.services set active_version=${Number(version)} where service_id='${name}';`);
 for(const [name,version] of Object.entries(baseline.consent))sql(`update furgo_ai.consent_required set version=${version?"'"+version.replaceAll("'","''")+"'":'null'} where service_id='${name}';`);
 sql(`update furgo_ai.image_capacity set limit_bytes=${Number(baseline.capacity.limit_bytes)};`);
 console.log('RESTORED disabled rollouts and closed capacity; unresolved fixtures retained',JSON.stringify({records,capacity:JSON.parse(sql('select to_jsonb(c) from furgo_ai.image_capacity c;'))}));
}
