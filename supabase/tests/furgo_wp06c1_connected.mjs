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
const TAG='accept-c1';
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
const authority=u=>imageAuthority(u,{async rpc(name,args){assert.equal(name,'furgo_ai_image_preflight');const q=`select to_jsonb(public.${name}(${Object.entries(args).map(([k,v])=>k+'=>'+literal(v)).join(',')}))`;return JSON.parse((await query(`set role authenticated;select set_config('request.jwt.claim.sub','${u}',false);select pg_temp.invoke(${quote(q)})`)).split('\n').at(-1));}},client);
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

const DIR=process.env.FURGO_C1_QA_DIR||'/tmp/furgo-wp06c1';
const magick=await import('./wp043b/image-deps/magick-wasm-0.0.47/dist/index.js');
const {uploadPrivateImage}=await import('../functions/_shared/furgo-ai-image-storage.ts');
await magick.initializeImageMagick(readFileSync(new URL('./wp043b/image-deps/magick-wasm-0.0.47/dist/x86/magick.wasm',import.meta.url)));
const objects=[],results=[];const U='91000000-0000-4000-8000-000000000001',PET='92000000-0000-4000-8000-000000000001';
const read=privateImageReader('http://local',token,fetcher);
try{
 assert.equal(await query('select count(*) from furgo_ai.image_writers'),'0','Dedicated fresh C1 QA only');
 const fixture=readFileSync(new URL('./furgo_ai_execution_local.sql',import.meta.url),'utf8').split("select set_config('test.req'")[0].replace(/^\\set.*$/mg,'');
 if(await query(`select count(*) from auth.users where id='${U}'`)==='0')await query(fixture+'commit;');
 await query('update furgo_ai.services set active_version=3;update furgo_ai.image_capacity set limit_bytes=1000000');
 await query(`insert into furgo_ai.image_receipt_verifiers(id,secret)values('${verifier.id}',decode('${verifier.secret}','hex'));create function pg_temp.invoke(q text)returns jsonb language plpgsql as $$declare r jsonb;begin execute q into r;return jsonb_build_object('data',r,'error',null);exception when others then return jsonb_build_object('data',null,'error',sqlstate);end$$;`);
 const balances=await query(`select jsonb_agg(to_jsonb(w) order by service_id) from furgo_ai.energy_wallets w where user_id='${U}'`);
 let total=0,index=0;
 for(const f of JSON.parse(readFileSync(DIR+'/fixtures/manifest.json'))){
  const service=index%2?'nutritionist':'pet_assistant',mode=index%3?'instant':'think';index++;
  const receipt=JSON.parse(await query(`set role service_role;select public.furgo_ai_begin_context_request('${U}','${service}','${PET}','${randomUUID()}','${mode}',repeat('a',64))`));
  const id=randomUUID(),a=authority(U),original=new Uint8Array(readFileSync(DIR+'/fixtures/'+f.file)),expected=new Uint8Array(readFileSync(DIR+'/node/'+f.name+'.jpg'));let writes=0;
  const real=durableImageWriter('http://local',token,verifier,a,fetcher);const writer={async write(user,image,path,bytes){writes++;assert.deepEqual(bytes,expected);assert.notDeepEqual(bytes,original);objects.push({id:image,path,owner:user});return await real.write(user,image,path,bytes)}};
  const uploaded=await uploadPrivateImage(U,receipt.id,id,original,magick,a,writer);assert.equal(uploaded.id,id);assert.equal(writes,1);
  const integrity=async(_,image)=>JSON.parse(await query(`select jsonb_build_object('id',attachment_id,'path',object_path,'bytes',bytes,'sha256',sha256)from furgo_ai.image_writers where attachment_id='${image}'`));
  const p=await prepareImageInput({user:U,pet:PET,request:receipt.id,service,mode},[id],'General care','Inspect all selected images',{},[],a,integrity,read);
  const encoded=p.counting.input[0].content[1].image_url;assert.deepEqual(new Uint8Array(Buffer.from(encoded.split(',')[1],'base64')),expected);
  const row=JSON.parse(await query(`select jsonb_build_object('writerBytes',w.bytes,'writerSha256',w.sha256,'reservedBytes',a.reserved_bytes,'state',a.state,'receipts',(select count(*)from furgo_ai.image_terminal_receipts t where t.writer_id=w.id),'dispatches',(select count(*)from furgo_ai.image_writer_dispatches d where d.writer_id=w.id),'storageBytes',(select (metadata->>'size')::bigint from storage.objects where bucket_id='furgo-ai-images' and name=w.object_path))from furgo_ai.image_writers w join furgo_ai.image_attachments a on a.id=w.attachment_id where a.id='${id}'`));
  assert.equal(row.writerBytes,expected.length);assert.equal(row.reservedBytes,expected.length);assert.equal(row.storageBytes,expected.length);assert.equal(row.writerSha256,await sha256(expected));assert.equal(row.receipts,1);assert.equal(row.dispatches,1);assert.equal(row.state,'ready');total+=expected.length;
  assert.equal(Number(await query('select reserved_bytes from furgo_ai.image_capacity')),total);results.push({fixture:f.name,service,mode,originalBytes:original.length,processedBytes:expected.length,preparedIdentity:p.identity,...row});
 }
 assert.equal(await query(`select jsonb_agg(to_jsonb(w) order by service_id) from furgo_ai.energy_wallets w where user_id='${U}'`),balances);
 assert.equal(await query('select count(*) from furgo_ai.executions'),'0');assert.equal(await query('select count(*) from furgo_ai.image_input_counts'),'0');
 console.log(JSON.stringify({passed:true,results,originalsStored:false,totalProcessedBytes:total,energyExecutions:0,providerCalls:0,realCountingCalls:0},null,2));
}finally{
 if(!closed)for(const x of objects){const a=authority(x.owner),state=await query(`select state from furgo_ai.image_attachments where id='${x.id}'`);if(state==='ready')await a.authorize(x.owner,x.id,'delete');await cleanupImage(x.id,x.path,(p,i)=>a.claim(p,i),async p=>{await storage.remove(p);assert.equal(await storage.exists(p),false)},(p,i,t,g)=>a.acknowledge(p,i,t,g));}
 if(!closed)await query('update furgo_ai.image_capacity set limit_bytes=0;update furgo_ai.services set active_version=1');proc.stdin.end();proxy.stdin.end();
}
