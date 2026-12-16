type Rpc = { rpc(name: string, args: Record<string, unknown>): PromiseLike<{data: unknown; error: unknown}> };
// No scheduler is installed. Run only from an authorized server worker.
// Settlement and release each lock the same execution row. No provider is invoked.
export async function recoverExecutions(client: Rpc): Promise<void> {
  const list=await client.rpc("furgo_ai_recovery_candidates",{});
  if (list.error || !Array.isArray(list.data)) throw new Error("recovery_unavailable");
  for (const id of list.data) {
    if (typeof id!=="string") continue;
    const settled=await client.rpc("furgo_ai_settle_execution",{p_request:id});
    if (settled.error) {
      const released=await client.rpc("furgo_ai_release_stale",{p_request:id});
      if (released.error) throw new Error("recovery_unavailable");
    }
  }
}
