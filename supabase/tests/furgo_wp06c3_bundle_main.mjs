// QA supervisor: no processing code, dependencies or source-tree mounts.
const workers=new Map();
Deno.serve(async req=>{
 const kind=new URL(req.url).pathname.slice(1);
 if(!['clean-a','missing','invalid','production'].includes(kind))return new Response(null,{status:404});
 try{
  if(!workers.has(kind))workers.set(kind,EdgeRuntime.userWorkers.create({
   servicePath:'/unmounted/'+kind,
   maybeEszip:await Deno.readFile('/artifacts/'+kind+'.eszip'),
   maybeEntrypoint:'file:///home/deno/functions/'+(kind==='production'?'furgo-ai-image':'packaging-acceptance')+'/index.ts',
   memoryLimitMb:256,cpuTimeSoftLimitMs:2000,cpuTimeHardLimitMs:2000,workerTimeoutMs:150000,
   noModuleCache:true,allowRemoteModules:false,envVars:[],context:{useReadSyncFileAPI:true},
  }));
  return await(await workers.get(kind)).fetch(req);
 }catch{return Response.json({error:'qa_worker_unavailable'},{status:546});}
});
