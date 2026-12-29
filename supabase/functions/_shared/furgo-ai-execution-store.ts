import type { PreparedText, Provider } from "./furgo-ai-provider.ts";
import type { ExecutionStore, Captured } from "./furgo-ai-engine.ts";
type Rpc = { rpc(name: string, args: Record<string, unknown>): PromiseLike<{data: unknown; error: unknown}> };
// Instantiate only with a server-only service-role client after verifying the user.
export function executionStore(client: Rpc, user: string, acceptance?: "real"|"mock"): ExecutionStore {
  async function call(name: string, args: Record<string, unknown>) {
    const {data,error}=await client.rpc(name,args);
    if (error) throw new Error("execution_unavailable");
    return data;
  }
  return {
    async reserveCountedText(id: string, input: PreparedText, provider: Provider) {
      if (!acceptance || !provider.countText) throw new Error("count_admission_unavailable");
      const claim = await call("furgo_ai_text_count_claim",{p_user:user,p_request:id,p_mode:input.mode,p_identity:input.identity,p_provenance:acceptance}) as {dispatch:boolean;state:string};
      if (!claim?.dispatch) return {dispatch:false as const,state:claim?.state ?? "count_unavailable"};
      let recorded = false;
      try {
        const count = await provider.countText(input);
        if (!Number.isSafeInteger(count) || count < 1 || count > 4000) throw new Error("invalid_count");
        await call("furgo_ai_text_count_record",{p_user:user,p_request:id,p_identity:input.identity,p_input:count,p_state:"counted"});
        recorded = true;
        return await call("furgo_ai_acceptance_reserve_counted",{p_user:user,p_request:id,p_identity:input.identity}) as
          {dispatch:false;state:string}|{dispatch:true;mode:"instant"|"think";maxOutput:number};
      } catch (error) {
        if (!recorded) {
          try { await call("furgo_ai_text_count_record",{p_user:user,p_request:id,p_identity:input.identity,p_input:null,p_state:"unknown"}); }
          catch { /* A lost response may already have committed the count. Never retry. */ }
        }
        throw error;
      }
    },
    async reserveAndAuthorize(id,input) {
      const result=await call(acceptance?"furgo_ai_acceptance_reserve":"furgo_ai_reserve_execution",{p_user:user,p_request:id,p_input:input,...(acceptance?{p_provenance:acceptance}:{})}) as
        {dispatch:boolean;state:string;mode:"instant"|"think";maxOutput:number};
      return result.dispatch ? {dispatch:true,mode:result.mode,maxOutput:result.maxOutput} :
        {dispatch:false,state:result.state};
    },
    async claimTextDispatch(id,identity) {
      if (identity) return await call("furgo_ai_acceptance_claim_counted",{p_user:user,p_request:id,p_identity:identity})===true;
      return !acceptance || await call("furgo_ai_acceptance_claim",{p_request:id})===true;
    },
    async reauthorizeDisclosure(id) {
      return await call("furgo_ai_worker_active",{p_request:id}) === true;
    },
    async checkpoint(id,sequence,text) {
      return await call("furgo_ai_checkpoint",{p_request:id,p_sequence:sequence,p_text:text})===true;
    },
    async capture(id,result: Captured) {
      await call("furgo_ai_capture_response",{p_request:id,p_text:result.text,p_usage:result.usage,p_outcome:result.status});
    },
    async settle(id) { await call("furgo_ai_settle_execution",{p_request:id}); },
    async markUnknown(id) { await call("furgo_ai_mark_unknown",{p_request:id}); },
  };
}

// Server-only image extension. Public RPCs are production-gated in SQL; there is no
// customer/env capability override and no real counting/generation transport here.
export function imageExecutionStore(client:Rpc,user:string,
  authority:import("./furgo-ai-image-input.ts").InputAuthority,
  counter:import("./furgo-ai-image-input.ts").InputCounter):ExecutionStore {
  const base=executionStore(client,user);
  const counts=new WeakMap<object,{id:string;identity:string}>();
  async function call(name:string,args:Record<string,unknown>):Promise<any>{
    const r=await client.rpc(name,args);if(r.error||r.data===null)throw Error("image_execution_unavailable");return r.data;
  }
  return {...base,
    async reservePrepared(input){
      if(input.request.user!==user)throw Error("image_execution_unavailable");
      const previous=counts.get(input);
      if(previous)return await call("furgo_ai_reserve_image_execution",{p_user:user,p_request:input.request.request,p_count:previous.id,p_identity:previous.identity});
      const mod=await import("./furgo-ai-image-input.ts");
      await mod.reauthorizeImageInput(input,authority);
      const args={p_user:user,p_request:input.request.request,p_images:[...input.images]};
      const context=await call("furgo_ai_image_count_context",args);
      if(context.user!==user||context.request!==input.request.request||context.service!==input.request.service
        ||context.pet!==input.request.pet||context.mode!==input.request.mode||context.model!==input.counting.model
        ||context.effort!==input.counting.reasoning.effort||JSON.stringify(context.images)!==JSON.stringify(input.images))throw Error("count_context_mismatch");
      const counted=await mod.countPreparedInput(input,authority,counter);
      if(counted.inputTokens<1)throw Error("invalid_input_count");
      const id=await call("furgo_ai_record_image_count",{...args,p_identity:counted.identity,p_context:context,p_input:counted.inputTokens});
      counts.set(input,{id,identity:counted.identity});
      return await call("furgo_ai_reserve_image_execution",{p_user:user,p_request:input.request.request,p_count:id,p_identity:counted.identity});
    },
    async claimPrepared(input){
      const k=counts.get(input);if(!k||k.identity!==input.identity)return false;
      return await call("furgo_ai_claim_image_dispatch",{p_user:user,p_request:input.request.request,p_count:k.id,p_identity:k.identity})===true;
    }
  };
}
