// QA entrypoint only; copied into disposable CLI projects, never production config.
import { loadImageProcessor } from '../functions/furgo-ai-image/wasm.ts';
import { processImage, inspectImage, type MagickApi } from '../functions/_shared/furgo-ai-image-processing.ts';
import { readImageBody, withImageUploadSlot } from '../functions/_shared/furgo-ai-image-body.ts';
let calls=0;
Deno.serve(async req => {
  const start=performance.now();
  try {
    return await withImageUploadSlot(async()=>{
      const bytes=await readImageBody(req); inspectImage(bytes);
      const t=performance.now(),promise=loadImageProcessor(),samePromise=promise===loadImageProcessor();
      const api=await promise,initMs=performance.now()-t;
      const result=processImage(bytes,api as unknown as MagickApi);
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new Uint8Array(result.bytes.buffer as ArrayBuffer,result.bytes.byteOffset,result.bytes.byteLength))),n=>n.toString(16).padStart(2,'0')).join('');
      return new Response(new Uint8Array(result.bytes.buffer as ArrayBuffer,result.bytes.byteOffset,result.bytes.byteLength),{headers:{'content-type':result.contentType,'x-width':String(result.width),'x-height':String(result.height),'x-sha256':hash,'x-initialization-ms':String(initMs),'x-duration-ms':String(performance.now()-start),'x-same-promise':String(samePromise),'x-call':String(++calls)}});
    });
  } catch { return Response.json({error:'image_unavailable'},{status:400}); }
});
