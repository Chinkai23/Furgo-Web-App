import {test} from 'node:test';
import assert from 'node:assert/strict';
import {uploadPrivateImage} from '../functions/_shared/furgo-ai-image-storage.ts';
function fixture(){const p=new Uint8Array(57);p.set([137,80,78,71,13,10,26,10]);const v=new DataView(p.buffer);v.setUint32(8,13);p.set(Buffer.from('IHDR'),12);v.setUint32(16,16);v.setUint32(20,8);p.set(Buffer.from('IDAT'),37);p.set(Buffer.from('IEND'),49);const image={width:16,height:8,quality:0,autoOrient(){},strip(){},resize(){},write(f,fn){return fn(new Uint8Array([255,216,255,217]))}};return {p,magick:{ImageMagick:{read(b,f,fn){return fn(image)}},MagickFormat:{Png:'png',Jpeg:'jpeg'},ResourceLimits:{}}}}
for(const lostOutcome of [false,true])test(`lost response remains uncertain without finalize or retry; outcome persistence failure=${lostOutcome}`,async()=>{
 const {p,magick}=fixture(),calls=[];
 const authority={preflight:async()=>{calls.push('preflight')},register:async()=>{calls.push('register');return {id:'i',path:'private/p'}},outcome:async(i,path,state)=>{calls.push(state);if(lostOutcome)throw Error('outcome response lost')},authorize:async()=>{calls.push('finalize')}};
 const writer={write:async()=>{calls.push('one writer invocation');throw Error('Storage response lost')}};
 await assert.rejects(uploadPrivateImage('u','r','i',p,magick,authority,writer),/upload_outcome_uncertain/);
 assert.deepEqual(calls,['preflight','register','one writer invocation','uncertain']);
});
