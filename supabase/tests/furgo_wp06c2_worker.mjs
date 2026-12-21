// Actual processor in an isolated user worker; assets are diagnostic mounts, not C3 packaging.
import{observeWasm,measuredMagick}from'../furgo_wp06c2_observe.mjs';
import{inspectImage,processImage}from'../furgo-ai-image-processing.ts';import{readImageBody,withImageUploadSlot}from'../furgo-ai-image-body.ts';import{prepareImageInput,sha256}from'../furgo-ai-image-input.ts';
const wasm=observeWasm();const api=await import('../magick.js');let initialization,initMs=0,sequence=0;
async function init(){if(!initialization){const t=performance.now();initialization=fetch('http://127.0.0.1:9100/wasm').then(r=>r.arrayBuffer()).then(b=>api.initializeImageMagick(new Uint8Array(b))).then(()=>{initMs=performance.now()-t});}await initialization;}
Deno.serve(async req=>{
 const u=new URL(req.url),stages={};let decoderCalls=0;
 try{return await withImageUploadSlot(async()=>{
  const before=wasm(),start=performance.now();
  if(u.searchParams.get('kind')==='delay'){await new Promise(r=>setTimeout(r,2500));return Response.json({unexpected:true});}
  if(u.searchParams.get('kind')==='triple'){
   const ids=[1,2,3].map(i=>'a1000000-0000-4000-8000-00000000000'+i),user='a2000000-0000-4000-8000-000000000001',request='a3000000-0000-4000-8000-000000000001',pet='a4000000-0000-4000-8000-000000000001';
   const b=new Uint8Array(await(await fetch('http://127.0.0.1:9100/processed/entropy_png.jpg')).arrayBuffer()),digest=await sha256(b);let auth=0;
   const p=await prepareImageInput({user,request,pet,service:'pet_assistant',mode:'instant'},ids,'General care','Inspect every selected image',{},[],{async bind(){},async providerAuthorize(){auth++;}},async(_,id)=>({id,path:'synthetic/'+id,bytes:b.length,sha256:digest}),async()=>b);
   return Response.json({ok:true,kind:'triple',selected:p.images.length,authorizations:auth,bytesEach:b.length,encodedChars:p.counting.input[0].content.reduce((n,c)=>n+(c.image_url?.length||0),0),durationMs:performance.now()-start,wasmBefore:before,wasmAfter:wasm()});
  }
  stages.declaredLength=req.headers.get('content-length');const bytes=await readImageBody(req);stages.bodyMs=performance.now()-start;const v=performance.now(),info=inspectImage(bytes);stages.validationMs=performance.now()-v;const wasCold=!initialization;await init();let image;
  const base=measuredMagick(api,stages,i=>{image=i});const measured={...base,ImageMagick:{read(...a){decoderCalls++;return base.ImageMagick.read(...a)}}};const pt=performance.now(),result=processImage(bytes,measured);stages.processingMs=performance.now()-pt;
  let disposed=false;try{void image.width}catch{disposed=true}if(!disposed)throw Error('native_not_disposed');
  const ht=performance.now(),hash=await sha256(result.bytes);stages.hashMs=performance.now()-ht;const nt=performance.now();const transfer=await fetch('http://127.0.0.1:9100/sink'+(u.searchParams.has('hold')?'?hold=1':''),{method:'POST',body:result.bytes});if(!transfer.ok)throw Error('transfer');await transfer.arrayBuffer();stages.transferMs=performance.now()-nt;
  return Response.json({ok:true,sequence:++sequence,wasCold,initMs,inputBytes:bytes.length,inputWidth:info.width,inputHeight:info.height,outputBytes:result.bytes.length,width:result.width,height:result.height,sha256:hash,disposed,decoderCalls,stages,totalMs:performance.now()-start,wasmBefore:before,wasmAfter:wasm()});
 });}catch(e){return Response.json({ok:false,error:['invalid_image','image_too_large','processing_failed'].includes(e?.message)?e.message:'image_unavailable',decoderCalls,initialized:!!initialization,stages,wasm:wasm()},{status:400});}
});
