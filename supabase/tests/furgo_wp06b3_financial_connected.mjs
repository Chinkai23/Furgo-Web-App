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
const TAG=process.env.FURGO_B3_QA_TARGET||'accept-b3clean';if(!/^accept-b3[a-z0-9-]*$/.test(TAG))throw Error('Isolated b3 QA target required');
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
try{
 assert.equal(await query('select count(*) from furgo_ai.executions'),'0','Fresh isolated financial environment required');
 const fixture=readFileSync(new URL('./furgo_ai_execution_local.sql',import.meta.url),'utf8').split("select set_config('test.req'")[0].replace(/^\\set.*$/mg,'');
 await query(fixture+'commit;update furgo_ai.image_capacity set limit_bytes=1000000');
 await query(`insert into furgo_ai.image_receipt_verifiers(id,secret)values('${verifier.id}',decode('${verifier.secret}','hex'));
 create function pg_temp.invoke(q text)returns jsonb language plpgsql as $$declare r jsonb;begin execute q into r;return jsonb_build_object('data',r,'error',null);exception when others then return jsonb_build_object('data',null,'error',sqlstate);end$$;
 create schema b3qa;grant usage on schema b3qa to service_role;
 create function b3qa.furgo_ai_record_image_count(p_user uuid,p_request uuid,p_images uuid[],p_identity text,p_context jsonb,p_input integer)returns uuid language sql security definer set search_path='' as $$select furgo_ai.record_image_count(p_user,p_request,p_images,p_identity,p_context,p_input)$$;
 create function b3qa.furgo_ai_reserve_image_execution(p_user uuid,p_request uuid,p_count uuid,p_identity text)returns jsonb language sql security definer set search_path='' as $$select furgo_ai.reserve_image_execution(p_user,p_request,p_count,p_identity)$$;
 create function b3qa.furgo_ai_claim_image_dispatch(p_user uuid,p_request uuid,p_count uuid,p_identity text)returns boolean language sql security definer set search_path='' as $$select furgo_ai.claim_image_dispatch(p_user,p_request,p_count,p_identity)$$;
 revoke all on all functions in schema b3qa from public,anon,authenticated;grant execute on all functions in schema b3qa to service_role;`);
 for(const service of ['pet_assistant','nutritionist'])for(const mode of ['instant','think'])for(const n of [1,2,3])await run('matrix',await prepare({user:U,pet:PET},service,mode,n));
 for(const mode of ['instant','think']){
  const o=await owner(),p=await prepare(o,'pet_assistant',mode),max=mode==='instant'?200:350;
  const cost=await query(`select public.furgo_ai_calculate_cost('${p.request.request}',1000,0,${max})->>'buffered_energy'`);
  await query(`update furgo_ai.energy_wallets set balance=${cost} where user_id='${o.user}' and service_id='pet_assistant'`);
  assert.equal((await run('affordable_output',p,1000,{input:900,cached:0,output:100})).max,max);
 }
 const poor=await owner('0'),paused=await prepare(poor);const pause=await run('insufficient_energy',paused,1000);assert.equal(pause.state,'paused');
 await query(`update furgo_ai.energy_wallets set balance=1000 where user_id='${poor.user}'`);
 const child=await prepare(poor,'pet_assistant','instant',1,paused.request.request);
 assert.notEqual(child.identity,paused.identity);assert.notDeepEqual(child.images,paused.images);await run('explicit_fresh_continuation',child,1000);
 for(const [label,usage,outcome] of [
  ['failed_reliable_cost',{input:800,cached:100,output:80},'failed'],
  ['malformed_usage',{input:800,cached:900,output:80},'completed'],
  ['missing_usage',null,'completed'],
  ['cancelled_partial',{input:800,cached:0,output:80},'cancelled'],
  ['valid_partial',{input:800,cached:100,output:80},'limit'],
  ['over_reservation',{input:5000,cached:0,output:2000,image_tokens:2000,reasoning_tokens:1000},'limit']])await run(label,await prepare(await owner()),1000,usage,outcome);
 // Interrupted generation uses the unchanged unknown/aged-release recovery path.
 const interrupted=await prepare(await owner()),opening=await money(interrupted.request.user,'pet_assistant');
 const is=imageExecutionStore(client,interrupted.request.user,authority(interrupted.request.user),counterFor(interrupted,1000));
 assert.equal(await executeRequest(interrupted.request.request,interrupted,is,providerFor(interrupted,null,'completed',true)),'recovery_pending');
 await query(`update furgo_ai.executions set updated_at=clock_timestamp()-interval '6 minutes' where request_id='${interrupted.request.request}';set role service_role;select public.furgo_ai_release_stale('${interrupted.request.request}');select public.furgo_ai_release_stale('${interrupted.request.request}')`);
 assert.equal(await money(interrupted.request.user,'pet_assistant'),opening);
 // Reject count/generation mismatch before wallet mutation.
 const mismatch=await prepare(await owner()),before=await money(mismatch.request.user,'pet_assistant');
 const bad={async rpc(name,args){return client.rpc(name,name==='furgo_ai_reserve_image_execution'?{...args,p_identity:'f'.repeat(64)}:args);}};
 await assert.rejects(executeRequest(mismatch.request.request,mismatch,imageExecutionStore(bad,mismatch.request.user,authority(mismatch.request.user),counterFor(mismatch)),providerFor(mismatch,null)));
 assert.equal(await money(mismatch.request.user,'pet_assistant'),before);
 console.log(JSON.stringify({passed:true,financial:evidence,pausedParent:paused.request.request,freshContinuation:child.request.request,interruptedRecovery:'full release exactly once',mismatch:'denied before debit',externalOpenAICalls:0},null,2));
}catch(e){console.error('QA primary failure:',e.message);throw e;}finally{
 // Only actual settled upload records are cleaned, never count/financial recovery by assertion.
 if(!closed)for(const x of objects){const a=authority(x.owner);const state=await query(`select state from furgo_ai.image_attachments where id='${x.id}'`);
  if(state==='ready')await a.authorize(x.owner,x.id,'delete');
  await cleanupImage(x.id,x.path,(p,i)=>a.claim(p,i),async p=>{await storage.remove(p);assert.equal(await storage.exists(p),false)},(p,i,t,g)=>a.acknowledge(p,i,t,g));
 }
 if(!closed)await query('update furgo_ai.image_capacity set limit_bytes=0;update furgo_ai.services set active_version=1');
 proc.stdin.end();proxy.stdin.end();
}
