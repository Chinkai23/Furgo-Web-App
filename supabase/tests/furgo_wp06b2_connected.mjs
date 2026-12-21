// Disposable QA only. Real SQL authority; synthetic receipts and in-memory Storage/provider.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {imageAuthority} from '../functions/_shared/furgo-ai-image-authority.ts';
import {prepareImageInput,countPreparedInput,generationInput,privateImageReader,sha256} from '../functions/_shared/furgo-ai-image-input.ts';
import {executeRequest} from '../functions/_shared/furgo-ai-engine.ts';
const DB='furgo-wp069-accept-wp06b2-db';
const proc=spawn('docker',['exec','-i',DB,'psql','-XAtq','-U','supabase_admin','-d','postgres'],{stdio:['pipe','pipe','pipe']});
let output='',pending;proc.stdout.setEncoding('utf8');proc.stderr.on('data',()=>{});
proc.stdout.on('data',chunk=>{output+=chunk;if(pending){const end=output.indexOf(pending.marker+' ');if(end>=0){const tail=output.slice(end);if(!tail.includes('\n'))return;const state=tail.split('\n')[0].split(' ')[1];const result=output.slice(0,end).trim();output=tail.slice(tail.indexOf('\n')+1);const p=pending;pending=null;state==='00000'?p.resolve(result):p.reject(Error('SQLSTATE '+state));}}});
proc.on('close',()=>{pending?.reject(Error('QA SQL connection closed'));});
const sql=q=>new Promise((resolve,reject)=>{if(pending)throw Error('Concurrent QA SQL');const marker='b2_'+randomUUID();pending={marker,resolve,reject};proc.stdin.write('reset role;'+q+';\n\\echo '+marker+' :SQLSTATE\n');});
const U='99000000-0000-4000-8000-000000000001',B='99000000-0000-4000-8000-000000000002',P='99000000-0000-4000-8000-000000000011';
const bytes=new Uint8Array([255,216,255,192,0,8,8,0,8,0,16,1,255,218,0,2,255,217]),digest=await sha256(bytes);
const fresh=await sql('select count(*) from furgo_ai.image_attachments')==='0';
const source=readFileSync(new URL('./furgo_ai_image_binding_local.sql',import.meta.url),'utf8');
let seed=source.slice(0,source.indexOf("select set_config('img.receipt'"));
const helper=readFileSync(new URL('./furgo_wp06a8b1_contract_fixture.sql',import.meta.url),'utf8').replace("repeat('a',64)","'"+digest+"'");
seed=seed.replace('begin;',()=> 'begin;\n'+helper);
seed+='reset role;update furgo_ai.image_capacity set limit_bytes=100000;\n';
const cases=[];
for(const service of ['pet_assistant','nutritionist'])for(const mode of ['instant','think'])for(const n of [1,2,3]){
 const request=randomUUID(),ids=Array.from({length:n},()=>randomUUID());cases.push({user:U,request,service,mode,pet:P,ids});
 seed+=`select public.furgo_ai_begin_context_request('${U}','${service}','${P}','${request}','${mode}',repeat('b',64));\n`;
 // The API-generated request UUID differs from client id; resolve below through client_request_id.
 for(const id of ids)seed+=`select pg_temp.contract_register('${U}',(select id from furgo_ai.requests where client_request_id='${request}'),'${id}',18);select pg_temp.contract_outcome('${id}',(select object_path from furgo_ai.image_attachments where id='${id}'),'settled');select public.furgo_ai_image_authorize('${U}','${id}','finalize');\n`;
}
seed+='commit;';
if(fresh){await sql(seed);for(const c of cases)c.request=await sql(`select id from furgo_ai.requests where client_request_id='${c.request}'`);}
else {
 const saved=JSON.parse(await sql(`select jsonb_agg(x) from (select r.user_id as user,r.id as request,r.service_id as service,r.mode,r.selected_pet_id as pet,array_agg(a.id order by a.created_at) as ids from furgo_ai.requests r join furgo_ai.image_attachments a on a.request_id=r.id group by r.id) x`));
 assert.equal(saved.length,12,'Only this isolated harness checkpoint may resume');cases.splice(0,cases.length,...saved);
}
const quoted=s=>"'"+String(s).replaceAll("'","''")+"'";
const rpc={async rpc(name,args){
 try{
 let query;
 if(name==='furgo_ai_bind_images')query=`select public.furgo_ai_bind_images(${quoted(args.p_user)},${quoted(args.p_request)},array[${args.p_images.map(quoted).join(',')}]::uuid[])`;
 else if(name==='furgo_ai_image_provider_authorize')query=`select public.furgo_ai_image_provider_authorize(${quoted(args.p_user)},${quoted(args.p_request)},${quoted(args.p_image)})`;
 else throw Error('Unexpected RPC');
 return {data:await sql('set role service_role;'+query)==='t',error:null};
 }catch{return {data:null,error:true};}
}};
const authority=imageAuthority(U,rpc,rpc),integrity=async(req,id)=>JSON.parse(await sql(`select jsonb_build_object('id',w.attachment_id,'path',w.object_path,'bytes',w.bytes,'sha256',w.sha256) from furgo_ai.image_writers w where w.attachment_id=${quoted(id)}`));
const read=privateImageReader('http://synthetic-storage','synthetic-credential',async()=>new Response(bytes));
const finance=async()=>await sql("select jsonb_build_object('wallets',(select jsonb_agg(to_jsonb(w) order by user_id,service_id) from furgo_ai.energy_wallets w),'executions',(select count(*) from furgo_ai.executions))");
const before=await finance();let mockCalls=0;const payloadSummary=[];
// Test-only transport: inspect the serialized generation request; performs no network I/O.
const mockGeneration=async(payload)=>{const observed=JSON.parse(JSON.stringify(payload));assert.equal(observed.store,false);assert.equal(observed.input[0].content[1].type,'input_image');mockCalls++;return new Response(JSON.stringify({usage:{input_tokens:1500,output_tokens:10}}));};
const prep=c=>prepareImageInput(c,c.ids,'general care','analyze selected images',{species:'dog'},[],authority,integrity,read);
for(const c of cases){const p=await prep(c);const count=await countPreparedInput(p,authority,{async count(input,identity){return {identity,inputTokens:1500}}});
 await countPreparedInput(p,authority,{async count(input,identity){const payload=generationInput(p,c.mode==='instant'?400:800);assert.equal(payload.input,input.input);assert.equal(payload.store,false);assert.deepEqual(p.images,c.ids);await mockGeneration(payload);payloadSummary.push({service:c.service,mode:c.mode,images:payload.input[0].content.length-1,identity:identity,inputTokens:count.inputTokens});return {identity,inputTokens:1500}}});
 await assert.rejects(executeRequest(c.request,p,{async reserveAndAuthorize(){throw Error('unexpected reservation')}},{async *execute(){throw Error('unexpected dispatch')}}),/image_reservation_unavailable/);
}
const c=cases.find(x=>x.service==='pet_assistant'),id=c.ids[0];
for(const state of ['pending','deleted','expired']){await sql(`update furgo_ai.image_attachments set state='${state}' where id='${id}'`);await assert.rejects(prep(c));await sql(`update furgo_ai.image_attachments set state='ready' where id='${id}'`);}
for(const mutation of ["expires_at=now()-interval '1 day'","generation=generation+1"]){await sql(`begin;update furgo_ai.image_attachments set ${mutation} where id='${id}';commit;`);await assert.rejects(prep(c));await sql(`update furgo_ai.image_attachments set expires_at=now()+interval '30 days',generation=(select conversation_generation from furgo_ai.requests where id='${c.request}') where id='${id}'`);}
await assert.rejects(prep({...c,ids:cases.find(x=>x.service!==c.service).ids}));
const other=JSON.parse(await sql(`set role service_role;select public.furgo_ai_begin_context_request('${B}','nutritionist','99000000-0000-4000-8000-000000000013','${randomUUID()}','instant',repeat('c',64))`));
await assert.rejects(prep({...c,user:B,request:other.id}));
const pet=JSON.parse(await sql(`set role service_role;select public.furgo_ai_begin_context_request('${U}','pet_assistant','99000000-0000-4000-8000-000000000012','${randomUUID()}','instant',repeat('c',64))`));await assert.rejects(prep({...c,request:pet.id,pet:'99000000-0000-4000-8000-000000000012'}));
let p=await prep(c);await sql(`update furgo_ai.image_attachments set state='deleted' where id='${id}'`);await assert.rejects(countPreparedInput(p,authority,{async count(){throw Error('must not count')}}));await sql(`update furgo_ai.image_attachments set state='ready' where id='${id}'`);
for(const change of ["update furgo_ai.services set active_version=1 where service_id='pet_assistant'",`update furgo_ai.conversations set generation=generation+1 where id=(select conversation_id from furgo_ai.requests where id='${c.request}')`]){
 p=await prep(c);await sql('begin;'+change);await assert.rejects(countPreparedInput(p,authority,{async count(){throw Error('must not count')}}));
 await sql('rollback');
}
p=await prep(c);await sql(`begin;set local role authenticated;select set_config('request.jwt.claim.sub','${U}',false);select public.furgo_ai_set_consent('pet_assistant','wp05-local-v1',false,false)`);await assert.rejects(countPreparedInput(p,authority,{async count(){throw Error('must not count')}}));await sql('rollback');
assert.equal(await finance(),before);assert.equal(mockCalls,12);
console.log(JSON.stringify({passed:true,authorizedPayloads:payloadSummary,denials:['cross_customer','cross_service','cross_pet','pending','deleted','expired','timestamp_expired','stale_attachment','stale_conversation','rollout','consent','delete_after_prepare'],walletsAndExecutionsUnchanged:true,externalProviderCalls:0,storage:'bounded mock byte retrieval; synthetic signed SQL writer receipts; not real Storage/decoder acceptance'},null,2));

proc.stdin.end();
