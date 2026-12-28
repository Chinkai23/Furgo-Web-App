// Text-only Responses transport. Production callers must supply server-held credentials.
export type ModelMode = "instant" | "think";
export const MODELS = {
  instant: { model: "gpt-6-luna", effort: "none", max: 400, min: 128 },
  think: { model: "gpt-6.1-terra", effort: "low", max: 800, min: 256 },
} as const;
export type Usage = { input: number; cached: number; output: number };
export type ProviderEvent = { type: "text"; text: string } |
  { type: "terminal"; status: "completed" | "limit" | "failed" | "cancelled"; usage: Usage | null };
export interface Provider {
  executePrepared?(input: import("./furgo-ai-image-input.ts").PreparedImageInput, maxOutput:number, signal?:AbortSignal): AsyncIterable<ProviderEvent>;
  execute(mode: ModelMode, input: string, maxOutput: number, signal?: AbortSignal): AsyncIterable<ProviderEvent>;
}
// UTF-8 bytes conservatively bound ordinary text tokens; reserve framing overhead.
// No images, tools or provider-managed conversation state are accepted.
export function inputBound(text: string): number {
  return new TextEncoder().encode(text).length + 128;
}
export function boundedPrompt(system: string, message: string, context: unknown, history: string[]): string {
  if (!message.trim() || Array.from(message).length > 1200) throw new Error("invalid_message");
  const base = JSON.stringify({ system, message, context, history: [] as string[] });
  if (inputBound(base) > 4000) throw new Error("input_budget_exceeded");
  const selected: string[] = [];
  for (const item of [...history].reverse()) {
    const next = [item, ...selected];
    if (inputBound(JSON.stringify({ system, message, context, history: next })) > 4000) break;
    selected.unshift(item);
  }
  return JSON.stringify({ system, message, context, history: selected });
}
// Stage 1 only. Do not remove the shared cached-token contracts: Stage 2 will
// add versioned write pricing/settlement before permitting any cache usage.
export const STANDARD_TEXT_PROFILE = "furgo-text-standard-no-cache-v1";
// Conditional ceiling for the documented global Standard text-only profile.
// This arithmetic is NOT a provider/token-bound certificate. The existing SQL
// real-provenance certificate + atomic permit gate must authorize live dispatch.
export function standardTextCostBound(mode: ModelMode, input: number, output: number) {
  if (!Object.hasOwn(MODELS, mode)) throw new Error("cost_bound_unavailable");
  const m = MODELS[mode];
  if (!Number.isSafeInteger(input) || input < 1 || input > 4000 ||
      !Number.isSafeInteger(output) || output < m.min || output > m.max)
    throw new Error("cost_bound_unavailable");
  // USD/million rates in cents: Luna 0.10/0.50, Terra 1.00/5.00.
  // Result in 10^-8 USD, exact integer arithmetic, no FX/Energy rule changes.
  const units = BigInt(input) * (mode === "instant" ? 10n : 100n) +
    BigInt(output) * (mode === "instant" ? 50n : 500n);
  return { profile: STANDARD_TEXT_PROFILE, input, output,
    maximumUsd: `${units / 100000000n}.${String(units % 100000000n).padStart(8, "0")}` };
}
function usageOf(response: any, mode: ModelMode, input: number, output: number): Usage {
  const m = MODELS[mode], v = response?.usage, details = v?.input_tokens_details;
  // Missing echoes/usage are uncertainty, never evidence that the profile or
  // cache charges were zero. Fail before terminal text can leave the safety buffer.
  if (response?.model !== m.model || response?.service_tier !== "default" ||
      response?.reasoning?.effort !== m.effort ||
      response?.prompt_cache_options?.mode !== "explicit" || response?.prompt_cache_options?.ttl !== "30m")
    throw new Error("provider_profile_mismatch");
  const i = v?.input_tokens, c = details?.cached_tokens, w = details?.cache_write_tokens, o = v?.output_tokens;
  if (![i,c,w,o].every(n => Number.isSafeInteger(n) && n >= 0) || c !== 0 || w !== 0 || i > input || o > output)
    throw new Error("provider_usage_unknown");
  if (details.cache_write_tokens_details !== undefined) {
    const writes = details.cache_write_tokens_details;
    if (!writes || typeof writes !== "object" || Array.isArray(writes) ||
        Object.values(writes).some(n => n !== 0)) throw new Error("provider_cache_usage_unexpected");
  }
  // Reject new input billing categories instead of quietly dropping their usage.
  if (Object.keys(details).some(k => !["cached_tokens", "cache_write_tokens", "cache_write_tokens_details"].includes(k)))
    throw new Error("provider_usage_unknown");
  if (Object.keys(v).some(k => !["input_tokens", "input_tokens_details", "output_tokens", "output_tokens_details", "total_tokens"].includes(k)))
    throw new Error("provider_usage_unknown");
  if (v.total_tokens !== undefined && v.total_tokens !== i + o) throw new Error("provider_usage_unknown");
  if (v.output_tokens_details !== undefined && (!v.output_tokens_details ||
      Object.entries(v.output_tokens_details).some(([k,n]) => k !== "reasoning_tokens" ||
        !Number.isSafeInteger(n) || (n as number) < 0 || (n as number) > o)))
    throw new Error("provider_usage_unknown");
  if (response.tool_usage != null || (Array.isArray(response.output) &&
      response.output.some((item: any) => !["message", "reasoning"].includes(item?.type))))
    throw new Error("provider_profile_mismatch");
  return { input: i, cached: c, output: o };
}
export function responsesProvider(key: string, fetcher: typeof fetch = fetch): Provider {
  if (!key) throw new Error("provider_unconfigured");
  return { async *execute(mode, input, maxOutput, signal) {
    const bound = standardTextCostBound(mode, inputBound(input), maxOutput);
    const m = MODELS[mode];
    if (!m || inputBound(input) > 4000 || !Number.isInteger(maxOutput) || maxOutput < m.min || maxOutput > m.max)
      throw new Error("invalid_budget");
    const envelope=JSON.parse(input);
    if (typeof envelope.system!=="string" || typeof envelope.message!=="string") throw new Error("invalid_prompt");
    const res = await fetcher("https://api.openai.com/v1/responses", {
      method: "POST", signal, headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify({ model: m.model, reasoning: { effort: m.effort }, max_output_tokens: maxOutput,
        service_tier: "default", prompt_cache_options: { mode: "explicit", ttl: "30m" },
        store: false, stream: true, instructions: envelope.system, input: [{ role: "user", content: JSON.stringify({message:envelope.message,context:envelope.context,history:envelope.history}) }] }),
    });
    if (!res.ok || !res.body) throw new Error("provider_rejected");
    const reader = res.body.getReader(), decoder = new TextDecoder();
    let pending = "", terminal = false;
    try {
      for (;;) {
        const { value, done } = await reader.read();
        pending += decoder.decode(value, { stream: !done });
        pending = pending.replace(/\r\n/g, "\n");
        let end: number;
        while ((end = pending.indexOf("\n\n")) >= 0) {
          const frame = pending.slice(0,end); pending = pending.slice(end+2);
          const data = frame.split("\n").filter(l => l.startsWith("data:")).map(l => l.slice(5).trim()).join("\n");
          if (!data || data === "[DONE]") continue;
          const e = JSON.parse(data);
          if (e.type === "response.output_text.delta" && typeof e.delta === "string") yield { type: "text", text: e.delta };
          if (["response.completed","response.incomplete","response.failed","error"].includes(e.type)) {
            terminal = true;
            yield { type: "terminal", status: e.type === "response.completed" ? "completed" :
              e.type === "response.incomplete" && e.response?.incomplete_details?.reason === "max_output_tokens" ? "limit" : "failed",
              usage: usageOf(e.response, mode, bound.input, bound.output) };
            return;
          }
        }
        if (done) break;
        if (pending.length > 1048576) throw new Error("invalid_stream");
      }
      if (!terminal) throw new Error("provider_outcome_unknown");
    } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
  } };
}
// No production factory selects this provider.
export function mockProvider(text = "Synthetic reply"): Provider & { calls: number } {
  return { calls: 0, async *execute() {
    this.calls++;
    yield { type: "text", text };
    yield { type: "terminal", status: "completed", usage: { input: 20, cached: 5, output: 10 } };
  } };
}
