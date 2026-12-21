// Server-only authority adapter. Construct only after verifying the user via Supabase Auth.
import type { ImageAuthority } from './furgo-ai-image-storage.ts';
type RpcResult={data:unknown;error:unknown};
type RpcClient={rpc(name:string,args:Record<string,unknown>):PromiseLike<RpcResult>};
export function imageAuthority(verifiedUser:string,userClient:RpcClient,serverClient:RpcClient):ImageAuthority & {bind(user:string,request:string,images:string[]):Promise<void>; providerAuthorize(user:string,request:string,image:string):Promise<void>} {
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(verifiedUser)) throw new Error('image_unavailable');
  function actor(user:string){if(user!==verifiedUser) throw new Error('image_unavailable');}
  async function call(client:RpcClient,name:string,args:Record<string,unknown>):Promise<any>{const r=await client.rpc(name,args);if(r.error || r.data==null) throw new Error('image_unavailable');return r.data;}
  return {
    async bind(user,request,images){actor(user);if(await call(serverClient,'furgo_ai_bind_images',{p_user:verifiedUser,p_request:request,p_images:images})!==true) throw new Error('image_unavailable');},
    async providerAuthorize(user,request,image){actor(user);if(await call(serverClient,'furgo_ai_image_provider_authorize',{p_user:verifiedUser,p_request:request,p_image:image})!==true) throw new Error('image_unavailable');},
    async preflight(user,request){actor(user);if(await call(userClient,'furgo_ai_image_preflight',{p_request:request})!==true) throw new Error('image_unavailable');},
    async register(user,request,id,bytes){actor(user);return await call(serverClient,'furgo_ai_image_register',{p_user:verifiedUser,p_request:request,p_id:id,p_bytes:bytes});},
    async authorize(user,id,action){actor(user);if(!['finalize','view','delete'].includes(action)) throw new Error('image_unavailable');return await call(serverClient,'furgo_ai_image_authorize',{p_user:verifiedUser,p_image:id,p_action:action});},
    async prepare(user,id,path,digest){actor(user);return await call(serverClient,'furgo_ai_image_writer_prepare',{p_user:verifiedUser,p_id:id,p_path:path,p_sha256:digest});},
    async dispatch(user,writer,nonce){actor(user);return await call(serverClient,'furgo_ai_image_writer_dispatch',{p_user:verifiedUser,p_writer:writer,p_nonce:nonce});},
    async receipt(p){await call(serverClient,'furgo_ai_image_terminal_receipt',{p_writer:p.writer,p_attempt:p.attempt,p_nonce:p.nonce,p_token:p.token,p_verifier:p.verifier,p_receipt:p.receipt,p_object:p.object,p_version:p.version,p_status:p.status,p_signature:p.signature});},
    async outcome(id,path,state){await call(serverClient,'furgo_ai_image_upload_outcome',{p_id:id,p_path:path,p_outcome:state});},
    async claim(path,id){return await call(serverClient,'furgo_ai_image_cleanup_claim',{p_path:path,p_id:id});},
    async acknowledge(path,id,token,generation){await call(serverClient,'furgo_ai_image_cleanup_ack',{p_path:path,p_id:id,p_token:token,p_generation:generation});},
  };
}
