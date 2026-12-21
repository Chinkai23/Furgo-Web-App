import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const asset = new URL('../functions/furgo-ai-image/magick.wasm',import.meta.url);
for (const scenario of ['missing','invalid','valid']) test(`production WASM loader: ${scenario}, immutable worker initialization`, async()=>{
  const previous=globalThis.Deno;let reads=0;
  globalThis.Deno={readFile:async url=>{
    reads++;assert.equal(url.pathname,asset.pathname);
    if(scenario==='missing')throw new Error('PRIVATE_PATH_MUST_NOT_LEAK');
    return scenario==='invalid'?new Uint8Array([0,97,115,109]):new Uint8Array(readFileSync(asset));
  }};
  try {
    const {loadImageProcessor}=await import(`../functions/furgo-ai-image/wasm.ts?case=${scenario}`);
    const first=loadImageProcessor();assert.equal(first,loadImageProcessor());
    if(scenario==='valid') {const api=await first;assert.ok(api.ImageMagick);assert.equal(await loadImageProcessor(),api);}
    else {await assert.rejects(first,e=>e.code==='processing_failed'&&e.message==='processing_failed');assert.equal(loadImageProcessor(),first);await assert.rejects(loadImageProcessor(),{message:'processing_failed'});}
    assert.equal(reads,1);
  } finally {if(previous===undefined)delete globalThis.Deno;else globalThis.Deno=previous;}
});
