import type {WriterAuthority,PrivateImageWriter} from './furgo-ai-image-writer.ts';
// Server-only WP06A.3 orchestration. Callers must authenticate and supply verified identity.
// No client-supplied object path is accepted. Storage adapters must not retry writes after settlement.
import { processImage, type MagickApi } from './furgo-ai-image-processing.ts';
import { cleanupImage, type CleanupClaim } from './furgo-ai-image-cleanup.ts';
export type ImageAuthority = WriterAuthority & {
  preflight(user:string,request:string):Promise<void>;
  register(user: string, request: string, id: string, bytes: number): Promise<{id:string;path:string}>;
  authorize(user:string,id:string,action:'finalize'|'view'|'delete'):Promise<{id:string;path:string;expires_in?:number}>;
  outcome(id:string,path:string,state:'settled'|'uncertain'):Promise<void>;
  claim(path:string,id:string):Promise<CleanupClaim>;
  acknowledge(path:string,id:string,token:string,generation:number):Promise<void>;
};
export type PrivateImageStorage = {
  sign(path:string,seconds:300):Promise<string>;
  remove(path:string):Promise<void>;
};
export async function uploadPrivateImage(user:string,request:string,id:string,original:Uint8Array,magick:MagickApi,authority:ImageAuthority,writer:PrivateImageWriter):Promise<{id:string}> {
  await authority.preflight(user,request);
  const image=processImage(original,magick);
  const registered=await authority.register(user,request,id,image.bytes.byteLength);
  if (registered.id!==id || !registered.path) throw new Error('image_unavailable');
  try { await writer.write(user,id,registered.path,image.bytes); }
  catch { await authority.outcome(id,registered.path,'uncertain').catch(()=>{}); throw new Error('upload_outcome_uncertain'); }
  // This must occur only after the write has completed and no retry can be in flight.
  await authority.outcome(id,registered.path,'settled');
  await authority.authorize(user,id,'finalize');
  return {id};
}
export async function signPrivateImage(user:string,id:string,authority:ImageAuthority,storage:PrivateImageStorage):Promise<string> {
  const grant=await authority.authorize(user,id,'view');
  if(grant.id!==id || grant.expires_in!==300) throw new Error('image_unavailable');
  return await storage.sign(grant.path,300);
}
export async function deletePrivateImage(user:string,id:string,authority:ImageAuthority,storage:PrivateImageStorage):Promise<void> {
  const grant=await authority.authorize(user,id,'delete');
  await cleanupImage(id,grant.path,(p,i)=>authority.claim(p,i),p=>storage.remove(p),(p,i,t,g)=>authority.acknowledge(p,i,t,g));
}
