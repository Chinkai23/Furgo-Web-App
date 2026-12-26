import {runAutomation,fetchApprovedFx} from '../_shared/furgo-ai-automation.ts';
import {reconciliationTransport} from '../_shared/furgo-ai-image-reconciliation.ts';
import {supabaseImageStorage} from '../_shared/furgo-ai-supabase-storage.ts';
Deno.serve(async req=>{
 if(req.method!=='POST')return Response.json({error:'method_not_allowed'},{status:405});
 if(Deno.env.get('FURGO_AI_AUTOMATION_ENABLED')!=='true')return Response.json({error:'automation_disabled'},{status:503});
 const secret=Deno.env.get('FURGO_AI_AUTOMATION_SECRET');if(!secret||req.headers.get('x-furgo-automation-secret')!==secret)return Response.json({error:'unauthorized'},{status:401});
 const base=Deno.env.get('SUPABASE_URL'),key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');if(!base||!key)return Response.json({error:'maintenance_unavailable'},{status:503});
 const client={async rpc(name:string,args:Record<string,unknown>){try{const r=await fetch(base+'/rest/v1/rpc/'+name,{method:'POST',headers:{Authorization:'Bearer '+key,apikey:key,'Content-Type':'application/json'},body:JSON.stringify(args),signal:AbortSignal.timeout(12000)});const body=await r.text();return r.ok?{data:body?JSON.parse(body):null,error:null}:{data:null,error:{code:r.status===409?'40001':'maintenance_unavailable'}};}catch{return{data:null,error:{code:'maintenance_unavailable'}};}}};
 return Response.json({jobs:await runAutomation(client,{fx:Deno.env.get('FURGO_AI_AUTOMATION_ALLOW_LIVE_FX')==='true'?()=>fetchApprovedFx():undefined,storage:supabaseImageStorage(base,key),scan:reconciliationTransport(base,key),scannerSecret:Deno.env.get('FURGO_AI_SCANNER_SECRET')})});
});
