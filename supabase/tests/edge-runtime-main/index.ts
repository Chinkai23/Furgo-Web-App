// Disposable test gateway. The container has no network interface beyond loopback.
const secret=Deno.env.get("TEST_JWT_SECRET")!;
const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["verify"]);
let calls=0;
async function subject(auth:string) {
  try {
    const [h,p,s]=auth.replace(/^Bearer /,"").split(".");
    const bytes=(v:string)=>Uint8Array.from(atob(v.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
    if (!await crypto.subtle.verify("HMAC",key,bytes(s),new TextEncoder().encode(h+"."+p))) return null;
    const claims=JSON.parse(new TextDecoder().decode(bytes(p)));
    return claims.exp>Date.now()/1000 ? claims.sub : null;
  } catch { return null; }
}
Deno.serve({port:9000,hostname:"127.0.0.1"},async (req:Request)=>{
  const url=new URL(req.url), auth=req.headers.get("authorization") ?? "";
  if (url.pathname==="/mock/count") { if(req.method==="POST") calls++; return Response.json({calls}); }
  if (url.pathname==="/auth/v1/user") {
    const sub=await subject(auth);
    return sub ? Response.json({id:sub}) : new Response(null,{status:401});
  }
  if (url.pathname.startsWith("/rest/v1/")) {
    return await fetch("http://127.0.0.1:3000/"+url.pathname.slice(9)+url.search,{
      method:req.method,headers:req.headers,body:req.method==="GET"?undefined:await req.text()
    });
  }
  const service=url.pathname.split("/")[1];
  if (!["pet-assistant-chat","ai-nutritionist-chat"].includes(service)) return new Response(null,{status:404});
  try {
    const worker=await EdgeRuntime.userWorkers.create({servicePath:"/repo/"+service,memoryLimitMb:150,
      workerTimeoutMs:30000,noModuleCache:false,importMapPath:null,
      envVars:[["FURGO_AI_EXECUTION_ENABLED","true"],["SUPABASE_URL","http://127.0.0.1:9000"],
       ["SUPABASE_ANON_KEY","synthetic"],["SUPABASE_SERVICE_ROLE_KEY",Deno.env.get("TEST_SERVICE_JWT")!],
       ["FURGO_PET_ASSISTANT_OPENAI_KEY","synthetic"],["FURGO_NUTRITIONIST_OPENAI_KEY","synthetic"]]
    });
    const response=await worker.fetch(req);
    if (url.searchParams.get("drop")==="1") {
      await response.body?.cancel();
      return new Response(null,{status:204});
    }
    return response;
  } catch (e) { return Response.json({runtime_error:String(e).slice(0,500)},{status:500}); }
});
