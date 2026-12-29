// Text-only Responses transport. Production callers must supply server-held credentials.
export type ModelMode = "instant" | "think";
export const MODELS = {
  instant: { model: "gpt-6-luna", effort: "none", max: 400, min: 128 },
  think: { model: "gpt-6.1-terra", effort: "low", max: 800, min: 256 },
} as const;
export type Usage = { input: number; cached: number; output: number };
export type ProviderEvent = { type: "text"; text: string } |
  { type: "terminal"; status: "completed" | "limit" | "failed" | "cancelled"; usage: Usage | null };
export type PreparedText = Readonly<{ mode: ModelMode; identity: string; countBody: string; generationBody: string }>;
export interface Provider {
  prepareText?(mode: ModelMode, input: string): Promise<PreparedText>;
  countText?(input: PreparedText): Promise<number>;
  executeCounted?(input: PreparedText, maxOutput: number, signal?: AbortSignal): AsyncIterable<ProviderEvent>;
  executePrepared?(input: import("./furgo-ai-image-input.ts").PreparedImageInput, maxOutput:number, signal?:AbortSignal): AsyncIterable<ProviderEvent>;
  execute(mode: ModelMode, input: string, maxOutput: number, signal?: AbortSignal): AsyncIterable<ProviderEvent>;
}
// Legacy history-packing heuristic and image/mock compatibility only.
// Production text admission and Energy reservation use the official qualified count.
export function inputBound(text: string): number {
  return new TextEncoder().encode(text).length + 128;
}
export function boundedPrompt(system: string, message: string, context: unknown, history: string[]): string {
  if (!message.trim() || Array.from(message).length > 1200) throw new Error("invalid_message");
  const base = JSON.stringify({ system, message, context, history: [] as string[] });
  if (new TextEncoder().encode(base).length > 32000) throw new Error("prompt_too_large");
  const selected: string[] = [];
  for (const item of [...history].reverse()) {
    const next = [item, ...selected];
    // Retain the existing history-packing target; it is not an admission count.
    if (inputBound(JSON.stringify({ system, message, context, history: next })) > 4000) break;
    selected.unshift(item);
  }
  return JSON.stringify({ system, message, context, history: selected });
}
// Stage 1 only. Do not remove the shared cached-token contracts: Stage 2 will
// add versioned write pricing/settlement before permitting any cache usage.
export const STANDARD_TEXT_PROFILE = "furgo-text-standard-no-cache-no-tools-v2";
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
type DiagnosticContext = { service?: "pet_assistant" | "nutritionist"; requestId?: string };
class ProviderValidationError extends Error {
  readonly rule: string;
  constructor(rule: string, code: string) { super(code); this.rule=rule; }
}
const record = (value: any): value is Record<string, any> =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const integer = (value: any) => Number.isSafeInteger(value) && value >= 0;
const fail = (rule: string, code = "provider_usage_unknown"): never => { throw new ProviderValidationError(rule,code); };
function exactKeys(value: any, required: string[], optional: string[] = []): boolean {
  return record(value) && required.every(k => Object.hasOwn(value,k)) &&
    Object.keys(value).every(k => required.includes(k) || optional.includes(k));
}
function zeroCounters(value: any, keys: string[], rule: string): void {
  if (!exactKeys(value,keys)) fail(rule+"_shape","provider_profile_mismatch");
  if (keys.some(k => !integer(value[k]))) fail(rule+"_invalid","provider_profile_mismatch");
  if (keys.some(k => value[k] !== 0)) fail(rule+"_nonzero","provider_profile_mismatch");
}
function zeroToolUsage(value: any, toolsProvenInactive = false): void {
  if (value == null) return; // Optional Responses field; request enables no tools.
  // Only the documented two-family shape is qualified. Presence alone does not
  // mean a tool ran. Unknown fields/families always fail; missing cache needs
  // the separately verified inactive-tool proof.
  if (!exactKeys(value,["image_gen","web_search"])) fail("tool_usage_shape","provider_profile_mismatch");
  const image = value.image_gen;
  if (!exactKeys(image,["input_tokens","input_tokens_details","output_tokens","total_tokens"],
      ["cached_tokens","cached_tokens_details","output_tokens_details"])) fail("tool_image_shape","provider_profile_mismatch");
  // An omitted cache count stays unknown. It is inapplicable only for the
  // explicit no-tools profile proven below; never normalize it to a priced zero.
  if (image.cached_tokens == null && !toolsProvenInactive) fail("tool_image_cache_unknown");
  for (const key of ["input_tokens","output_tokens","total_tokens",...(image.cached_tokens == null ? [] : ["cached_tokens"])]) {
    if (!integer(image[key])) fail("tool_image_counter_invalid","provider_profile_mismatch");
    if (image[key] !== 0) fail("tool_image_counter_nonzero","provider_profile_mismatch");
  }
  zeroCounters(image.input_tokens_details,["image_tokens","text_tokens"],"tool_image_input");
  if (image.cached_tokens_details != null)
    zeroCounters(image.cached_tokens_details,["cached_image_tokens","cached_text_tokens"],"tool_image_cached");
  if (image.output_tokens_details != null)
    zeroCounters(image.output_tokens_details,["image_tokens","text_tokens"],"tool_image_output");
  zeroCounters(value.web_search,["num_requests"],"tool_web_search");
}
// Bounded allowlisted shape only. Unknown field names/values are not logged:
// keys themselves can carry private content. Record their count, not raw keys.
// No traversal into instructions/input/output content, metadata or error text.
function metadataShape(response: any): Record<string, unknown> {
  const type = (v: any) => v === null ? "null" : Array.isArray(v) ? "array" : typeof v;
  const node = (v: any, keys: string[], counters: string[] = []) => {
    const result: Record<string, unknown> = {type:type(v)};
    if (!record(v)) return result;
    const fields: Record<string, unknown> = {};
    for (const key of keys) {
      const value=v[key];
      fields[key] = !Object.hasOwn(v,key) ? {type:"missing"} :
        counters.includes(key) && integer(value) && value <= 1000000000 ? {type:"number",value} : {type:type(value)};
    }
    result.fields=fields;
    result.unknownKeyCount=Math.min(Object.keys(v).filter(k=>!keys.includes(k)).length,1000);
    return result;
  };
  const usage=response?.usage,details=usage?.input_tokens_details,tool=response?.tool_usage,image=tool?.image_gen;
  return {
    usage:node(usage,["input_tokens","input_tokens_details","output_tokens","output_tokens_details","total_tokens"],["input_tokens","output_tokens","total_tokens"]),
    inputDetails:node(details,["cached_tokens","cache_write_tokens","cache_write_tokens_details"],["cached_tokens","cache_write_tokens"]),
    cacheWriteDetails:node(details?.cache_write_tokens_details,["ttl_30m_tokens","ttl_12h_tokens"],["ttl_30m_tokens","ttl_12h_tokens"]),
    outputDetails:node(usage?.output_tokens_details,["reasoning_tokens"],["reasoning_tokens"]),
    toolUsage:node(tool,["image_gen","web_search"]),
    image:node(image,["input_tokens","input_tokens_details","output_tokens","total_tokens","cached_tokens","cached_tokens_details","output_tokens_details"],["input_tokens","output_tokens","total_tokens","cached_tokens"]),
    imageInput:node(image?.input_tokens_details,["image_tokens","text_tokens"],["image_tokens","text_tokens"]),
    imageCache:node(image?.cached_tokens_details,["cached_image_tokens","cached_text_tokens"],["cached_image_tokens","cached_text_tokens"]),
    imageOutput:node(image?.output_tokens_details,["image_tokens","text_tokens"],["image_tokens","text_tokens"]),
    webSearch:node(tool?.web_search,["num_requests"],["num_requests"]),
    profile:{model:type(response?.model),tier:type(response?.service_tier),reasoning:node(response?.reasoning,["effort","summary","generate_summary","context","mode","experimental"]),cache:node(response?.prompt_cache_options,["mode","ttl","comparison_response_id"])},
    output: {type:type(response?.output), ...(Array.isArray(response?.output) ? {
      itemCount:Math.min(response.output.length,1000),
      itemTypes:response.output.slice(0,16).map((item:any)=>["message","reasoning","image_generation_call","web_search_call","function_call"].includes(item?.type)?item.type:"other")
    } : {})}
  };
}
// Never serialize provider objects, exception messages or arbitrary strings.
// Diagnostics contain fixed enums, bounded counters and validated opaque IDs.
function diagnostic(context: DiagnosticContext, phase: "count" | "generation", error: unknown,
  mode: ModelMode, input: number | undefined, output: number | undefined, response: any,
  httpStatus?: number, providerRequestId?: string, terminalEvent?: string): void {
  const token = (v: unknown) => integer(v) && (v as number) <= 1000000000 ? v : null;
  const choice = (v: unknown, allowed: string[]) => v == null ? "missing" : allowed.includes(v as string) ? v : "unexpected";
  const rule = error instanceof ProviderValidationError ? error.rule :
    error instanceof Error && error.name === "AbortError" ? phase+"_aborted" : phase+"_transport_or_stream";
  const v=response?.usage,d=v?.input_tokens_details;
  const item = {
    event:"furgo_ai_provider_validation",version:2,phase,rule,mode,
    metadataShape:metadataShape(response),
    ...(context.service === "pet_assistant" || context.service === "nutritionist" ? {service:context.service} : {}),
    ...(typeof context.requestId === "string" && /^[0-9a-f-]{36}$/i.test(context.requestId) ? {requestId:context.requestId} : {}),
    ...(typeof providerRequestId === "string" && /^req_[a-zA-Z0-9_-]{1,100}$/.test(providerRequestId) ? {providerRequestId} : {}),
    httpStatus:httpStatus !== undefined && Number.isInteger(httpStatus) && httpStatus >=100 && httpStatus <=599 ? httpStatus : null,
    terminalEvent:choice(terminalEvent,["response.completed","response.incomplete","response.failed","error"]),
    model:response?.model == null ? "missing" : response.model === MODELS[mode].model ? MODELS[mode].model : "unexpected",
    tier:choice(response?.service_tier,["default","auto","flex","scale","priority","fast","ultrafast"]),
    reasoning:choice(response?.reasoning?.effort,["none","minimal","low","medium","high","xhigh","max"]),
    cacheMode:choice(response?.prompt_cache_options?.mode,["explicit","implicit"]),
    cacheTtl:choice(response?.prompt_cache_options?.ttl,["30m","12h"]),
    expectedInput:token(input),maximumOutput:token(output),usagePresent:record(v),
    input:token(v?.input_tokens),cached:token(d?.cached_tokens),cacheWrite:token(d?.cache_write_tokens),
    output:token(v?.output_tokens),total:token(v?.total_tokens),
    toolChoice:choice(response?.tool_choice,["none","auto","required"]),
    configuredTools:Array.isArray(response?.tools) && response.tools.length <= 100 ? response.tools.length : null,
    toolUsage:response?.tool_usage == null ? "absent" : record(response.tool_usage) ? "object" : "malformed"
  };
  try { console.warn(JSON.stringify(item)); } catch { /* Logging never changes uncertainty/accounting. */ }
}
function usageOf(response: any, mode: ModelMode, input: number, output: number): Usage {
  const m = MODELS[mode], v = response?.usage, details = v?.input_tokens_details;
  // Both immutable endpoint bodies prohibit tools. Require the effective
  // response profile and output items to confirm that prohibition as well.
  const toolsProvenInactive = Array.isArray(response?.tools) && response.tools.length === 0 && response?.tool_choice === "none";
  if (!toolsProvenInactive) fail("profile_tools_not_disabled","provider_profile_mismatch");
  if (!Array.isArray(response?.output) || response.output.some((item: any) =>
      !record(item) || !["message","reasoning"].includes(item.type)))
    fail("output_item_unsupported","provider_profile_mismatch");

  // The API maps service_tier=default to Standard pricing/performance. Do not
  // accept a differently returned tier or silently inherit project defaults.
  if (response?.model !== m.model) fail("profile_model","provider_profile_mismatch");
  if (response?.service_tier !== "default") fail("profile_tier","provider_profile_mismatch");
  if (response?.reasoning?.effort !== m.effort) fail("profile_reasoning","provider_profile_mismatch");
  if (response?.prompt_cache_options?.mode !== "explicit") fail("profile_cache_mode","provider_profile_mismatch");
  if (response?.prompt_cache_options?.ttl !== "30m") fail("profile_cache_ttl","provider_profile_mismatch");
  if (!record(v)) fail("usage_missing_or_malformed");
  if (!record(details)) fail("input_details_missing_or_malformed");
  const i=v.input_tokens,c=details.cached_tokens,w=details.cache_write_tokens,o=v.output_tokens;
  if (!integer(i)) fail("input_tokens_invalid");
  if (!integer(c)) fail("cached_tokens_invalid");
  if (!integer(w)) fail("cache_write_tokens_invalid");
  if (!integer(o)) fail("output_tokens_invalid");
  if (c !== 0) fail("cache_read_nonzero");
  if (w !== 0) fail("cache_write_nonzero");
  if (i !== input) fail("input_count_mismatch");
  if (o > output) fail("output_limit_exceeded");
  // Optional nullable detail object; aggregate write count was already proved zero.
  if (details.cache_write_tokens_details != null)
    zeroCounters(details.cache_write_tokens_details,["ttl_30m_tokens","ttl_12h_tokens"],"cache_write_breakdown");
  if (!exactKeys(details,["cached_tokens","cache_write_tokens"],["cache_write_tokens_details"])) fail("input_usage_unknown_fields");
  if (!exactKeys(v,["input_tokens","input_tokens_details","output_tokens"],["output_tokens_details","total_tokens"])) fail("usage_unknown_fields");
  if (v.total_tokens !== undefined && v.total_tokens !== i+o) fail("total_tokens_mismatch");
  if (v.output_tokens_details !== undefined && (!exactKeys(v.output_tokens_details,["reasoning_tokens"]) ||
      !integer(v.output_tokens_details.reasoning_tokens) || v.output_tokens_details.reasoning_tokens > o)) fail("output_details_invalid");
  zeroToolUsage(response.tool_usage, toolsProvenInactive);
  return {input:i,cached:c,output:o};
}
export async function prepareText(mode: ModelMode, input: string): Promise<PreparedText> {
  if (!Object.hasOwn(MODELS, mode) || new TextEncoder().encode(input).length > 32000) throw new Error("invalid_prompt");
  const e = JSON.parse(input), m = MODELS[mode];
  if (typeof e.system !== "string" || typeof e.message !== "string" || !e.message.trim() ||
      Array.from(e.message).length > 1200 || !Array.isArray(e.history)) throw new Error("invalid_prompt");
  // String fields are snapshots: mutation of context/history after this point
  // cannot alter either endpoint body. No client fields are spread into options.
  const fields = { model: m.model, reasoning: { effort: m.effort }, instructions: e.system,
    input: [{ role: "user", content: JSON.stringify({ message: e.message, context: e.context, history: e.history }) }],
    tools: [], tool_choice: "none" };
  const countBody = JSON.stringify(fields);
  const generationBody = JSON.stringify({ ...fields, service_tier: "default",
    prompt_cache_options: { mode: "explicit", ttl: "30m" }, store: false, stream: true });
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(STANDARD_TEXT_PROFILE + "\n" + generationBody));
  const identity = [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2,"0")).join("");
  return Object.freeze({ mode, identity, countBody, generationBody });
}
export function responsesProvider(key: string, fetcher: typeof fetch = fetch, context: DiagnosticContext = {}): Provider {
  if (!key) throw new Error("provider_unconfigured");
  const owned = new WeakSet<PreparedText>(), started = new WeakSet<PreparedText>(), generated = new WeakSet<PreparedText>();
  const qualified = new WeakMap<PreparedText, number>();
  return {
    async prepareText(mode, input) { const p = await prepareText(mode,input); owned.add(p); return p; },
    async countText(prepared) {
      if (!owned.has(prepared) || started.has(prepared)) throw new Error("count_already_attempted");
      started.add(prepared); // Never automatically retry an uncertain external attempt.
      let httpStatus: number | undefined, providerRequestId: string | undefined;
      try {
        const res = await fetcher("https://api.openai.com/v1/responses/input_tokens", {
          method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},body:prepared.countBody,
          signal:AbortSignal.timeout(30000),
        });
        httpStatus=res.status;providerRequestId=res.headers.get("x-request-id") ?? undefined;
        if (!res.ok) fail("count_http_rejected","count_unavailable");
        const raw=await res.text();if(raw.length>4096) fail("count_response_too_large","invalid_count");
        let result: any;try {result=JSON.parse(raw);}catch{fail("count_invalid_json","invalid_count");}
        const n=result?.input_tokens;
        if(result?.object!=="response.input_tokens" || !Number.isSafeInteger(n) || n<1 || n>4000) fail("count_invalid_tokens","invalid_count");
        qualified.set(prepared,n);return n;
      } catch(error) {diagnostic(context,"count",error,prepared.mode,undefined,undefined,null,httpStatus,providerRequestId);throw error;}
    },
    async *execute() { throw new Error("qualified_count_required"); },
    async *executeCounted(prepared, maxOutput, signal) {
      const count = qualified.get(prepared);
      if (count === undefined || generated.has(prepared) || !owned.has(prepared)) throw new Error("qualified_count_required");
      standardTextCostBound(prepared.mode,count,maxOutput);
      generated.add(prepared);
      let httpStatus: number | undefined, providerRequestId: string | undefined;
      let terminalResponse: any, terminalEvent: string | undefined;
      try {
        const res = await fetcher("https://api.openai.com/v1/responses", {
          method:"POST",signal,headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},
          body:JSON.stringify({...JSON.parse(prepared.generationBody),max_output_tokens:maxOutput}),
        });
        httpStatus=res.status;providerRequestId=res.headers.get("x-request-id") ?? undefined;
        if(!res.ok || !res.body) fail("generation_http_rejected","provider_rejected");
        const reader=res.body.getReader(),decoder=new TextDecoder();
        let pending="",terminal=false;
        try {
          for(;;){
            const {value,done}=await reader.read();pending+=decoder.decode(value,{stream:!done});
            pending=pending.replace(/\r\n/g,"\n");let end:number;
            while((end=pending.indexOf("\n\n"))>=0){
              const frame=pending.slice(0,end);pending=pending.slice(end+2);
              const data=frame.split("\n").filter(l=>l.startsWith("data:")).map(l=>l.slice(5).trim()).join("\n");
              if(!data || data==="[DONE]")continue;
              let e:any;try{e=JSON.parse(data);}catch{fail("stream_invalid_json","invalid_stream");}
              if(e.type==="response.output_text.delta" && typeof e.delta==="string")yield {type:"text",text:e.delta};
              if(["response.completed","response.incomplete","response.failed","error"].includes(e.type)){
                terminal=true;terminalResponse=e.response;terminalEvent=e.type;
                yield {type:"terminal",status:e.type==="response.completed" ? "completed" :
                  e.type==="response.incomplete" && e.response?.incomplete_details?.reason==="max_output_tokens" ? "limit" : "failed",
                  usage:usageOf(e.response,prepared.mode,count,maxOutput)};
                return;
              }
            }
            if(done)break;
            if(pending.length>1048576)fail("stream_frame_too_large","invalid_stream");
          }
          if(!terminal)fail("stream_missing_terminal","provider_outcome_unknown");
        }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
      }catch(error){diagnostic(context,"generation",error,prepared.mode,count,maxOutput,terminalResponse,httpStatus,providerRequestId,terminalEvent);throw error;}
    },
  };
}
// No production factory selects this provider.
export function mockProvider(text = "Synthetic reply"): Provider & { calls: number } {
  return { calls: 0, async *execute() {
    this.calls++;
    yield { type: "text", text };
    yield { type: "terminal", status: "completed", usage: { input: 20, cached: 5, output: 10 } };
  } };
}
