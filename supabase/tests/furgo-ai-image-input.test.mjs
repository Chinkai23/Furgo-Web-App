import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { prepareImageInput, countPreparedInput, generationInput, privateImageReader, sha256 } from '../functions/_shared/furgo-ai-image-input.ts';
import { imageAuthority } from '../functions/_shared/furgo-ai-image-authority.ts';
import { executeRequest } from '../functions/_shared/furgo-ai-engine.ts';
import { handleAi } from '../functions/_shared/furgo-ai-handler.ts';
import { imageCapability } from '../functions/_shared/furgo-ai-image-tokens.ts';
// Minimal synthetic JPEG structure; actual decoder/package acceptance remains WP06C.
export function jpeg(w=16,h=8){return new Uint8Array([255,216,255,192,0,8,8,h>>8,h&255,w>>8,w&255,1,255,218,0,2,255,217]);}
async function fixture(service='pet_assistant',mode='instant',count=1){
 const req={user:randomUUID(),request:randomUUID(),service,mode,pet:randomUUID()},ids=Array.from({length:count},()=>randomUUID());
 const bytes=jpeg(),log=[];let allowed=true;
 const server={async rpc(name,args){log.push(name);return {data:allowed,error:!allowed}}};
 const authority=imageAuthority(req.user,server,server);
 const records=new Map(ids.map((id,i)=>[id,{id,path:'synthetic/'+i,bytes:bytes.length,sha256:null}]));
 for(const record of records.values())record.sha256=await sha256(bytes);
 const integrity=async(r,id)=>{assert.equal(r.request,req.request);return records.get(id);};
 const read=async()=>bytes;
 const prepare=(overrides={})=>prepareImageInput(overrides.req??req,overrides.ids??ids,'system','analyze',{species:'dog'},['prior text'],authority,overrides.integrity??integrity,overrides.read??read);
 return {req,ids,bytes,records,authority,prepare,log,revoke(){allowed=false;}};
}
for(const service of ['pet_assistant','nutritionist'])for(const mode of ['instant','think'])for(const count of [1,2,3])
 test(`${service}/${mode}/${count}: ordered immutable multimodal payload and counting identity`,async()=>{
  const f=await fixture(service,mode,count),p=await f.prepare();let observed;
  const counted=await countPreparedInput(p,f.authority,{async count(input,identity){observed=input;return {identity,inputTokens:4000}}});
  const g=generationInput(p,mode==='instant'?400:800);
  assert.equal(g.input,observed.input);assert.equal(g.instructions,observed.instructions);assert.equal(counted.identity,p.identity);
  assert.deepEqual(p.images,f.ids);assert.equal(g.store,false);assert.equal(g.input[0].content.length,count+1);
  assert.equal(g.model,mode==='instant'?'gpt-6-luna':'gpt-6.1-terra');
  for(const content of g.input[0].content.slice(1)){assert.equal(content.type,'input_image');assert.equal(content.image_url,'data:image/jpeg;base64,'+Buffer.from(f.bytes).toString('base64'));assert.equal('detail' in content,false);}
  assert.throws(()=>g.input[0].content.push({}));assert.throws(()=>{p.request.mode='think';});
  const wire=JSON.stringify(g);assert.equal(wire.includes('synthetic/'),false);assert.equal(wire.includes(f.req.user),false);
  assert.ok(f.log.includes('furgo_ai_bind_images'));assert.ok(f.log.includes('furgo_ai_image_provider_authorize'));
 });
test('selection invalidity rejects before authority/retrieval',async()=>{
 const f=await fixture();for(const ids of [[],[...f.ids,...f.ids],Array.from({length:4},()=>randomUUID()),['bad']])await assert.rejects(f.prepare({ids}),/invalid_images/);
 assert.equal(f.log.length,0);
});
test('authority denials fail entire request before any provider count',async()=>{
 const f=await fixture();f.revoke();await assert.rejects(f.prepare(),/image_unavailable/);
});
test('retrieval validates immutable digest, byte size, processed format and dimensions',async()=>{
 const f=await fixture();
 await assert.rejects(f.prepare({read:async()=>new Uint8Array([1])}),/integrity/);
 for(const bytes of [jpeg(1281,1),new Uint8Array([1,2,3])]){
  const id=f.ids[0],record={id,path:'synthetic',bytes:bytes.length,sha256:await sha256(bytes)};
  await assert.rejects(f.prepare({integrity:async()=>record,read:async()=>bytes}));
 }
 await assert.rejects(f.prepare({integrity:async()=>({...f.records.get(f.ids[0]),sha256:'bad'})}),/invalid_integrity/);
 await assert.rejects(f.prepare({read:async()=>{f.revoke();return f.bytes;}}),/image_unavailable/);
});
test('revalidation before and after count denies revoked requests',async()=>{
 const f=await fixture(),p=await f.prepare();let calls=0;
 await assert.rejects(countPreparedInput(p,f.authority,{async count(input,identity){calls++;f.revoke();return {identity,inputTokens:100}}}),/image_unavailable/);
 assert.equal(calls,1);await assert.rejects(countPreparedInput(p,f.authority,{async count(){calls++;}}),/image_unavailable/);assert.equal(calls,1);
});
test('count identity, bounds and forged prepared inputs are rejected',async()=>{
 const f=await fixture(),p=await f.prepare();
 for(const inputTokens of [-1,NaN,Infinity,4001,1.5])await assert.rejects(countPreparedInput(p,f.authority,{async count(i,identity){return {identity,inputTokens}}}));
 await assert.rejects(countPreparedInput(p,f.authority,{async count(){return {identity:'wrong',inputTokens:100}}}),/identity/);
 await assert.rejects(countPreparedInput({...p},f.authority,{async count(){throw Error('unexpected')}}),/invalid_prepared/);
 const reverse=await fixture('nutritionist','instant',2),a=await reverse.prepare(),b=await reverse.prepare({ids:[...reverse.ids].reverse()});assert.notEqual(a.identity,b.identity);
});
test('billable engine rejects image input before reservation or provider execution',async()=>{
 const f=await fixture(),p=await f.prepare();let calls=0;
 const store={async reserveAndAuthorize(){calls++;throw Error('unexpected')}};
 const provider={async *execute(){calls++;throw Error('unexpected')}};
 await assert.rejects(executeRequest(f.req.request,p,store,provider),/image_reservation_unavailable/);assert.equal(calls,0);
 assert.equal(imageCapability(p.counting.model).eligible,false);
});
test('customer image requests cannot downgrade into quick/local/text execution or enable overrides',async()=>{
 let calls=0;
 for(const name of ['imageIds','images','attachments']){
  const res=await handleAi(new Request('http://local',{method:'POST',body:JSON.stringify({message:'hello',[name]:[randomUUID()],mock:true,imageEligibility:true})}),'nutritionist',()=>{calls++;return 'true';});
  assert.equal(res.status,503);assert.equal((await res.json()).error,'image_execution_unavailable');
 }assert.equal(calls,0);
});
test('bounded private reader uses fixed bucket, server credentials and redirect denial',async()=>{
 let captured;
 const read=privateImageReader('http://local','synthetic-secret',async(url,options)=>{captured={url,options};return new Response(jpeg());});
 assert.deepEqual(await read('synthetic/object',18),jpeg());assert.ok(captured.url.includes('/furgo-ai-images/synthetic/object'));assert.equal(captured.options.redirect,'error');
 await assert.rejects(read('../escape',18));
 for(const response of [new Response(new Uint8Array(19)),new Response('x',{headers:{'content-length':'19'}}),new Response(null,{status:403})]){
  const reader=privateImageReader('http://local','synthetic-secret',async()=>response);await assert.rejects(reader('object',18));
 }
});
