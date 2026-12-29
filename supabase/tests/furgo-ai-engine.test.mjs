import test from 'node:test';
import assert from 'node:assert/strict';
import { fixed, energyUnits, affordable, executeRequest, quickReply } from '../functions/_shared/furgo-ai-engine.ts';
import { mockProvider, boundedPrompt } from '../functions/_shared/furgo-ai-provider.ts';
const price={input:'0.10',cached:'0.01',output:'0.50',fx:'4.5',multiplier:'1.25',energyPerMyr:'10000',buffer:'1.05'};
test('decimal costs and affordable output',()=>{
  assert.equal(fixed('1.25'),125000000n);
  assert.equal(energyUnits(price,{input:1000,cached:0,output:0}),562500000n);
  assert.equal(affordable(price,'instant',4000,0n),null);
  assert.equal(affordable(price,'instant',4000,999999999999n),400);
});
test('budget and narrow quick replies',()=>{
  assert.throws(()=>boundedPrompt('system','x'.repeat(1201),{},[]));
  assert.throws(()=>boundedPrompt('system','hi',{x:'x'.repeat(33000)},[]));
  assert.equal(quickReply('hello what is the dosage?'),null);
});
test('mock dispatch once and capture before settlement',async()=>{
  const provider=mockProvider(); let dispatched=false; const log=[];
  const store={
    async reserveAndAuthorize(){if(dispatched)return {dispatch:false,state:'completed'}; dispatched=true;return {dispatch:true,mode:'instant',maxOutput:400};},
    async reauthorizeDisclosure(){return true;},
    async capture(id,r){log.push(r.text);},
    async settle(){log.push('settled');},
    async markUnknown(){log.push('unknown');}
  };
  assert.equal(await executeRequest('id','prompt',store,provider),'completed');
  assert.equal(await executeRequest('id','prompt',store,provider),'completed');
  assert.equal(provider.calls,1); assert.deepEqual(log,['Synthetic reply','settled']);
});
test('ambiguous dispatch is never retried',async()=>{
  let calls=0,unknown=0;
  const provider={async *execute(){calls++;throw Error('timeout');}};
  const store={
    async reserveAndAuthorize(){return calls ? {dispatch:false,state:'unknown'} : {dispatch:true,mode:'instant',maxOutput:400};},
    async reauthorizeDisclosure(){return true;},
    async capture(){throw Error('unexpected');},
    async settle(){throw Error('unexpected');},
    async markUnknown(){unknown++;}
  };
  assert.equal(await executeRequest('id','prompt',store,provider),'recovery_pending');
  assert.equal(await executeRequest('id','prompt',store,provider),'unknown');
  assert.equal(calls,1); assert.equal(unknown,1);
});
test('settlement failure leaves captured result for recovery',async()=>{
  let captured=false;
  const store={
    async reserveAndAuthorize(){return {dispatch:true,mode:'think',maxOutput:800};},
    async reauthorizeDisclosure(){return true;},
    async capture(){captured=true;},
    async settle(){throw Error('database unavailable');},
    async markUnknown(){throw Error('unexpected');}
  };
  assert.equal(await executeRequest('id','prompt',store,mockProvider()),'recovery_pending');
  assert.equal(captured,true);
});
test('Responses streaming uses explicit parameters and parses terminal usage',async()=>{
  const {responsesProvider}=await import('../functions/_shared/furgo-ai-provider.ts');
  let body;
  const fake=async(_url,opts)=>{
    if(_url.endsWith('/input_tokens'))return Response.json({object:'response.input_tokens',input_tokens:10});
    body=JSON.parse(opts.body);
    return new Response('data: '+JSON.stringify({type:'response.output_text.delta',delta:'hello'})+'\r\n\r\n'+
      'data: '+JSON.stringify({type:'response.completed',response:{model:'gpt-6-luna',service_tier:'default',reasoning:{effort:'none'},
      prompt_cache_options:{mode:'explicit',ttl:'30m'},usage:{input_tokens:10,
      input_tokens_details:{cached_tokens:0,cache_write_tokens:0},output_tokens:5}}})+'\r\n\r\n');
  };
  const events=[];
  const provider=responsesProvider('synthetic',fake);const prepared=await provider.prepareText('instant',boundedPrompt('system','hello',{},[]));
  await provider.countText(prepared);
  for await (const e of provider.executeCounted(prepared,128)) events.push(e);
  assert.equal(body.store,false); assert.equal(body.reasoning.effort,'none');
  assert.equal(body.service_tier,'default'); assert.deepEqual(body.prompt_cache_options,{mode:'explicit',ttl:'30m'});
  assert.equal(body.instructions,'system');
  assert.deepEqual(events,[{type:'text',text:'hello'},{type:'terminal',status:'completed',usage:{input:10,cached:0,output:5}}]);
});
test('stop before validated terminal prevents all checkpoint and client delivery',async()=>{
  const checkpoints=[], emitted=[]; let active=true,unknown=0;
  const store={
    async reserveAndAuthorize(){return {dispatch:true,mode:'instant',maxOutput:400};},
    async reauthorizeDisclosure(){return active;},
    async checkpoint(id,seq,text){checkpoints.push([seq,text.length]);return true;},
    async capture(){throw Error('unexpected capture');},async settle(){throw Error('unexpected settle');},
    async markUnknown(){unknown++;}
  };
  const provider={async *execute(){
    yield {type:'text',text:'a'.repeat(512)};
    active=false; yield {type:'text',text:'private'};
  }};
  assert.equal(await executeRequest('id','prompt',store,provider,t=>emitted.push(t.length)),'recovery_pending');
  assert.deepEqual(checkpoints,[]);
  assert.deepEqual(emitted,[]); assert.equal(unknown,1);
});
test('limit response preserves reliable usage for settlement',async()=>{
  let captured,settled=0;
  const store={
    async reserveAndAuthorize(){return {dispatch:true,mode:'think',maxOutput:800};},
    async reauthorizeDisclosure(){return true;},
    async capture(_id,r){captured=r;},async settle(){settled++;},async markUnknown(){throw Error('unexpected');}
  };
  const provider={async *execute(){yield {type:'text',text:'Partial answer'};
    yield {type:'terminal',status:'limit',usage:{input:20,cached:5,output:800}};}};
  assert.equal(await executeRequest('id','prompt',store,provider),'limit');
  assert.equal(captured.status,'limit'); assert.equal(captured.usage.output,800); assert.equal(settled,1);
});
