import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {executeRequest} from '../functions/_shared/furgo-ai-engine.ts';
import {prepareImageInput,sha256,generationInput} from '../functions/_shared/furgo-ai-image-input.ts';
import {imageExecutionStore} from '../functions/_shared/furgo-ai-execution-store.ts';
async function fixture(){
 const user=randomUUID(),request=randomUUID(),pet=randomUUID(),id=randomUUID(),bytes=new Uint8Array([255,216,255,192,0,8,8,0,8,0,16,1,255,218,0,2,255,217]);
 const authority={async bind(){},async providerAuthorize(){}};
 const p=await prepareImageInput({user,request,pet,service:'pet_assistant',mode:'instant'},[id],'system','question',{},[],authority,async()=>({id,path:'synthetic',bytes:bytes.length,sha256:await sha256(bytes)}),async()=>bytes);
 const context={user,request,pet,service:'pet_assistant',mode:'instant',model:'gpt-6-luna',effort:'none',images:[id],generation:1,config:3,pricing:1,fx:1};
 return {p,authority,context};
}
test('shared execution orders count, atomic reserve, claim, generation and existing capture/settle',async()=>{
 const f=await fixture(),log=[];let captured,reserved=false,generated;
 const client={async rpc(name,args){log.push(name);let data=true;
  if(name==='furgo_ai_image_count_context')data=f.context;
  if(name==='furgo_ai_record_image_count')data='ticket';
  if(name==='furgo_ai_reserve_image_execution'){data=reserved?{dispatch:false,state:'settled'}:{dispatch:true,mode:'instant',maxOutput:400,identity:f.p.identity};reserved=true;}
  if(name==='furgo_ai_capture_response')captured=args.p_usage;
  return {data,error:null};}};
 const store=imageExecutionStore(client,f.p.request.user,f.authority,{async count(input,identity){log.push('count');assert.equal(input,f.p.counting);return {identity,inputTokens:1800}}});
 const provider={async *execute(){throw Error('text downgrade')},async *executePrepared(p,n){log.push('generation');generated=generationInput(p,n);yield {type:'text',text:'answer'};yield {type:'terminal',status:'completed',usage:{input:1600,cached:200,output:150,image_tokens:900,reasoning_tokens:50}};}};
 assert.equal(await executeRequest(f.p.request.request,f.p,store,provider),'completed');
 assert.deepEqual(captured,{input:1600,cached:200,output:150});assert.equal(generated.input,f.p.counting.input);
 assert.ok(log.indexOf('count')<log.indexOf('furgo_ai_reserve_image_execution'));
 assert.ok(log.indexOf('furgo_ai_claim_image_dispatch')<log.indexOf('generation'));
 assert.equal(await executeRequest(f.p.request.request,f.p,store,provider),'settled');assert.equal(log.filter(x=>x==='generation').length,1);
});
for(const value of [null,{}, {identity:'wrong',inputTokens:100},{inputTokens:-1},{inputTokens:0},{inputTokens:4001},{inputTokens:Infinity}])
 test('malformed or mismatched counter cannot reserve: '+JSON.stringify(value),async()=>{
  const f=await fixture();let reservations=0;
  const client={async rpc(name){if(name==='furgo_ai_image_count_context')return {data:f.context,error:null};reservations++;return {data:true,error:null};}};
  const store=imageExecutionStore(client,f.p.request.user,f.authority,{async count(input,identity){return value&&{identity,...value};}});
  await assert.rejects(store.reservePrepared(f.p));assert.equal(reservations,0);
 });
test('claim rejection never calls generation; ambiguous dispatch uses existing recovery',async()=>{
 const f=await fixture();let calls=0,unknown=0;
 const store={async reservePrepared(){return {dispatch:true,mode:'instant',maxOutput:400,identity:f.p.identity}},async claimPrepared(){return false},async reauthorizeDisclosure(){return true},async markUnknown(){unknown++}};
 const provider={async *execute(){calls++},async *executePrepared(){calls++}};
 assert.equal(await executeRequest(f.p.request.request,f.p,store,provider),'authorization_expired');assert.equal(calls,0);assert.equal(unknown,1);
});
