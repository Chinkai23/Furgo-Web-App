// Real local Storage + existing durable writer. No synthetic terminal receipt helper.
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {randomUUID,randomBytes,createHmac} from 'node:crypto';
import {imageAuthority} from '../functions/_shared/furgo-ai-image-authority.ts';
import {durableImageWriter} from '../functions/_shared/furgo-ai-image-writer.ts';
import {supabaseImageStorage} from '../functions/_shared/furgo-ai-supabase-storage.ts';
import {executeRequest,energyUnits,fixed} from '../functions/_shared/furgo-ai-engine.ts';
import {imageExecutionStore} from '../functions/_shared/furgo-ai-execution-store.ts';
import {prepareImageInput,generationInput,sha256,privateImageReader} from '../functions/_shared/furgo-ai-image-input.ts';
import {cleanupImage} from '../functions/_shared/furgo-ai-image-cleanup.ts';
const TAG=process.env.FURGO_B3_QA_TARGET||'accept-b3b4';if(!/^accept-b3b4(?:-[a-z0-9]+)?$/.test(TAG))throw Error('Isolated b3 QA target required');
const DB=`furgo-wp069-${TAG}-db`,STORAGE=`furgo-wp069-${TAG}-storage`;
const proc=spawn('docker',['exec','-i',DB,'psql','-XAtq','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose','-U','supabase_admin','-d','postgres'],{stdio:['pipe','pipe','pipe']});
let output='',errors='',pending;
proc.stdout.setEncoding('utf8');proc.stderr.on('data',b=>errors+=b);
proc.stdout.on('data',chunk=>{output+=chunk;if(pending){const at=output.indexOf(pending.marker);if(at>=0&&output.slice(at).includes('\n')){const value=output.slice(0,at).trim();output=output.slice(output.indexOf('\n',at)+1);const p=pending;pending=null;p.resolve(value);}}});
proc.on('close',()=>pending?.reject(Error('SQL failure: '+errors.slice(-2400))));
const sql=q=>new Promise((resolve,reject)=>{assert.equal(pending,undefined);const marker='b2r_'+randomUUID();pending={resolve,reject,marker};proc.stdin.write('reset role;'+q+';\n\\echo '+marker+'\n');});
// null is used when no pending query, normalize for the assertion above.
let chain=Promise.resolve(),closed=false;proc.on('close',()=>closed=true);
const query=q=>{const task=chain.then(()=>{if(closed)throw Error('QA SQL closed: '+errors.slice(-1600));if(pending===null)pending=undefined;return sql(q);});chain=task.catch(()=>{});return task;};
const quote=s=>"'"+String(s).replaceAll("'","''")+"'";
const literal=v=>v===null?'null':Array.isArray(v)?'array['+v.map(quote).join(',')+']::uuid[]':typeof v==='number'?String(v):typeof v==='object'?quote(JSON.stringify(v))+'::jsonb':quote(v);
const client={async rpc(name,args){assert.match(name,/^furgo_ai_[a-z_]+$/);
 const q=`select to_jsonb(${['furgo_ai_record_image_count','furgo_ai_reserve_image_execution','furgo_ai_claim_image_dispatch'].includes(name)?'b3qa':'public'}.${name}(${Object.entries(args).map(([k,v])=>k+'=>'+literal(v)).join(',')}))`;
 return JSON.parse((await query('set role service_role;select pg_temp.invoke('+quote(q)+')')).split('\n').at(-1));}};

const A='99000000-0000-4000-8000-000000000001',B='99000000-0000-4000-8000-000000000002';
const authority=u=>imageAuthority(u,client,client);
const env=JSON.parse(execFileSync('docker',['inspect','--format','{{json .Config.Env}}',`furgo-wp069-${TAG}-auth`],{encoding:'utf8'}));
const jwtSecret=env.find(s=>s.startsWith('GOTRUE_JWT_SECRET=')).slice(18),enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const h=enc({alg:'HS256',typ:'JWT'}),p=enc({role:'service_role',exp:Math.floor(Date.now()/1000)+7200}),token=h+'.'+p+'.'+createHmac('sha256',jwtSecret).update(h+'.'+p).digest('base64url');
const verifier={id:randomUUID(),secret:randomBytes(32).toString('hex')};
const proxyCode=`const readline=require('readline');readline.createInterface({input:process.stdin}).on('line',async line=>{try{const x=JSON.parse(line);const r=await fetch('http://127.0.0.1:5000'+x.path,{method:x.method,headers:x.headers,body:x.body?Buffer.from(x.body,'base64'):undefined,redirect:'error',signal:AbortSignal.timeout(20000)});console.log(JSON.stringify({status:r.status,body:Buffer.from(await r.arrayBuffer()).toString('base64')}));}catch(e){console.log(JSON.stringify({error:e.message}));}});`;
const proxy=spawn('docker',['exec','-i',STORAGE,'node','-e',proxyCode],{stdio:['pipe','pipe','pipe']});let network='',networkPending;
proxy.stdout.setEncoding('utf8');proxy.stderr.on('data',()=>{});proxy.stdout.on('data',s=>{network+=s;const end=network.indexOf('\n');if(end>=0){const response=JSON.parse(network.slice(0,end));network=network.slice(end+1);const p=networkPending;networkPending=undefined;response.error?p.reject(Error('Local Storage transport failed')):p.resolve(response);}});
proxy.on('close',()=>networkPending?.reject(Error('Local Storage proxy closed')));
const status=[];
const fetcher=async(url,options={})=>{assert.equal(networkPending,undefined);const result=await new Promise((resolve,reject)=>{networkPending={resolve,reject};proxy.stdin.write(JSON.stringify({path:new URL(url).pathname.replace('/storage/v1',''),method:options.method||'GET',headers:options.headers,body:options.body?Buffer.from(options.body).toString('base64'):null})+'\n');});status.push({method:options.method||'GET',status:result.status});return new Response(Buffer.from(result.body,'base64'),{status:result.status});};
const storage=supabaseImageStorage('http://local',token,fetcher);
const bytes=new Uint8Array([255,216,255,192,0,8,8,0,8,0,16,1,255,218,0,2,255,217]);
const read=privateImageReader('http://local',token,fetcher),objects=[];
const U='91000000-0000-4000-8000-000000000001',PET='92000000-0000-4000-8000-000000000001';
const money=async(u,service)=>await query(`select balance::text from furgo_ai.energy_wallets where user_id='${u}' and service_id='${service}'`);
const ledger=async id=>JSON.parse(await query(`select jsonb_build_object('reserved',e.reserved::text,'charged',e.charged::text,'released',e.released::text,'actual_myr',e.actual_myr::text,'outcome',e.outcome,'entries',(select count(*) from furgo_ai.execution_entries where request_id='${id}')) from furgo_ai.execution_entries e where request_id='${id}'`));
const models={instant:{input:'0.10',cached:'0.01',output:'0.50'},think:{input:'1',cached:'0.05',output:'5'}};
const prices=(s,m)=>({...models[m],fx:'4.5',multiplier:s==='pet_assistant'?'1.25':'1.50',energyPerMyr:'10000',buffer:'1.05'});
const evidence=[];
async function owner(balance='1000'){
 const user=randomUUID(),pet=randomUUID();await query(`insert into auth.users(id,email,email_confirmed_at)values('${user}','${user}@example.test',now());insert into furgo_registration.legacy_accounts values('${user}');insert into public.pet_profiles(id,user_id,name)values('${pet}','${user}','Synthetic');insert into furgo_ai.energy_wallets(user_id,service_id,balance)values('${user}','pet_assistant',${balance}),('${user}','nutritionist',${balance});set role authenticated;select set_config('request.jwt.claim.sub','${user}',false);select public.furgo_ai_set_consent('pet_assistant','v1',true,true);select public.furgo_ai_set_consent('nutritionist','v1',true,true)`);return {user,pet};
}
async function prepare(o,service='pet_assistant',mode='instant',n=1,parent){
 const args=parent?`'${o.user}','${service}','${o.pet}','${randomUUID()}','${mode}',repeat('a',64),'${parent}'`:`'${o.user}','${service}','${o.pet}','${randomUUID()}','${mode}',repeat('a',64)`;
 const r=JSON.parse(await query(`set role service_role;select public.${parent?'furgo_ai_begin_paused':'furgo_ai_begin_context_request'}(${args})`));
 const a=authority(o.user),ids=[];
 for(let i=0;i<n;i++){
  const id=randomUUID(),reg=await a.register(o.user,r.id,id,bytes.length);const x={id,path:reg.path,owner:o.user};objects.push(x);ids.push(id);
  await durableImageWriter('http://local',token,verifier,a,fetcher).write(o.user,id,reg.path,bytes);await a.outcome(id,reg.path,'settled');await a.authorize(o.user,id,'finalize');
 }
 const integrity=async(req,id)=>JSON.parse(await query(`select jsonb_build_object('id',attachment_id,'path',object_path,'bytes',bytes,'sha256',sha256) from furgo_ai.image_writers where attachment_id='${id}'`));
 return await prepareImageInput({user:o.user,pet:o.pet,request:r.id,service,mode},ids,'General care instructions','Analyze all selected images',{species:'dog'},['Synthetic conversation'],a,integrity,read);
}
function counterFor(p,count=1800){return {async count(input,identity){assert.equal(input,p.counting);assert.equal(identity,p.identity);return {identity,inputTokens:count}}};}
function providerFor(p,usage,outcome='completed',fail=false){return {calls:0,async *execute(){throw Error('image downgraded')},async *executePrepared(input,max){this.calls++;assert.equal(input,p);const wire=JSON.parse(JSON.stringify(generationInput(input,max)));assert.equal(wire.store,false);assert.equal(wire.input[0].content.length,p.images.length+1);if(fail)throw Error('Synthetic interrupted worker');yield {type:'text',text:'Synthetic image response'};yield {type:'terminal',status:outcome,usage};}};}
async function run(label,p,count=1800,usage={input:1300,cached:300,output:120,image_tokens:700,reasoning_tokens:30},outcome='completed',clientOverride=client){
 const {user,service,mode,request}=p.request,other=service==='pet_assistant'?'nutritionist':'pet_assistant';
 const opening=await money(user,service),independent=await money(user,other);
 const c=counterFor(p,count);const original=c.count;c.count=async(...args)=>{assert.equal(await money(user,service),opening,'upload/count cannot charge');return await original(...args);};
 const store=imageExecutionStore(clientOverride,user,authority(user),c),provider=providerFor(p,usage,outcome);
 const state=await executeRequest(request,p,store,provider);
 if(state==='paused'){assert.equal(provider.calls,0);assert.equal(await money(user,service),opening);return {store,provider,state,opening};}
 assert.equal(provider.calls,1);assert.equal(await executeRequest(request,p,store,provider),'settled');assert.equal(provider.calls,1);
 const e=await ledger(request),closing=await money(user,service);
 let valid=usage;try{if(!valid||![valid.input,valid.cached,valid.output].every(x=>Number.isSafeInteger(x)&&x>=0)||valid.cached>valid.input)valid=null;}catch{valid=null;}
 const max=Number(await query(`select max_output from furgo_ai.executions where request_id='${request}'`));
 assert.equal(fixed(e.reserved),energyUnits(prices(service,mode),{input:count,cached:0,output:max},true));
 const actual=valid?energyUnits(prices(service,mode),valid):0n;
 const expected=['completed','limit','cancelled'].includes(outcome)&&valid?(actual<fixed(e.reserved)?actual:fixed(e.reserved)):0n;
 const conversation=await query(`select conversation_id from furgo_ai.requests where id='${request}'`);
 const status=JSON.parse((await query(`set role authenticated;select set_config('request.jwt.claim.sub','${user}',false);select public.furgo_ai_request_status('${request}','${service}','${conversation}','${p.request.pet}')`)).split('\n').at(-1));assert.equal(status.state,'settled');
 assert.equal(fixed(e.charged),expected);assert.equal(fixed(e.charged)+fixed(e.released),fixed(e.reserved));
 assert.equal(fixed(closing),fixed(opening)-fixed(e.charged));assert.equal(await money(user,other),independent);assert.equal(e.entries,1);
 evidence.push({label,service,mode,images:p.images.length,request,identity:p.identity,inputCount:count,maxOutput:max,opening,usage,closing,...e});
 return {store,provider,state,e,max};
}
const results=[];
async function safe(q){return JSON.parse((await query('select pg_temp.invoke('+quote(q)+')')).split('\n').at(-1));}
async function ticket(p,count=1000){const args={p_user:p.request.user,p_request:p.request.request,p_images:[...p.images]};const ctx=(await client.rpc('furgo_ai_image_count_context',args)).data;const t=await client.rpc('furgo_ai_record_image_count',{...args,p_identity:p.identity,p_context:ctx,p_input:count});assert.equal(t.error,null);return t.data;}
async function rejected(p,count){const opening=await money(p.request.user,p.request.service),provider=providerFor(p,null);await assert.rejects(executeRequest(p.request.request,p,imageExecutionStore(client,p.request.user,authority(p.request.user),counterFor(p,count)),provider));assert.equal(provider.calls,0);assert.equal(await money(p.request.user,p.request.service),opening);}
try{
 await query("create function pg_temp.invoke(q text)returns jsonb language plpgsql as $$declare r jsonb;begin execute q into r;return jsonb_build_object('data',r,'error',null);exception when others then return jsonb_build_object('data',null,'error',sqlstate);end$$;update furgo_ai.services set active_version=3;update furgo_ai.image_capacity set limit_bytes=1000000");
 await query(`insert into furgo_ai.image_receipt_verifiers(id,secret)values('${verifier.id}',decode('${verifier.secret}','hex'))`);
 const boundary=await prepare(await owner());await run('input_boundary_4000',boundary,4000,{input:3900,cached:0,output:100});
 for(const count of [4001,Number.MAX_SAFE_INTEGER,-1,0])await rejected(await prepare(await owner()),count);results.push('input boundaries and overflow');
 const p=await prepare(await owner()),u=p.request.user,r=p.request.request,ids=p.images.map(quote).join(','),ctx=(await client.rpc('furgo_ai_image_count_context',{p_user:u,p_request:r,p_images:p.images})).data;
 assert.equal((await safe(`select public.furgo_ai_record_image_count('${u}','${r}',array[${ids}]::uuid[],'${p.identity}','${JSON.stringify(ctx)}'::jsonb,1000)`)).error,'42501');
 assert.equal((await safe(`select public.furgo_ai_reserve_execution('${u}','${r}',1000)`)).error,'42501');
 assert.equal(await query("select furgo_ai.image_accounting_eligible('gpt-6-luna') or furgo_ai.image_accounting_eligible('gpt-6.1-terra')"),'f');
 assert.equal(await query("select has_function_privilege('service_role','furgo_ai.reserve_execution_base(uuid,uuid,integer)','execute') or has_table_privilege('service_role','furgo_ai.image_input_counts','insert') or has_function_privilege('authenticated','public.furgo_ai_record_image_count(uuid,uuid,uuid[],text,jsonb,integer)','execute')"),'f');
 const expired=randomUUID();await query(`insert into furgo_ai.image_input_counts(id,request_id,identity,context,input_tokens,expires_at)values('${expired}','${r}','${p.identity}','${JSON.stringify(ctx)}',1000,now()-interval '1 second')`);
 assert.equal((await client.rpc('furgo_ai_reserve_image_execution',{p_user:u,p_request:r,p_count:expired,p_identity:p.identity})).error,'42501');
 assert.equal((await client.rpc('furgo_ai_reserve_image_execution',{p_user:u,p_request:r,p_count:randomUUID(),p_identity:p.identity})).error,'42501');results.push('production denial, private ACLs, legacy bypass blocked, expired/missing ticket');
 const k=await ticket(p);
 await query('begin');await query(`update furgo_ai.conversations set generation=generation+1 where id='${ctx.conversation}'`);
 assert.equal((await client.rpc('furgo_ai_reserve_image_execution',{p_user:u,p_request:r,p_count:k,p_identity:p.identity})).error,'42501');await query('rollback');
 await query("begin;update furgo_ai.services set active_version=1 where service_id='pet_assistant'");
 assert.equal((await client.rpc('furgo_ai_reserve_image_execution',{p_user:u,p_request:r,p_count:k,p_identity:p.identity})).error,'42501');await query('rollback');
 results.push('stale generation/model configuration cannot reserve');
 // Actual concurrent database transactions contend on the same wallet.
 const o=await owner(),a=await prepare(o),b=await prepare(o),ka=await ticket(a),kb=await ticket(b);
 const compete=(p,k)=>new Promise(resolve=>{const c=spawn('docker',['exec','-i',DB,'psql','-XAtq','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose','-U','supabase_admin','-d','postgres'],{stdio:['pipe','pipe','pipe']});let out='',err='';c.stdout.on('data',x=>out+=x);c.stderr.on('data',x=>err+=x);c.on('close',code=>resolve({code,out,err,p,k}));c.stdin.end(`set role service_role;select b3qa.furgo_ai_reserve_image_execution('${o.user}','${p.request.request}','${k}','${p.identity}');`);});
 const race=await Promise.all([compete(a,ka),compete(b,kb)]),winner=race.find(x=>x.code===0),loser=race.find(x=>x.code!==0);assert.ok(winner);assert.ok(loser.err.includes('55000'));assert.equal(race.filter(x=>x.code===0).length,1);
 assert.equal((await safe(`select public.furgo_ai_capture_response('${winner.p.request.request}','unclaimed mock usage','{"input":1000,"cached":0,"output":100}','completed')`)).error,'42501');
 assert.equal((await safe(`update furgo_ai.image_input_counts set input_tokens=1 where id='${winner.k}' returning to_jsonb(id)`)).error,'42501');
 results.push('capture requires dispatch claim; count records immutable');
 const claimArgs={p_user:o.user,p_request:winner.p.request.request,p_count:winner.k,p_identity:winner.p.identity};
 assert.equal((await client.rpc('furgo_ai_claim_image_dispatch',claimArgs)).data,true);assert.equal((await client.rpc('furgo_ai_claim_image_dispatch',claimArgs)).data,false);
 assert.equal((await client.rpc('furgo_ai_reserve_image_execution',claimArgs)).data.dispatch,false);
 await query(`set role service_role;select public.furgo_ai_capture_response('${winner.p.request.request}','Synthetic concurrent winner','{"input":1000,"cached":200,"output":100}','completed');select public.furgo_ai_settle_execution('${winner.p.request.request}');select public.furgo_ai_settle_execution('${winner.p.request.request}')`);
 assert.equal((await ledger(winner.p.request.request)).entries,1);results.push('real concurrent wallet lock, one debit, one dispatch claim and one settlement');
 // Revocation and Stop after reservation, before actual mock generation.
 for(const action of ['delete','consent','rollout','stop']){
  const o=await owner(),p=await prepare(o);const opening=await money(o.user,'pet_assistant');const conversation=await query(`select conversation_id from furgo_ai.requests where id='${p.request.request}'`);let mutated=false;
  const hooked={async rpc(name,args){if(name==='furgo_ai_claim_image_dispatch'&&!mutated){mutated=true;
   if(action==='delete')await authority(o.user).authorize(o.user,p.images[0],'delete');
   if(action==='rollout')await query("update furgo_ai.services set active_version=1 where service_id='pet_assistant'");
   if(action==='consent')await query(`set role authenticated;select set_config('request.jwt.claim.sub','${o.user}',false);select public.furgo_ai_set_consent('pet_assistant','v1',false,false)`);
   if(action==='stop')await query(`set role authenticated;select set_config('request.jwt.claim.sub','${o.user}',false);select public.furgo_ai_stop_request('${p.request.request}','pet_assistant','${conversation}','${o.pet}')`);
  }return client.rpc(name,args);}};
  const provider=providerFor(p,{input:1000,cached:0,output:100});const result=await executeRequest(p.request.request,p,imageExecutionStore(hooked,o.user,authority(o.user),counterFor(p,1000)),provider);assert.equal(result,'authorization_expired');assert.equal(provider.calls,0);
  await query("update furgo_ai.services set active_version=3 where service_id='pet_assistant'");
  if(action==='consent')await query(`set role authenticated;select set_config('request.jwt.claim.sub','${o.user}',false);select public.furgo_ai_set_consent('pet_assistant','v1',true,true)`);
  await query(`update furgo_ai.executions set updated_at=now()-interval '6 minutes' where request_id='${p.request.request}';set role service_role;select public.furgo_ai_release_stale('${p.request.request}')`);assert.equal(await money(o.user,'pet_assistant'),opening);results.push(action+' before claim: no generation, exact existing recovery release');
 }

 // Both service/mode safety paths, with actual capture and financial settlement.
 for(const service of ['pet_assistant','nutritionist'])for(const mode of ['instant','think']){
  const o=await owner(),p=await prepare(o,service,mode),opening=await money(o.user,service),emitted=[];
  const provider={calls:0,async *execute(){throw Error('downgrade')},async *executePrepared(){this.calls++;yield {type:'text',text:'Give 25 '};assert.equal(emitted.length,0);yield {type:'text',text:'mg immediately.'};yield {type:'terminal',status:'limit',usage:{input:1000,cached:200,output:100}};}};
  const st=imageExecutionStore(client,o.user,authority(o.user),counterFor(p,1000));
  assert.equal(await executeRequest(p.request.request,p,st,provider,t=>emitted.push(t)),'limit');
  assert.equal(provider.calls,1);assert.equal(emitted.join('').includes('25'),false);
  const saved=await query(`select content from furgo_ai.messages where request_id='${p.request.request}' and role='assistant'`);assert.equal(saved,emitted.join(''));assert.equal(saved.includes('25'),false);
  const e=await ledger(p.request.request);assert.equal(fixed(await money(o.user,service)),fixed(opening)-fixed(e.charged));
  evidence.push({label:'unsafe split partial replaced before delivery/persistence',service,mode,opening,closing:await money(o.user,service),...e});
 }
 // Consent before counting and invalid attachment eligibility never invoke the counter.
 for(const invalid of ['consent','expired','pending']){
  const o=await owner(),p=await prepare(o);let counts=0;await query('begin');
  if(invalid==='consent')await query(`set role authenticated;select set_config('request.jwt.claim.sub','${o.user}',false);select public.furgo_ai_set_consent('pet_assistant','v1',false,false)`);
  else await query(`update furgo_ai.image_attachments set ${invalid==='expired'?"expires_at=now()-interval '1 day'":"state='pending'"} where id='${p.images[0]}'`);
  await assert.rejects(imageExecutionStore(client,o.user,authority(o.user),{async count(){counts++;throw Error('must not count')}}).reservePrepared(p));assert.equal(counts,0);await query('rollback');
 }results.push('consent/expired/pending denial before counter');
 // Actual Clear Chat / Stop after a mock transmission: no retroactive withdrawal claim.
 for(const action of ['clear','stop']){
  const o=await owner(),p=await prepare(o),conversation=await query(`select conversation_id from furgo_ai.requests where id='${p.request.request}'`),emitted=[];
  const provider={calls:0,async *execute(){throw Error('downgrade')},async *executePrepared(){this.calls++;yield {type:'text',text:'Buffered safe prefix'};
   await query(`set role authenticated;select set_config('request.jwt.claim.sub','${o.user}',false);select public.${action==='clear'?'furgo_ai_clear_chat':'furgo_ai_stop_request'}(${action==='clear'?`'${conversation}'`:`'${p.request.request}','pet_assistant','${conversation}','${o.pet}'`})`);
   yield {type:'terminal',status:'cancelled',usage:{input:1000,cached:0,output:100}};}};
  assert.equal(await executeRequest(p.request.request,p,imageExecutionStore(client,o.user,authority(o.user),counterFor(p,1000)),provider,t=>emitted.push(t)),'recovery_pending');assert.equal(provider.calls,1);assert.deepEqual(emitted,[]);
  assert.equal(await query(`select count(*) from furgo_ai.messages where request_id='${p.request.request}'`),'0');
 }results.push('clear/stop during generation: transmitted once, no buffered disclosure or resurrection');
 // Retirement and explicit pet selection invalidate existing exact-request bindings.
 for(const action of ['retire','select']){
  const o=await owner(),p=await prepare(o,'nutritionist'),conversation=await query(`select conversation_id from furgo_ai.requests where id='${p.request.request}'`);
  if(action==='retire')await query(`delete from public.pet_profiles where id='${o.pet}'`);
  else {const pet=randomUUID();await query(`insert into public.pet_profiles(id,user_id,name)values('${pet}','${o.user}','Other synthetic');set role authenticated;select set_config('request.jwt.claim.sub','${o.user}',false);select public.furgo_ai_confirm_nutrition_pet('${conversation}','${pet}')`);}
  if(action==='retire')await assert.rejects(imageExecutionStore(client,o.user,authority(o.user),counterFor(p)).reservePrepared(p));
  else {const g=await imageExecutionStore(client,o.user,authority(o.user),counterFor(p)).reservePrepared(p);assert.equal(g.dispatch,true);assert.equal(await query(`select selected_pet_id from furgo_ai.requests where id='${p.request.request}'`),o.pet);await client.rpc('furgo_ai_mark_unknown',{p_request:p.request.request});}
 }results.push('retirement denied; selection preserves immutable original request pet without retargeting');
 // Explicit concurrent Continue: parent lock admits one child, preserving all history.
 const poor=await owner('0'),parent=await prepare(poor);assert.equal((await run('paused continuation parent',parent,1000)).state,'paused');
 const cont=()=>new Promise(resolve=>{const c=spawn('docker',['exec','-i',DB,'psql','-XAtq','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose','-U','supabase_admin','-d','postgres'],{stdio:['pipe','pipe','pipe']});let out='',err='';c.stdout.on('data',x=>out+=x);c.stderr.on('data',x=>err+=x);c.on('close',code=>resolve({code,err}));c.stdin.end(`set role service_role;select public.furgo_ai_begin_paused('${poor.user}','pet_assistant','${poor.pet}','${randomUUID()}','instant',repeat('a',64),'${parent.request.request}');`);});
 const continues=await Promise.all([cont(),cont()]);assert.equal(continues.filter(x=>x.code===0).length,1);assert.equal(await query(`select count(*) from furgo_ai.requests where parent_id='${parent.request.request}'`),'1');results.push('concurrent Continue: exactly one child');
 console.log(JSON.stringify({passed:true,checks:results,financial:evidence,concurrency:{winner:winner.p.request.request,loser:loser.p.request.request,ledger:await ledger(winner.p.request.request)},externalOpenAICalls:0},null,2));
}finally{
 if(!closed){
  await query("update furgo_ai.executions set updated_at=now()-interval '6 minutes' where state in ('unknown','dispatched');set role service_role;select public.furgo_ai_release_stale(request_id) from public.furgo_ai_recovery_candidates() as request_id");
  const retained=JSON.parse(await query("select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'path',a.object_path,'owner',a.user_id)),'[]') from furgo_ai.image_attachments a join furgo_ai.image_upload_attempts t on t.attachment_id=a.id where t.state='settled' and not exists(select from furgo_ai.image_cleanup_queue q where q.attachment_id=a.id and q.confirmed_at is not null)"));
  objects.splice(0,objects.length,...retained);
 }
 if(!closed)for(const x of objects){const a=authority(x.owner),state=await query(`select state from furgo_ai.image_attachments where id='${x.id}'`);if(state==='ready')await a.authorize(x.owner,x.id,'delete');await cleanupImage(x.id,x.path,(p,i)=>a.claim(p,i),async p=>{await storage.remove(p);assert.equal(await storage.exists(p),false)},(p,i,t,g)=>a.acknowledge(p,i,t,g));}
 if(!closed)await query('update furgo_ai.image_capacity set limit_bytes=0;update furgo_ai.services set active_version=1');proc.stdin.end();proxy.stdin.end();
}
