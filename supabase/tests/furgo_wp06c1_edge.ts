// Local main-service WASM diagnostic. Not production static asset packaging.
import * as api from 'npm:@imagemagick/magick-wasm@0.0.47';
import {processImage,type MagickApi} from '../functions/_shared/furgo-ai-image-processing.ts';
let initialization:Promise<void>|undefined;let initMs=0;
async function resources(){const status=new TextDecoder().decode(await Deno.readFile('/proc/self/status'));const stat=new TextDecoder().decode(await Deno.readFile('/proc/self/stat')).split(') ')[1].split(' ');return {rssKiB:Number(/VmRSS:\s+(\d+)/.exec(status)?.[1]),peakRssKiB:Number(/VmHWM:\s+(\d+)/.exec(status)?.[1]),cpuTicks:Number(stat[11])+Number(stat[12])};}
Deno.serve({hostname:'0.0.0.0',port:9100},async(req:Request)=>{
 try{
 if(!initialization){const start=performance.now();initialization=Deno.readFile('/main/magick.wasm').then(api.initializeImageMagick).then(()=>{initMs=performance.now()-start});}
 await initialization;
 const bytes=new Uint8Array(await req.arrayBuffer());const start=performance.now(),before=await resources();const result=processImage(bytes,api as unknown as MagickApi);const durationMs=performance.now()-start;
 return new Response(new Uint8Array(result.bytes).buffer,{headers:{'content-type':result.contentType,'x-measurement':JSON.stringify({width:result.width,height:result.height,bytes:result.bytes.length,durationMs,initMs,memoryBefore:before,memoryAfter:await resources()})}});
 }catch(e){return Response.json({error:e instanceof Error?e.message:'failure'},{status:500})}
});
