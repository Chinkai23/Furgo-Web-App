// Server-only request-bound input preparation. Never a production capability override.
import { sharedSafetyInstructions } from './furgo-ai-safety.ts';
import { MODELS, boundedPrompt, type ModelMode } from './furgo-ai-provider.ts';
import { inspectImage, MAX_ORIGINAL_BYTES } from './furgo-ai-image-processing.ts';
import { validateProcessedMetadata, combinedInputBound } from './furgo-ai-image-tokens.ts';
import type { AiService } from './furgo-ai-foundation.ts';
export type ImageRequest = Readonly<{ user:string; request:string; service:AiService; mode:ModelMode; pet:string|null }>;
export type Integrity = Readonly<{ id:string; path:string; bytes:number; sha256:string }>;
export interface InputAuthority {
  bind(user:string,request:string,images:string[]):Promise<void>;
  providerAuthorize(user:string,request:string,image:string):Promise<void>;
}
// Must be a server-owned reader of immutable writer/receipt records, never customer metadata.
export type IntegrityReader = (request:ImageRequest,id:string)=>Promise<Integrity>;
export type ByteReader = (path:string,limit:number)=>Promise<Uint8Array>;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function selectedImageIds(value:unknown):readonly string[] {
  if (!Array.isArray(value) || value.length<1 || value.length>3 || value.some(x=>typeof x!=='string'||!uuid.test(x))) throw Error('invalid_images');
  const ids=value.map(x=>x.toLowerCase());
  if(new Set(ids).size!==ids.length) throw Error('invalid_images');
  return Object.freeze(ids);
}
export async function sha256(bytes:Uint8Array):Promise<string> {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new Uint8Array(bytes))),b=>b.toString(16).padStart(2,'0')).join('');
}
type Content = Readonly<{type:'input_text';text:string}> | Readonly<{type:'input_image';image_url:string}>;
export type CountingInput = Readonly<{ model:string; reasoning:Readonly<{effort:string}>; instructions:string;
  input:readonly Readonly<{role:'user';content:readonly Content[]}>[] }>;
export type PreparedImageInput = Readonly<{ identity:string; counting:CountingInput; request:ImageRequest; images:readonly string[] }>;
const authentic=new WeakSet<object>();
export async function prepareImageInput(request:ImageRequest, ids:readonly string[], system:string,message:string,context:unknown,history:string[],
  authority:InputAuthority, integrity:IntegrityReader, read:ByteReader):Promise<PreparedImageInput> {
  const selected=selectedImageIds(ids);
  if(!uuid.test(request.user)||!uuid.test(request.request)||!Object.hasOwn(MODELS,request.mode)||!['pet_assistant','nutritionist'].includes(request.service)
    ||(request.pet!==null&&!uuid.test(request.pet))||(request.service==='pet_assistant'&&!request.pet)) throw Error('invalid_request');
  const bound=Object.freeze({user:request.user,request:request.request,service:request.service,mode:request.mode,pet:request.pet});
  // Existing database contract validates owner/service/conversation/pet/generation/consent/rollout and exact ordered binding.
  await authority.bind(bound.user,bound.request,[...selected]);
  const authorize=async()=>{for(const id of selected) await authority.providerAuthorize(bound.user,bound.request,id);};
  await authorize();
  const safety=sharedSafetyInstructions(bound.service);
  const envelope=JSON.parse(boundedPrompt(system.includes(safety)?system:system+" "+safety,message,context,history));
  const content:Content[]=[Object.freeze({type:'input_text',text:JSON.stringify({message:envelope.message,context:envelope.context,history:envelope.history})})];
  for(const id of selected) {
    const record=Object.freeze({...await integrity(bound,id)});
    if(record.id!==id||typeof record.path!=='string'||!record.path||record.path.split('/').some(s=>!s||s==='.'||s==='..')
      ||!Number.isSafeInteger(record.bytes)||record.bytes<1||record.bytes>MAX_ORIGINAL_BYTES||!/^[0-9a-f]{64}$/.test(record.sha256)) throw Error('invalid_integrity');
    const bytes=new Uint8Array(await read(record.path,record.bytes));
    if(bytes.length!==record.bytes||await sha256(bytes)!==record.sha256) throw Error('image_integrity_mismatch');
    const info=inspectImage(bytes);
    validateProcessedMetadata({width:info.width,height:info.height,contentType:info.kind==='jpeg'?'image/jpeg':'invalid'});
    let binary='';for(const byte of bytes)binary+=String.fromCharCode(byte);
    // Detail is deliberately omitted: no exact-model setting is verified. API default stays unchanged.
    content.push(Object.freeze({type:'input_image',image_url:'data:image/jpeg;base64,'+btoa(binary)}));
  }
  await authorize(); // catches revocation while retrieving/preparing
  const m=MODELS[bound.mode];
  const counting:CountingInput=Object.freeze({model:m.model,reasoning:Object.freeze({effort:m.effort}),instructions:envelope.system,
    input:Object.freeze([Object.freeze({role:'user' as const,content:Object.freeze(content)})])});
  const identity=await sha256(new TextEncoder().encode(JSON.stringify({request:bound,images:selected,counting})));
  const prepared=Object.freeze({identity,counting,request:bound,images:selected});authentic.add(prepared);return prepared;
}
export async function reauthorizeImageInput(prepared:PreparedImageInput,authority:InputAuthority):Promise<void> {
  if(!authentic.has(prepared))throw Error('invalid_prepared_input');
  await authority.bind(prepared.request.user,prepared.request.request,[...prepared.images]);
  for(const id of prepared.images)await authority.providerAuthorize(prepared.request.user,prepared.request.request,id);
}
// Dependency is server-supplied only. No real counting transport is provided or configured.
export interface InputCounter { count(input:CountingInput,identity:string):Promise<{identity:string;inputTokens:number}> }
export async function countPreparedInput(prepared:PreparedImageInput,authority:InputAuthority,counter:InputCounter) {
  await reauthorizeImageInput(prepared,authority);
  const result=await counter.count(prepared.counting,prepared.identity);
  if(result.identity!==prepared.identity)throw Error('count_identity_mismatch');
  combinedInputBound(result.inputTokens,[]);
  await reauthorizeImageInput(prepared,authority);
  return Object.freeze({identity:prepared.identity,inputTokens:result.inputTokens});
}
// A pure projection for inspection/local mock acceptance, not a transport or dispatch grant.
export function generationInput(prepared:PreparedImageInput,maxOutput:number) {
  if(!authentic.has(prepared))throw Error('invalid_prepared_input');
  const m=MODELS[prepared.request.mode];
  if(!Number.isInteger(maxOutput)||maxOutput<m.min||maxOutput>m.max)throw Error('invalid_budget');
  return Object.freeze({...prepared.counting,store:false as const,max_output_tokens:maxOutput,stream:true as const});
}
// Fixed bucket, bounded streaming retrieval. No signing, redirects, retries or customer URLs.
export function privateImageReader(baseUrl:string,key:string,fetcher:typeof fetch=fetch):ByteReader {
  const base=new URL(baseUrl);
  if(!key||!['http:','https:'].includes(base.protocol)||base.username||base.password||base.search||base.hash)throw Error('storage_unavailable');
  return async(path,limit)=>{
    if(!Number.isSafeInteger(limit)||limit<1||limit>MAX_ORIGINAL_BYTES||path.split('/').some(s=>!s||s==='.'||s==='..'))throw Error('invalid_integrity');
    const res=await fetcher(baseUrl.replace(/\/$/,'')+'/storage/v1/object/authenticated/furgo-ai-images/'+path.split('/').map(encodeURIComponent).join('/'),
      {headers:{apikey:key,Authorization:'Bearer '+key},redirect:'error',signal:AbortSignal.timeout(10000)});
    if(!res.ok||!res.body)throw Error('image_retrieval_failed');
    const length=res.headers.get('content-length');
    if(length!==null&&(!/^\d+$/.test(length)||Number(length)>limit)){await res.body.cancel();throw Error('image_retrieval_too_large');}
    const reader=res.body.getReader(),chunks:Uint8Array[]=[];let total=0;
    try {for(;;){const {value,done}=await reader.read();if(done)break;total+=value.length;if(total>limit)throw Error('image_retrieval_too_large');chunks.push(value);}}
    finally {await reader.cancel().catch(()=>{});reader.releaseLock();}
    const bytes=new Uint8Array(total);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}return bytes;
  };
}
