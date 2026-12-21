import test from 'node:test';
import assert from 'node:assert/strict';
import { imageCapability, validateProcessedMetadata, combinedInputBound, estimateImageTokens, prepareAccountedInput, aggregateUsage } from '../functions/_shared/furgo-ai-image-tokens.ts';
import { MODELS, boundedPrompt, inputBound } from '../functions/_shared/furgo-ai-provider.ts';
import { energyUnits, affordable } from '../functions/_shared/furgo-ai-engine.ts';
for (const m of Object.values(MODELS)) test(`${m.model}: verified image support, unverified accounting denied`, async()=>{
  assert.equal(imageCapability(m.model).imageInput,'verified');
  assert.equal(imageCapability(m.model).eligible,false);
  for (const [width,height] of [[720,1280],[1280,720],[1280,1280]])
    for (let count=1;count<=3;count++) await assert.rejects(estimateImageTokens(m.model,Array.from({length:count},(_,i)=>String(i)),async()=>({width,height,contentType:'image/jpeg'})),/exact_model_token_rules_unverified/);
});
test('unknown and unsupported configurations never inherit a family rule',async()=>{
  for (const m of ['gpt-6-luna-new','text-only','', 'gpt-5.6-luna']) {
    assert.equal(imageCapability(m).eligible,false);
    await assert.rejects(estimateImageTokens(m,['id'],async()=>({width:1,height:1,contentType:'image/jpeg'})),/model_unverified/);
  }
});
test('limits, IDs and trusted resolver failures',async()=>{
  const resolve=async()=>{throw Error('unauthorized_metadata');};
  await assert.rejects(estimateImageTokens('x',['1','2','3','4'],resolve),/too_many_images/);
  await assert.rejects(estimateImageTokens('x',['1','1'],resolve),/invalid_image_ids/);
  await assert.rejects(estimateImageTokens('x',['1'],resolve),/unauthorized_metadata/);
});
test('metadata rejects original, malformed and oversize dimensions',()=>{
  for (const width of [0,-1,1281,NaN,Infinity,1.1,Number.MAX_SAFE_INTEGER])
    assert.throws(()=>validateProcessedMetadata({width,height:1,contentType:'image/jpeg'}));
  assert.throws(()=>validateProcessedMetadata({width:1,height:1,contentType:'image/png'}));
  assert.throws(()=>validateProcessedMetadata(null));
});
test('combined boundaries count each image once, reject overflow and never drop images',()=>{
  for (const images of [[100],[100,100],[100,100,100]]) {
    const sum=images.reduce((a,b)=>a+b,0);
    assert.equal(combinedInputBound(4000-sum,images),4000);
    assert.throws(()=>combinedInputBound(4001-sum,images),/input_budget/);
  }
  assert.throws(()=>combinedInputBound(Number.MAX_SAFE_INTEGER,[1]),/overflow/);
  for (const n of [-1,NaN,Infinity,0.1]) assert.throws(()=>combinedInputBound(n,[]));
});
test('text-only preparation preserves context, history and byte bound',async()=>{
  const args=['system','hello',{pet:'selected'},['previous']];
  const result=await prepareAccountedInput('instant',...args,[],async()=>{throw Error('unexpected');});
  assert.equal(result.prompt,boundedPrompt(...args));
  assert.equal(result.input,inputBound(result.prompt));
  await assert.rejects(prepareAccountedInput('instant','x'.repeat(4000),'hello',{},[],[],async()=>null),/input_budget/);
});
test('aggregate usage does not add image estimates or subtract cached twice',()=>{
  const u={input:1000,cached:200,output:50};
  assert.deepEqual(aggregateUsage(u),u);
  assert.throws(()=>aggregateUsage({...u,cached:1001}));
  for (const multiplier of ['1.25','1.50']) {
    const p={input:'0.10',cached:'0.01',output:'0.50',fx:'4.5',multiplier,energyPerMyr:'10000',buffer:'1.05'};
    assert.equal(energyUnits(p,aggregateUsage(u)),energyUnits(p,u));
    assert.equal(affordable(p,'instant',4000,10n**15n),400);
    assert.equal(affordable(p,'think',4000,10n**15n),800);
    assert.equal(affordable(p,'think',4000,0n),null);
  }
});
