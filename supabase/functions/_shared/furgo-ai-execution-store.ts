import type { ExecutionStore, Captured } from "./furgo-ai-engine.ts";
type Rpc = { rpc(name: string, args: Record<string, unknown>): PromiseLike<{data: unknown; error: unknown}> };
// Instantiate only with a server-only service-role client after verifying the user.
export function executionStore(client: Rpc, user: string): ExecutionStore {
  async function call(name: string, args: Record<string, unknown>) {
    const {data,error}=await client.rpc(name,args);
    if (error) throw new Error("execution_unavailable");
    return data;
  }
  return {
    async reserveAndAuthorize(id,input) {
      const result=await call("furgo_ai_reserve_execution",{p_user:user,p_request:id,p_input:input}) as
        {dispatch:boolean;state:string;mode:"instant"|"think";maxOutput:number};
      return result.dispatch ? {dispatch:true,mode:result.mode,maxOutput:result.maxOutput} :
        {dispatch:false,state:result.state};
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
