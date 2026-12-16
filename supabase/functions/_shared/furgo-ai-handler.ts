import { beginAiRequest, validateEnvelope, requestFingerprint, type AiService, type UserClient } from "./furgo-ai-foundation.ts";
import { boundedPrompt, responsesProvider } from "./furgo-ai-provider.ts";
import { executeRequest, quickReply } from "./furgo-ai-engine.ts";
import { executionStore } from "./furgo-ai-execution-store.ts";

type Env = (name: string) => string | undefined;
const headers = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization,apikey,content-type,x-client-info",
  "Access-Control-Allow-Methods": "POST,OPTIONS" };
function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {status,headers:{...headers,"Content-Type":"application/json"}});
}
export async function handleAi(req: Request, service: AiService, env: Env, providerFactory: typeof responsesProvider = responsesProvider): Promise<Response> {
  if (req.method==="OPTIONS") return new Response(null,{headers});
  if (req.method!=="POST") return json(405,{error:"method_not_allowed"});
  // Explicit server deployment gate in addition to database rollout and consent.
  if (env("FURGO_AI_EXECUTION_ENABLED")!=="true") return json(503,{error:"service_unavailable"});
  const url=env("SUPABASE_URL"), anon=env("SUPABASE_ANON_KEY"), secret=env("SUPABASE_SERVICE_ROLE_KEY");
  const auth=req.headers.get("authorization") ?? "";
  if (!url || !anon || !secret || !/^Bearer [^\s]+$/i.test(auth)) return json(401,{error:"unauthorized"});
  const rpcClient=(key: string, bearer: string) => ({
    async rpc(name: string,args: Record<string,unknown>) {
      try {
        const res=await fetch(url+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:key,Authorization:bearer,
          "Content-Type":"application/json"},body:JSON.stringify(args)});
        return res.ok ? {data:await res.json().catch(()=>null),error:null} : {data:null,error:true};
      } catch { return {data:null,error:true}; }
    }
  });
  const userClient: UserClient = {...rpcClient(anon,auth),auth:{async getUser() {
    try {
      const r=await fetch(url+"/auth/v1/user",{headers:{apikey:anon,Authorization:auth}});
      const data= r.ok ? await r.json() : null;
      return {data:{user:data?.id ? {id:data.id} : null},error:!r.ok};
    } catch { return {data:{user:null},error:true}; }
  }}};
  const server=rpcClient(secret,"Bearer "+secret);
  try {
    const raw=await req.text();
    if (raw.length>10000) return json(400,{error:"invalid_request"});
    const body=JSON.parse(raw);
    const identity=await userClient.auth.getUser();
    if (identity.error || !identity.data.user) return json(401,{error:"unauthorized"});
    const user=identity.data.user.id;
    if (body?.action==="pending") {
      const result=await userClient.rpc("furgo_ai_pending_requests",{p_service:service,
        p_conversation:body.conversationId,p_pet:body.petId ?? null});
      return result.error ? json(403,{error:"request_unavailable"}) : json(200,result.data);
    }
    if (body && (body.action==="status" || body.action==="stop")) {
      const result=await userClient.rpc(body.action==="status" ? "furgo_ai_request_status" : "furgo_ai_stop_request",{
        p_request:body.requestId,p_service:service,p_conversation:body.conversationId,p_pet:body.petId ?? null
      });
      return result.error ? json(403,{error:"request_unavailable"}) : json(200,result.data);
    }
    const input=validateEnvelope(body);
    if (input.service!==service) return json(400,{error:"invalid_request"});
    const pausedParent=body.action==="continue_paused" ? body.parentId as string : undefined;
    let receipt;
    if (pausedParent) {
      // The privileged RPC revalidates consent, rollout, ownership and parent identity.
      const result=await server.rpc("furgo_ai_begin_paused",{p_user:user,p_service:service,p_pet:input.petId ?? null,
        p_client_request_id:input.clientRequestId,p_mode:input.mode,
        p_fingerprint:await requestFingerprint({...input,parentId:undefined}),p_parent:pausedParent});
      if (result.error || !result.data) return json(403,{error:"continuation_unavailable"});
      receipt=result.data as Awaited<ReturnType<typeof beginAiRequest>>;
    } else receipt=await beginAiRequest(input,userClient,server);
    if (!input.petId) return json(200,{request_id:receipt.id,clarification_required:true});
    const topics: string[]=["profile"];
    if (/\b(medicine|medication|dose|dosage)\b/i.test(input.message)) topics.push("medicine");
    if (/\b(grooming|groom|booking|appointment)\b/i.test(input.message)) topics.push("bookings");
    if (/\b(health|vaccination|checkup|vet)\b/i.test(input.message)) topics.push("health");
    if (/\b(food|water|diet|nutrition|weight)\b/i.test(input.message)) topics.push("daily");
    if (/\b(reminder|due)\b/i.test(input.message)) topics.push("reminders");
    const ctx=await server.rpc("furgo_ai_pet_context",{p_user:user,p_service:service,p_pet:input.petId,
      p_topics:topics,p_request:receipt.id});
    if (ctx.error) return json(403,{error:"context_unavailable"});
    const instruction=service==="pet_assistant"
      ? "Speak in the selected pet's voice. Offer general pet care information. Avoid diagnosis and treatment instructions. Recommend a veterinarian for medical concerns."
      : "Use a professional nutritionist tone. Provide general pet nutrition information. Avoid diagnosis and prescribed diets. Refer medical concerns to a veterinarian.";
    const history=await server.rpc("furgo_ai_select_history",{p_user:user,p_request:receipt.id,p_terms:null});
    if (history.error) return json(403,{error:"history_unavailable"});
    const items=Array.isArray(history.data) ? history.data.filter(x=>x && (x.role==="user" || x.role==="assistant")
      && typeof x.content==="string").map(x=>JSON.stringify({role:x.role,content:x.content})) : [];
    const prompt=boundedPrompt(instruction,input.message,ctx.data,items);
    const saved=pausedParent || input.parentId ? {error:null} : await server.rpc("furgo_ai_write_message",{p_user:user,p_request:receipt.id,p_role:"user",
      p_content:input.message,p_pet:input.petId});
    if (saved.error) return json(403,{error:"request_unavailable"});
    const local=pausedParent || input.parentId ? null : quickReply(input.message);
    if (local) {
      const reply=await server.rpc("furgo_ai_quick_reply",{p_user:user,p_request:receipt.id,p_reply:local});
      if (reply.error) return json(429,{error:"request_unavailable"});
      return json(200,{request_id:receipt.id,reply:local,local:true});
    }
    const key=env(service==="pet_assistant" ? "FURGO_PET_ASSISTANT_OPENAI_KEY" : "FURGO_NUTRITIONIST_OPENAI_KEY");
    if (!key) return json(503,{error:"service_unavailable"});
    const provider=providerFactory(key);
    const store=executionStore(server,user);
    const encoder=new TextEncoder();
    let connected=true;
    const stream=new ReadableStream<Uint8Array>({
      start(controller) {
        const send=(event: unknown) => { if (connected) { try { controller.enqueue(encoder.encode("data: "+JSON.stringify(event)+"\n\n")); } catch { connected=false; } } };
        // Continue accounting after a client disconnect. Runtime termination is handled by recovery.
        const task=(async()=>{
          try {
            send({type:"request",id:receipt.id,conversationId:receipt.conversation_id});
            const state=await executeRequest(receipt.id,prompt,store,provider,text=>send({type:"text",text}));
            send({type:"state",state});
          } catch { send({type:"error",error:"request_unavailable"}); }
          finally { if (connected) { try { controller.close(); } catch { /* disconnected */ } } }
        })();
        const runtime=(globalThis as unknown as {EdgeRuntime?:{waitUntil(p: Promise<unknown>):void}}).EdgeRuntime;
        runtime?.waitUntil(task);
      },
      cancel() { connected=false; }
    });
    return new Response(stream,{headers:{...headers,"Content-Type":"text/event-stream","Cache-Control":"no-store"}});
  } catch { return json(400,{error:"request_unavailable"}); }
}
