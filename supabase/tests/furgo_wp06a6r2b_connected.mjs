import assert from 'node:assert/strict';
import {execFileSync, spawn} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {randomUUID,createHmac} from 'node:crypto';
import {scanReconciliationPage,reconciliationTransport,sanitizedReconciliationSummary,aggregateReconciliationPages} from '../functions/_shared/furgo-ai-image-reconciliation.ts';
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
const networkScript=`let s='';process.stdin.on('data',x=>s+=x);process.stdin.on('end',async()=>{try{let x=JSON.parse(s);let r=await fetch(x.path.startsWith('/rest/v1/')?'http://127.0.0.1:3000'+x.path.slice(8):'http://127.0.0.1:5000'+x.path,{method:x.method,headers:x.headers,body:x.body?Buffer.from(x.body,'base64'):undefined});console.log(JSON.stringify({status:r.status,body:await r.text()}))}catch(e){console.error(String(e));process.exit(1)}});`;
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
 const scanSecret='local-private-hmac-0123456789-0123456789',unknownPaths=[];
 async function add(label,write=true){const receipt=JSON.parse(service(`select public.furgo_ai_begin_context_request('${user}','nutritionist','${pet}','${randomUUID()}','instant',repeat('a',64));`));const id=label==='unresolved'?'00000000-0000-4000-8000-000000000001':label==='tail'?'ffffffff-ffff-4fff-8fff-ffffffffffff':randomUUID(),reg=JSON.parse(service(`select public.furgo_ai_image_register('${user}','${receipt.id}','${id}',${bytes.length});`));const x={label,owner:user,id,path:reg.path,receipt,reserved:bytes.length};images.push(x);if(write){await storage.write(x.path,bytes,'image/jpeg');service(`select public.furgo_ai_image_upload_outcome('${id}','${x.path}','settled');select public.furgo_ai_image_authorize('${user}','${id}','finalize');`)}return x;}
 const a=await add('validA'),c=await add('validControl');const before=financial();const capacity=()=>snap(a.id).capacity.reserved_bytes;const initialCapacity=capacity();
 const deps=reconciliationTransport('http://local',token,fetcher);const anonBody=b({role:'anon',exp:Math.floor(Date.now()/1000)+3600});const anonToken=h+'.'+anonBody+'.'+createHmac('sha256',secret).update(h+'.'+anonBody).digest('base64url');
 function userToken(sub){const payload=b({role:'authenticated',sub,exp:Math.floor(Date.now()/1000)+3600});return h+'.'+payload+'.'+createHmac('sha256',secret).update(h+'.'+payload).digest('base64url')}
 async function rpc(t,after=null){return fetcher('http://local/rest/v1/rpc/furgo_ai_reconciliation_read',{method:'POST',headers:{Authorization:'Bearer '+t,apikey:t,'Content-Type':'application/json'},body:JSON.stringify({p_paths:[a.path],p_after:after,p_limit:2})})}
 let response=await rpc(token);assert.equal(response.status,200);assert.equal((await response.json())[0].path,a.path);console.log('HTTP SERVICE ROLE PASS');
 for(const [label,t] of [['anon',anonToken],['customer',userToken(user)],['staff',userToken('99000000-0000-4000-8000-000000000003')]]){response=await rpc(t,'private-continuation-sentinel');const text=await response.text();console.log('HTTP DENIAL',label,response.status);assert.notEqual(response.status,200);assert.ok(!text.includes(a.path)&&!text.includes(scanSecret)&&!text.includes('private-continuation-sentinel'));}
 const first=await scanReconciliationPage(deps,scanSecret,undefined,1,30000);assert.equal(first.status,'advisory');assert.equal(first.consistentSnapshot,false);assert.equal(first.verifiedAvailableCapacity,null);assert.equal(first.continuation.phase,'storage');
 const earlier='000a-'+randomUUID()+'/unknown.jpg';await storage.write(earlier,bytes,'image/jpeg');unknownPaths.push(earlier);let cursor=first.continuation,pages=[first];while(cursor.phase==='storage'){const page=await scanReconciliationPage(deps,scanSecret,cursor,1,30000);pages.push(page);cursor=page.continuation;assert.equal(page.consistentSnapshot,false);assert.ok(pages.length<15)}
 const opaque=p=>createHmac('sha256',scanSecret).update(p).digest('hex');assert.ok(!pages.flatMap(p=>p.findings).some(f=>f.id===opaque(earlier)));const restart=await scanReconciliationPage(deps,scanSecret,undefined,1,30000);assert.ok(restart.findings.some(f=>f.id===opaque(earlier)&&f.category==='unknown_provenance'));assert.equal(await storage.exists(earlier),true);assert.equal(capacity(),initialCapacity);console.log('PASS upload before cursor remains advisory and restart discovers it');
 // Observe A in Storage, then delete its object before database-to-Storage reconciliation.
 let phase={phase:'storage',cursor:null},observed=[];while(phase.phase==='storage'){const page=await scanReconciliationPage(deps,scanSecret,phase,1,30000);observed.push(page);phase=page.continuation;assert.ok(observed.length<15)}assert.ok(observed.flatMap(p=>p.findings).some(f=>f.id===opaque(a.path)&&f.category==='valid_active'));await storage.remove(a.path);assert.equal(await storage.exists(a.path),false);
 while(phase.phase==='database'){const page=await scanReconciliationPage(deps,scanSecret,phase,2,30000);observed.push(page);phase=page.continuation;assert.ok(observed.length<30)}assert.ok(observed.flatMap(p=>p.findings).some(f=>f.id===opaque(a.path)&&f.category==='missing_settled'));const aggregate=aggregateReconciliationPages(observed);assert.equal(aggregate.status,'incomplete');assert.ok(aggregate.conflicts>=1);assert.equal(aggregate.verifiedAvailableCapacity,null);assert.equal(capacity(),initialCapacity);console.log('PASS deletion between phases conflicts safely',JSON.stringify(aggregate));
 // A controlled in-flight writer settles only after its actual Storage write returns.
 const u=await add('unresolved',false),tail=await add('tail');let entered=new Promise(r=>arrived=r);hold=new Promise(r=>resumed=r);const writer=storage.write(u.path,bytes,'image/jpeg');await entered;let d={phase:'database',cursor:null},unresolvedPage;while(d.phase==='database'){const page=await scanReconciliationPage(deps,scanSecret,d,1,30000);d=page.continuation;assert.ok(page.status==='advisory');if(page.findings.some(f=>f.id===opaque(u.path)&&f.category==='unresolved_writer')){unresolvedPage=page;break}}assert.ok(unresolvedPage);assert.equal(d.phase,'database');assert.equal(snap(u.id).attempt.state,'in_flight');assert.equal(capacity(),initialCapacity+bytes.length*2);
 resumed();hold=null;await writer;service(`select public.furgo_ai_image_upload_outcome('${u.id}','${u.path}','settled');select public.furgo_ai_image_authorize('${user}','${u.id}','finalize');`);while(d.phase==='database'){const page=await scanReconciliationPage(deps,scanSecret,d,1,30000);assert.equal(page.consistentSnapshot,false);d=page.continuation;}let p2={phase:'storage',cursor:null},settledPage;while(p2.phase==='storage'){const page=await scanReconciliationPage(deps,scanSecret,p2,2,30000);if(page.findings.some(f=>f.id===opaque(u.path)&&f.category==='valid_active'))settledPage=page;p2=page.continuation;}assert.ok(settledPage);const changed=aggregateReconciliationPages([unresolvedPage,settledPage]);assert.equal(changed.status,'incomplete');assert.equal(changed.counts.incomplete,1);console.log('PASS unresolved becomes settled only after observed writer outcome');
 // Interrupt at a cursor boundary, mutate earlier sort position, then resume.
 const paused=await scanReconciliationPage(deps,scanSecret,undefined,1,30000);assert.equal(paused.continuation.phase,'storage');const saved=JSON.parse(JSON.stringify(paused.continuation));const earlier2='0000-'+randomUUID()+'/unknown.jpg';await storage.write(earlier2,bytes,'image/jpeg');unknownPaths.push(earlier2);const resumedPage=await scanReconciliationPage(deps,scanSecret,saved,1,30000);assert.equal(resumedPage.consistentSnapshot,false);assert.equal(resumedPage.verifiedAvailableCapacity,null);assert.equal(await storage.exists(earlier2),true);const duplicate=aggregateReconciliationPages([paused,paused]);assert.equal(duplicate.duplicates,paused.findings.length);for(const count of Object.values(duplicate.counts))assert.ok(count<=1);console.log('PASS interrupted continuation after mutation stays advisory; duplicates deduplicated');
 const foreignCursor=await scanReconciliationPage(deps,scanSecret,{phase:'storage',cursor:'other-bucket-not-a-valid-cursor'},1,30000);assert.equal(foreignCursor.status,'incomplete');assert.equal(foreignCursor.verifiedAvailableCapacity,null);console.log('PASS invalid foreign continuation cannot change bucket');
 const anonDeps=reconciliationTransport('http://local',anonToken,fetcher);const fail=await scanReconciliationPage({...deps,read:anonDeps.read},scanSecret,undefined,2,30000);assert.equal(fail.status,'incomplete');assert.equal(fail.verifiedAvailableCapacity,null);
 const projection=JSON.stringify(sanitizedReconciliationSummary(paused));assert.ok(!projection.includes(a.path)&&!projection.includes(scanSecret)&&!projection.includes('cursor'));assert.equal(financial(),before);assert.equal(await storage.exists(c.path),true);assert.equal(capacity(),initialCapacity+bytes.length*2);console.log('PASS HTTP scanner failure and privacy projection; financial and capacity unchanged');
 for(const path of unknownPaths){await storage.remove(path);assert.equal(await storage.exists(path),false)}console.log('TEST OWNER removed controlled unknown fixtures after observations');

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
