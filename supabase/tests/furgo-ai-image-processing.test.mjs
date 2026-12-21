import {test} from 'node:test';
import assert from 'node:assert/strict';
import {inspectImage,processImage,validateAttachmentCount,MAX_ORIGINAL_BYTES} from '../functions/_shared/furgo-ai-image-processing.ts';
function png(w=16,h=8) { const b=new Uint8Array(57); b.set([137,80,78,71,13,10,26,10]); const v=new DataView(b.buffer); v.setUint32(8,13); b.set(Buffer.from('IHDR'),12); v.setUint32(16,w);v.setUint32(20,h); v.setUint32(33,0); b.set(Buffer.from('IDAT'),37); v.setUint32(45,0); b.set(Buffer.from('IEND'),49); return b; }
test('validates size, type, dimensions and attachment count',()=>{assert.deepEqual(inspectImage(png()),{kind:'png',width:16,height:8}); assert.throws(()=>inspectImage(new Uint8Array(MAX_ORIGINAL_BYTES+1)),/image_too_large/);assert.throws(()=>inspectImage(png(8193,1)),/image_too_large/);assert.throws(()=>inspectImage(new Uint8Array([1,2,3])),/invalid_image/);assert.throws(()=>validateAttachmentCount(4),/invalid_image/);});
test('rejects truncated and animated PNG',()=>{assert.throws(()=>inspectImage(png().slice(0,40)),/invalid_image/);const b=png();b.set(Buffer.from('acTL'),37);assert.throws(()=>inspectImage(b),/invalid_image/);});
test('orients, strips and encodes under resource limits',()=>{const calls=[];const image={width:16,height:8,quality:0,autoOrient(){calls.push('orient')},strip(){calls.push('strip')},resize(){calls.push('resize')},write(f,fn){calls.push('write');return fn(new Uint8Array([255,216,255,217]))}};const api={ImageMagick:{read(b,f,fn){return fn(image)}},MagickFormat:{Png:'png',Jpeg:'jpeg'},ResourceLimits:{}};const result=processImage(png(),api);assert.equal(result.contentType,'image/jpeg');assert.deepEqual(calls,['orient','strip','write']);assert.equal(api.ResourceLimits.disk,0n);});
test('sanitizes decoder exceptions',()=>{const api={ImageMagick:{read(){throw Error('private decoder details')}},MagickFormat:{Png:1,Jpeg:2},ResourceLimits:{}};assert.throws(()=>processImage(png(),api),e=>e.message==='processing_failed');});

test('transparent pixels are composited onto white before resize and JPEG encode',()=>{
 const calls=[];const white={color:'white'},remove='remove';const image={width:1600,height:800,quality:0,hasAlpha:true,backgroundColor:null,autoOrient(){calls.push('orient')},alpha(action){assert.equal(action,remove);assert.equal(this.backgroundColor,white);calls.push('alpha')},strip(){calls.push('strip')},resize(w,h){this.width=w;this.height=h;calls.push('resize')},write(f,fn){calls.push('write');return fn(new Uint8Array([255,216,255,217]))}};
 const api={ImageMagick:{read(b,f,fn){return fn(image)}},MagickFormat:{Png:'png',Jpeg:'jpeg'},MagickColors:{White:white},AlphaAction:{Remove:remove},ResourceLimits:{}};
 const result=processImage(png(1600,800),api);assert.deepEqual(calls,['orient','alpha','resize','strip','write']);assert.equal(result.width,1280);assert.equal(result.height,640);
});

test('first JPEG EOI ends the complete upload; stuffing and restart markers remain valid',()=>{
 const jpeg=new Uint8Array([255,216,255,192,0,8,8,0,8,0,16,1,255,218,0,2,255,217]);
 assert.deepEqual(inspectImage(jpeg),{kind:'jpeg',width:16,height:8});
 assert.throws(()=>inspectImage(new Uint8Array([...jpeg,...jpeg])),/invalid_image/);
 assert.throws(()=>inspectImage(new Uint8Array([...jpeg,80,75,3,4,255,217])),/invalid_image/);
 const stuffed=new Uint8Array([...jpeg.slice(0,-2),5,255,0,6,255,208,7,255,217]);assert.deepEqual(inspectImage(stuffed),{kind:'jpeg',width:16,height:8});
});
