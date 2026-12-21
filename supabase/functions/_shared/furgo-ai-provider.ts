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
function usageOf(v: any): Usage | null {
  const i = v?.input_tokens, c = v?.input_tokens_details?.cached_tokens, o = v?.output_tokens;
  return [i,c,o].every(n => Number.isSafeInteger(n) && n >= 0) && c <= i
    ? { input: i, cached: c, output: o } : null;
}
export function responsesProvider(key: string, fetcher: typeof fetch = fetch): Provider {
  if (!key) throw new Error("provider_unconfigured");
  return { async *execute(mode, input, maxOutput, signal) {
    const m = MODELS[mode];
    if (!m || inputBound(input) > 4000 || !Number.isInteger(maxOutput) || maxOutput < m.min || maxOutput > m.max)
      throw new Error("invalid_budget");
    const envelope=JSON.parse(input);
    if (typeof envelope.system!=="string" || typeof envelope.message!=="string") throw new Error("invalid_prompt");
    const res = await fetcher("https://api.openai.com/v1/responses", {
      method: "POST", signal, headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify({ model: m.model, reasoning: { effort: m.effort }, max_output_tokens: maxOutput,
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
              usage: usageOf(e.response?.usage) };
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
