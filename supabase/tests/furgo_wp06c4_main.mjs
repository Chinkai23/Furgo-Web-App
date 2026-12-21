// Local acceptance supervisor; production image handler is unmodified.
Deno.serve(async req=>{
 try{return await(await EdgeRuntime.userWorkers.create({servicePath:'/repo/furgo-ai-image',maybeEntrypoint:'file:///repo/furgo-ai-image/index.ts',staticPatterns:['/repo/furgo-ai-image/magick.wasm'],forceCreate:true,memoryLimitMb:256,cpuTimeSoftLimitMs:2000,cpuTimeHardLimitMs:2000,workerTimeoutMs:150000,noModuleCache:true,envVars:Object.entries(Deno.env.toObject()),context:{useReadSyncFileAPI:true}})).fetch(req)}
 catch{return Response.json({error:'image_unavailable'},{status:503});}
});
