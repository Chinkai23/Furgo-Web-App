// Main service supervises workers; execution remains in actual user workers.
Deno.serve(async req=>{
 const path=new URL(req.url).pathname;
 const image=path==='/furgo-ai-image';
 if(!image&&!['/pet-assistant-chat','/ai-nutritionist-chat'].includes(path))return new Response(null,{status:404});
 const service=image?'/repo/furgo-ai-image':'/qa/chat-worker';
 try{return await(await EdgeRuntime.userWorkers.create({servicePath:service,maybeEntrypoint:'file://'+service+'/index.ts',...(image?{staticPatterns:['/repo/furgo-ai-image/magick.wasm']}:{}),memoryLimitMb:256,cpuTimeSoftLimitMs:2000,cpuTimeHardLimitMs:2000,workerTimeoutMs:150000,noModuleCache:true,envVars:Object.entries(Deno.env.toObject()),context:{useReadSyncFileAPI:true}})).fetch(req)}catch{return Response.json({error:'local_worker_unavailable'},{status:503})}
});
