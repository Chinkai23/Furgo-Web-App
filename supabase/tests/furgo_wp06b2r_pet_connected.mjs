// Real local Storage + existing durable writer. No synthetic terminal receipt helper.
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {randomUUID,randomBytes,createHmac} from 'node:crypto';
import {imageAuthority} from '../functions/_shared/furgo-ai-image-authority.ts';
import {durableImageWriter} from '../functions/_shared/furgo-ai-image-writer.ts';
import {supabaseImageStorage} from '../functions/_shared/furgo-ai-supabase-storage.ts';
import {cleanupImage} from '../functions/_shared/furgo-ai-image-cleanup.ts';
const DB='furgo-wp069-accept-b2rpet-db',STORAGE='furgo-wp069-accept-b2rpet-storage';
const proc=spawn('docker',['exec','-i',DB,'psql','-XAtq','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose','-U','supabase_admin','-d','postgres'],{stdio:['pipe','pipe','pipe']});
let output='',errors='',pending;
proc.stdout.setEncoding('utf8');proc.stderr.on('data',b=>errors+=b);
proc.stdout.on('data',chunk=>{output+=chunk;if(pending){const at=output.indexOf(pending.marker);if(at>=0&&output.slice(at).includes('\n')){const value=output.slice(0,at).trim();output=output.slice(output.indexOf('\n',at)+1);const p=pending;pending=null;p.resolve(value);}}});
proc.on('close',()=>pending?.reject(Error('SQL failure: '+errors.slice(-2400))));
const sql=q=>new Promise((resolve,reject)=>{assert.equal(pending,undefined);const marker='b2r_'+randomUUID();pending={resolve,reject,marker};proc.stdin.write('reset role;'+q+';\n\\echo '+marker+'\n');});
// null is used when no pending query, normalize for the assertion above.
const query=async q=>{if(pending===null)pending=undefined;return await sql(q);};
const quote=s=>"'"+String(s).replaceAll("'","''")+"'";
const literal=v=>v===null?'null':Array.isArray(v)?'array['+v.map(quote).join(',')+']::uuid[]':typeof v==='number'?String(v):quote(v);
const client={async rpc(name,args){assert.match(name,/^furgo_ai_image_[a-z_]+$|^furgo_ai_bind_images$/);const q=`set role service_role;select to_jsonb(public.${name}(${Object.entries(args).map(([k,v])=>k+'=>'+literal(v)).join(',')}))`;return {data:JSON.parse((await query(q)).split('\n').at(-1)),error:null};}};
const A='99000000-0000-4000-8000-000000000001',B='99000000-0000-4000-8000-000000000002';
const authority=u=>imageAuthority(u,client,client);
const env=JSON.parse(execFileSync('docker',['inspect','--format','{{json .Config.Env}}','furgo-wp069-accept-b2rpet-auth'],{encoding:'utf8'}));
const jwtSecret=env.find(s=>s.startsWith('GOTRUE_JWT_SECRET=')).slice(18),enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const h=enc({alg:'HS256',typ:'JWT'}),p=enc({role:'service_role',exp:Math.floor(Date.now()/1000)+7200}),token=h+'.'+p+'.'+createHmac('sha256',jwtSecret).update(h+'.'+p).digest('base64url');
const verifier={id:randomUUID(),secret:randomBytes(32).toString('hex')};
const proxyCode=`const readline=require('readline');readline.createInterface({input:process.stdin}).on('line',async line=>{try{const x=JSON.parse(line);const r=await fetch('http://127.0.0.1:5000'+x.path,{method:x.method,headers:x.headers,body:x.body?Buffer.from(x.body,'base64'):undefined,redirect:'error',signal:AbortSignal.timeout(20000)});console.log(JSON.stringify({status:r.status,body:await r.text()}));}catch(e){console.log(JSON.stringify({error:e.message}));}});`;
const proxy=spawn('docker',['exec','-i',STORAGE,'node','-e',proxyCode],{stdio:['pipe','pipe','pipe']});let network='',networkPending;
proxy.stdout.setEncoding('utf8');proxy.stderr.on('data',()=>{});proxy.stdout.on('data',s=>{network+=s;const end=network.indexOf('\n');if(end>=0){const response=JSON.parse(network.slice(0,end));network=network.slice(end+1);const p=networkPending;networkPending=undefined;response.error?p.reject(Error('Local Storage transport failed')):p.resolve(response);}});
proxy.on('close',()=>networkPending?.reject(Error('Local Storage proxy closed')));
const status=[];
const fetcher=async(url,options={})=>{assert.equal(networkPending,undefined);const result=await new Promise((resolve,reject)=>{networkPending={resolve,reject};proxy.stdin.write(JSON.stringify({path:new URL(url).pathname.replace('/storage/v1',''),method:options.method||'GET',headers:options.headers,body:options.body?Buffer.from(options.body).toString('base64'):null})+'\n');});status.push({method:options.method||'GET',status:result.status});return new Response(result.body,{status:result.status});};
const storage=supabaseImageStorage('http://local',token,fetcher),bytes=Buffer.from('ffd8ffe000104a46494600010100000100010000ffd9','hex');
assert.equal(bytes.length,22);
const id=n=>'99000000-0000-4000-8000-0000000000'+n;
const attachment=async n=>JSON.parse(await query(`select jsonb_build_object('id',id,'owner',user_id,'path',object_path) from furgo_ai.image_attachments where id='${id(n)}'`));
const held=new Map();
async function write(n,hold=false){const x=await attachment(n),a=authority(x.owner);let release,arrived;const gate=new Promise(r=>release=r),atReceipt=new Promise(r=>arrived=r);
 const wrapped=hold?{...a,async receipt(p){arrived();await gate;await a.receipt(p);}}:a;
 const task=durableImageWriter('http://local',token,verifier,wrapped,fetcher).write(x.owner,x.id,x.path,bytes);
 if(hold){await Promise.race([atReceipt,task.then(()=>{throw Error('Missing receipt barrier')})]);held.set(n,{release,task});}else await task;
}
async function receipt(n){const x=held.get(n);assert.ok(x);x.release();await x.task;held.delete(n);}
let success=false;
try{
 assert.equal(await query("select count(*) from auth.users where id='"+A+"'"),'0','Fresh disposable fixture required');
 assert.equal(await query("select count(*) from information_schema.columns where table_schema='public' and table_name='pet_profiles' and column_name='pet_data_version'"),'1','Verified QA dependency required');
 await query(`insert into furgo_ai.image_receipt_verifiers(id,secret) values('${verifier.id}',decode('${verifier.secret}','hex'))`);
 const source=readFileSync(new URL('./furgo_wp06a4r_nutrition_pet_isolation.sql',import.meta.url),'utf8').replace(/^\\set.*$/mg,'');
 const parts=source.split(/^-- @b2r:(\w+)\s*$/m);
 for(let i=0;i<parts.length;i+=2){if(parts[i].trim())await query(parts[i]);const stage=parts[i+1];if(!stage)continue;
  if(stage==='ready51_52'){await write(51);await write(52);}
  else if(stage==='ready53_54_55'){for(const n of [53,54,55])await write(n);}
  else if(stage==='hold56_57'){await write(56,true);await write(57,true);}
  else if(stage==='receipt56')await receipt(56);
  else if(stage==='cleanup'){
   await receipt(57);const x=await attachment(57);await authority(x.owner).outcome(x.id,x.path,'settled');
   for(const n of [51,52,53,54,55,56,57]){const x=await attachment(n),a=authority(x.owner);let grant;
    const state=await query(`select state from furgo_ai.image_attachments where id='${x.id}'`);
    if(state==='ready')await a.authorize(x.owner,x.id,'delete');
    await cleanupImage(x.id,x.path,async(p,i)=>(grant=await a.claim(p,i)),async p=>{await storage.remove(p);assert.equal(await storage.exists(p),false);},(p,i,t,g)=>a.acknowledge(p,i,t,g));
    await a.acknowledge(x.path,x.id,grant.token,grant.generation);
   }
   assert.equal(await query('select reserved_bytes from furgo_ai.image_capacity'),'0');
  }else throw Error('Unknown stage');
 }
 const proof=JSON.parse(await query("select jsonb_build_object('writers',(select count(*) from furgo_ai.image_writers),'dispatches',(select count(*) from furgo_ai.image_writer_dispatches),'receipts',(select count(*) from furgo_ai.image_terminal_receipts),'confirmed_cleanup',(select count(*) from furgo_ai.image_cleanup_queue where confirmed_at is not null),'reserved_bytes',(select reserved_bytes from furgo_ai.image_capacity),'objects',(select count(*) from storage.objects where bucket_id='furgo-ai-images'))"));
 assert.deepEqual(proof,{writers:7,dispatches:7,receipts:7,confirmed_cleanup:7,reserved_bytes:0,objects:0});
 success=true;console.log(JSON.stringify({passed:true,originalSQLAssertions:'all passed',additionalAssertions:['stale_pet_version','actor_mismatch','actual_writer_receipts','real_storage_delete','duplicate_cleanup_ack'],proof,storageHTTP:status,externalProviderCalls:0},null,2));
}finally{
 // Release only authentic original-response barriers, never manufacture closure.
 for(const x of held.values()){x.release();await x.task;}
 if(success)await query("update furgo_ai.image_capacity set limit_bytes=0;update furgo_ai.services set active_version=1");
 proc.stdin.end();proxy.stdin.end();
}
