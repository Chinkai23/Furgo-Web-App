import { safetyFilteredProvider } from "./furgo-ai-safety.ts";
import { aggregateUsage } from "./furgo-ai-image-tokens.ts";
import { MODELS, inputBound, type ModelMode, type Provider, type Usage, type PreparedText } from "./furgo-ai-provider.ts";

// Monetary values use fixed-point integer units. Rates have eight decimal places.
export const SCALE = 100000000n;
export function fixed(s: string): bigint {
  if (!/^\d+(\.\d{1,8})?$/.test(s)) throw new Error("invalid_decimal");
  const [a,b=""] = s.split(".");
  return BigInt(a)*SCALE + BigInt(b.padEnd(8,"0"));
}
export type Price = { input: string; cached: string; output: string; fx: string;
  multiplier: string; energyPerMyr: string; buffer: string };
const ceil = (n: bigint, d: bigint) => (n+d-1n)/d;
export function energyUnits(p: Price, u: Usage, buffered = false): bigint {
  if (![u.input,u.cached,u.output].every(n => Number.isSafeInteger(n) && n >= 0) || u.cached > u.input)
    throw new Error("invalid_usage");
  const usdNumerator = BigInt(u.input-u.cached)*fixed(p.input) + BigInt(u.cached)*fixed(p.cached) +
    BigInt(u.output)*fixed(p.output);
  const fxParts = /^(\d+)(?:\.(\d{1,12}))?$/.exec(p.fx);
  if (!fxParts) throw new Error("invalid_fx");
  const fx = BigInt(fxParts[1])*10n**12n + BigInt((fxParts[2] ?? "").padEnd(12,"0"));
  const numerator = usdNumerator*fx*fixed(p.multiplier)*fixed(p.energyPerMyr)*(buffered ? fixed(p.buffer) : SCALE);
  // USD per million, five fixed point factors; return Energy in 10^-8 units.
  const denominator = 1000000n*SCALE**3n*10n**12n;
  return buffered ? ceil(numerator, denominator) : (numerator + denominator/2n)/denominator;
}
export function affordable(p: Price, mode: ModelMode, input: number, balance: bigint): number | null {
  const { min,max } = MODELS[mode];
  if (input < 0 || input > 4000 || !Number.isSafeInteger(input) || balance < 0n) throw new Error("invalid_budget");
  const cost = (output: number) => energyUnits(p,{input,cached:0,output},true);
  if (cost(min)>balance) return null;
  let lo: number=min, hi: number=max;
  while (lo<hi) { const mid=Math.ceil((lo+hi)/2); if (cost(mid)<=balance) lo=mid; else hi=mid-1; }
  return lo;
}
export type Captured = { text: string; status: "completed" | "limit" | "failed" | "cancelled"; usage: Usage | null };
// Implementations must perform these operations transactionally on the server.
// reserveAndAuthorize locks the request and wallet, checks current authorization,
// rate limits and snapshot, and returns dispatch=true to only one worker.
// capture must preserve generation boundaries. settle and recover share a row lock.
export interface ExecutionStore {
  reserveCountedText?(id: string, input: PreparedText, provider: Provider): Promise<
    {dispatch:false;state:string}|{dispatch:true;mode:ModelMode;maxOutput:number}>;
  reserveAndAuthorize(id: string, inputBound: number): Promise<
    { dispatch: false; state: string } | { dispatch: true; mode: ModelMode; maxOutput: number }>;
  reservePrepared?(input: import("./furgo-ai-image-input.ts").PreparedImageInput): Promise<
    {dispatch:false;state:string}|{dispatch:true;mode:ModelMode;maxOutput:number;identity:string}>;
  claimPrepared?(input: import("./furgo-ai-image-input.ts").PreparedImageInput):Promise<boolean>;
  claimTextDispatch?(id:string,identity?:string):Promise<boolean>;
  reauthorizeDisclosure(id: string): Promise<boolean>;
  checkpoint?(id: string, sequence: number, text: string): Promise<boolean>;
  capture(id: string, result: Captured): Promise<void>;
  settle(id: string): Promise<void>;
  markUnknown(id: string): Promise<void>;
}
export async function executeRequest(id: string, prompt: string | import("./furgo-ai-image-input.ts").PreparedImageInput, store: ExecutionStore,
  provider: Provider, emit: (text: string) => void = () => {}, signal?: AbortSignal, mode?: ModelMode): Promise<string> {
  provider=safetyFilteredProvider(provider);
  const image=typeof prompt!=="string";
  if(image && (!store.reservePrepared || !store.claimPrepared || !provider.executePrepared)) throw new Error("image_reservation_unavailable");
  let prepared: PreparedText | undefined;
  if (image && prompt.request.request!==id) throw new Error("input_identity_mismatch");
  let grant: {dispatch:false;state:string}|{dispatch:true;mode:ModelMode;maxOutput:number;identity?:string};
  try {
    if (!image && provider.prepareText) {
      if (!mode || !store.reserveCountedText || !provider.countText || !provider.executeCounted) throw new Error("count_admission_unavailable");
      prepared = await provider.prepareText(mode,prompt);
      grant = await store.reserveCountedText(id,prepared,provider);
    } else {
      // Retained image and isolated legacy mock interfaces. The real Responses
      // provider has prepareText and can never use this unqualified path.
      if (!image && inputBound(prompt)>4000) throw new Error("input_budget_exceeded");
      grant = image ? await store.reservePrepared!(prompt) : await store.reserveAndAuthorize(id,inputBound(prompt));
    }
  } catch {
    try { await store.markUnknown(id); } catch { /* Preserve any committed hold. */ }
    return "recovery_pending";
  }
  if (!grant.dispatch) return grant.state;
  if ((prepared && prepared.mode!==grant.mode) || !await store.reauthorizeDisclosure(id)) {
    await store.markUnknown(id); // recovery releases without a new provider call
    return "authorization_expired";
  }
  if(image) {
    try {
      if(!("identity" in grant) || grant.identity!==prompt.identity || grant.mode!==prompt.request.mode || !await store.claimPrepared!(prompt)) {
        await store.markUnknown(id);return "authorization_expired";
      }
    } catch {await store.markUnknown(id);return "authorization_expired";}
  }
  if(!image && store.claimTextDispatch && !await store.claimTextDispatch(id,prepared?.identity)){await store.markUnknown(id);return "authorization_expired";}
  const controller=new AbortController();
  const abort=()=>controller.abort();
  if (signal?.aborted) abort(); else signal?.addEventListener("abort",abort,{once:true});
  let checking=false;
  const poll=setInterval(()=>{
    if (checking) return;
    checking=true;
    void store.reauthorizeDisclosure(id).then(ok=>{if (!ok) abort();},()=>abort()).finally(()=>{checking=false;});
  },1000);
  let text="", terminal: Captured | undefined;
  let sequence=0, lastLength=0, lastTime=Date.now();
  try {
    for await (const event of (image ? provider.executePrepared!(prompt,grant.maxOutput,controller.signal) : (prepared ? provider.executeCounted!(prepared,grant.maxOutput,controller.signal) : provider.execute(grant.mode,prompt,grant.maxOutput,controller.signal)))) {
      if (event.type==="text") {
        text+=event.text;
        if (text.length>16000) throw new Error("response_too_large");
        // Recheck before delivering private content to the client.
        if (!await store.reauthorizeDisclosure(id)) throw new Error("authorization_expired");
        if (store.checkpoint && (text.length-lastLength>=512 || Date.now()-lastTime>=1000)) {
          if (!await store.checkpoint(id,sequence+1,text)) throw new Error("stopped");
          sequence++; lastLength=text.length; lastTime=Date.now();
        }
        try { emit(event.text); } catch { /* disconnected client does not cancel settlement */ }
      } else {
        let usage=event.usage;
        if(image && usage!==null){try{usage=aggregateUsage(usage);}catch{usage=null;}}
        terminal={text,status:event.status,usage};break;
      }
    }
    if (!terminal) throw new Error("provider_outcome_unknown");
    if(!image && store.claimTextDispatch && terminal.usage===null)throw new Error("provider_usage_unknown");
    await store.capture(id,terminal);
  } catch {
    // May have been accepted or captured. Never redispatch on this path.
    await store.markUnknown(id);
    return "recovery_pending";
  } finally {
    clearInterval(poll); signal?.removeEventListener("abort",abort);
  }
  try { await store.settle(id); } catch { return "recovery_pending"; }
  return terminal.status;
}
export function quickReply(message: string): string | null {
  const s=message.trim().toLowerCase();
  if (["hi","hello","hey","good morning","good afternoon","good evening"].includes(s))
    return "Hello! How can I help?";
  if (["thanks","thank you","thank you!"].includes(s)) return "You're welcome!";
  return null;
}
