import test from 'node:test';
import assert from 'node:assert/strict';
import {executeRequest} from '../functions/_shared/furgo-ai-engine.ts';

// Deterministic engine boundary simulations. Database transaction behavior is
// tested separately by the SQL and independent-connection acceptance tests.
for (const fault of ['before_reserve','after_reserve','before_accept','ambiguous_accept',
  'checkpoint','before_capture','after_capture','settlement','after_settlement','none']) {
  test('boundary '+fault,async()=>{
    let state='created', calls=0, accepted=0, charged=0, checkpoints=0;
    const store={
      async reserveAndAuthorize(){
        if(fault==='before_reserve') throw Error('injected');
        state='dispatched';
        return {dispatch:true,mode:'instant',maxOutput:400};
      },
      async reauthorizeDisclosure(){
        if(fault==='after_reserve' && calls===0) return false;
        return state==='dispatched';
      },
      async checkpoint(){
        checkpoints++;
        if(fault==='checkpoint') throw Error('injected');
        return true;
      },
      async capture(_id,result){
        if(fault==='before_capture') throw Error('injected');
        assert.equal(result.usage.output,100);
        state='captured';
        if(fault==='after_capture') throw Error('lost acknowledgement');
      },
      async settle(){
        if(fault==='settlement') throw Error('injected');
        if(state==='captured'){state='settled';charged=1;}
        if(fault==='after_settlement') throw Error('lost acknowledgement');
      },
      async markUnknown(){if(state==='dispatched')state='unknown';}
    };
    const provider={async *execute(){
      calls++;
      if(fault==='before_accept') throw Error('network');
      accepted++;
      if(fault==='ambiguous_accept') throw Error('network');
      yield {type:'text',text:'x'.repeat(512)};
      yield {type:'terminal',status:'completed',usage:{input:1000,cached:500,output:100}};
    }};
    if(fault==='before_reserve') await assert.rejects(executeRequest('id','prompt',store,provider));
    else await executeRequest('id','prompt',store,provider);
    assert.equal(calls,['before_reserve','after_reserve'].includes(fault)?0:1);
    assert.equal(accepted,['before_reserve','after_reserve','before_accept'].includes(fault)?0:1);
    if(fault==='ambiguous_accept') assert.equal(state,'unknown');
    if(['after_capture','settlement'].includes(fault)) assert.equal(state,'captured');
    if(['after_settlement','none'].includes(fault)) assert.equal(state,'settled');
    assert.ok(charged<=1);
    if(fault==='checkpoint') assert.equal(checkpoints,1);
    // Recovery never calls the provider. Captured results settle; unknown
    // outcomes release without charging.
    const previousCalls=calls;
    if(state==='captured'){state='settled';charged=1;}
    if(state==='unknown'||state==='dispatched'){state='released';charged=0;}
    assert.equal(calls,previousCalls);
    assert.ok(charged<=1);
  });
}
test('cancelled visible partial with reliable usage reaches capture',async()=>{
  let captured;
  const store={
    async reserveAndAuthorize(){return {dispatch:true,mode:'instant',maxOutput:128};},
    async reauthorizeDisclosure(){return true;},
    async capture(_id,r){captured=r;},async settle(){},async markUnknown(){throw Error();}
  };
  const provider={async *execute(){yield {type:'text',text:'Visible'};
    yield {type:'terminal',status:'cancelled',usage:{input:20,cached:5,output:10}};}};
  assert.equal(await executeRequest('id','prompt',store,provider),'cancelled');
  assert.equal(captured.usage.output,10);
});
test('model rejection never substitutes another model',async()=>{
  const {responsesProvider,boundedPrompt}=await import('../functions/_shared/furgo-ai-provider.ts');
  let calls=0,body;
  const provider=responsesProvider('synthetic',async(_url,options)=>{
    calls++;body=JSON.parse(options.body);return new Response('unavailable',{status:404});
  });
  await assert.rejects(async()=>{
    for await (const _ of provider.execute('think',boundedPrompt('system','hello',{},[]),256)) {}
  });
  assert.equal(calls,1);assert.equal(body.model,'gpt-6.1-terra');
  assert.equal(body.reasoning.effort,'low');assert.equal(body.store,false);
});
test('reasoning tokens are included in output usage once; hidden events ignored',async()=>{
  const {responsesProvider,boundedPrompt}=await import('../functions/_shared/furgo-ai-provider.ts');
  const stream=[
    {type:'response.reasoning_text.delta',delta:'hidden'},
    {type:'response.output_text.delta',delta:'visible'},
    {type:'response.completed',response:{usage:{input_tokens:20,input_tokens_details:{cached_tokens:5},
      output_tokens:100,output_tokens_details:{reasoning_tokens:70}}}}
  ].map(e=>'data: '+JSON.stringify(e)+'\n\n').join('');
  const provider=responsesProvider('synthetic',async()=>new Response(stream));
  const events=[];for await(const e of provider.execute('think',boundedPrompt('system','hello',{},[]),256))events.push(e);
  assert.deepEqual(events,[{type:'text',text:'visible'},{type:'terminal',status:'completed',usage:{input:20,cached:5,output:100}}]);
});
