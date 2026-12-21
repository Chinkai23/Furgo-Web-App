// Offline QA supervisor only; no production capability or routing override.
const workers=new Map();
async function resources(){const s=new TextDecoder().decode(await Deno.readFile('/proc/self/status')),v=new TextDecoder().decode(await Deno.readFile('/proc/self/stat')).split(') ')[1].split(' ');return{rssKiB:Number(/VmRSS:\s+(\d+)/.exec(s)?.[1]),peakRssKiB:Number(/VmHWM:\s+(\d+)/.exec(s)?.[1]),cpuTicks:Number(v[11])+Number(v[12])};}
Deno.serve({hostname:'0.0.0.0',port:9100},async req=>{
 const u=new URL(req.url);
 if(u.pathname==='/wasm')return new Response(await Deno.readFile('/main/magick.wasm'));
 if(u.pathname==='/metrics')return Response.json({process:await resources(),workers:await EdgeRuntime.userWorkers.memStats()});
 if(u.pathname==='/cleanup'){const count=await EdgeRuntime.userWorkers.tryCleanupIdleWorkers(0);workers.clear();return Response.json({count});}
 if(u.pathname==='/processed/entropy_png.jpg')return new Response(await Deno.readFile('/qa/node/entropy_png.jpg'));
 if(u.pathname==='/sink'){const b=new Uint8Array(await req.arrayBuffer());if(b.length>10485760||b[0]!==255||b[1]!==216)return new Response(null,{status:400});if(u.searchParams.has('hold'))await new Promise(r=>setTimeout(r,150));return Response.json({bytes:b.length});}
 if(u.pathname==='/health')return Response.json({ok:true});
 const tag=req.headers.get('x-c2-worker')||'warm';if(!/^(warm|cold[0-9]|pair[12]|diagnostic|fence|wall|plain)$/.test(tag))return new Response(null,{status:400});
 try{if(!workers.has(tag)){if(workers.size>=8)return new Response(null,{status:429});workers.set(tag,EdgeRuntime.userWorkers.create({servicePath:tag==='plain'?'/main/plain':'/main/worker',memoryLimitMb:tag==='fence'?64:256,workerTimeoutMs:tag==='wall'?1500:150000,cpuTimeSoftLimitMs:tag==='diagnostic'?10000:2000,cpuTimeHardLimitMs:tag==='diagnostic'?10000:2000,forceCreate:true,noModuleCache:false,allowRemoteModules:false,envVars:[]}));}return await(await workers.get(tag)).fetch(req);}catch(e){return Response.json({error:'qa_worker_unavailable',resourceName:e instanceof Error?e.name:'unknown'},{status:546});}
});
