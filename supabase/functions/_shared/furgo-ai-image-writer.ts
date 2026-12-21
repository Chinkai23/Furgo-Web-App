// Server-only single-dispatch verifier. Never export a generic receipt signing operation.
// HMAC authenticates this trusted observer, not Storage itself. No lost-response recovery.
export type WriterGrant={writer:string;attempt:string;nonce:string;path:string;bytes:number;sha256:string};
export type DispatchGrant=WriterGrant & {token:string};
export type TerminalReceipt={writer:string;attempt:string;nonce:string;token:string;verifier:string;receipt:string;object:string;version:string;status:number;signature:string};
export type WriterAuthority={
 prepare(user:string,id:string,path:string,digest:string):Promise<WriterGrant>;
 dispatch(user:string,writer:string,nonce:string):Promise<DispatchGrant>;
 receipt(proof:TerminalReceipt):Promise<void>;
};
export type PrivateImageWriter={write(user:string,id:string,path:string,bytes:Uint8Array):Promise<void>};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const hex=(b:ArrayBuffer)=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('');
export function durableImageWriter(baseUrl:string,serviceKey:string,verifier:{id:string;secret:string},authority:WriterAuthority,fetcher:typeof fetch=fetch):PrivateImageWriter{
 if(!baseUrl||!serviceKey||!uuid.test(verifier.id)||!/^[0-9a-f]{64}$/.test(verifier.secret))throw Error('writer_configuration_unavailable');
 const endpoint=baseUrl.replace(/\/$/,'')+'/storage/v1/object/furgo-ai-images/';
 const secret=Uint8Array.from(verifier.secret.match(/../g)!,v=>parseInt(v,16));
 return {async write(user,id,path,original){
  // Snapshot the bytes before hashing/authorization; callers cannot mutate the dispatched payload.
  const bytes=Uint8Array.from(original),digest=hex(await crypto.subtle.digest('SHA-256',bytes));
  const grant=await authority.prepare(user,id,path,digest);
  if(!uuid.test(grant.writer)||!uuid.test(grant.nonce)||grant.attempt!==id||grant.path!==path||grant.bytes!==bytes.length||grant.sha256!==digest)throw Error('writer_grant_invalid');
  const dispatched=await authority.dispatch(user,grant.writer,grant.nonce);
  for(const field of ['writer','attempt','nonce','path','bytes','sha256'] as const)if(dispatched[field]!==grant[field])throw Error('writer_grant_invalid');
  if(!uuid.test(dispatched.token))throw Error('writer_grant_invalid');
  // Exactly one fetch invocation. Never redirect, retry on failure, or redispatch after an RPC error.
  const response=await fetcher(endpoint+path.split('/').map(encodeURIComponent).join('/'),{method:'POST',redirect:'error',headers:{apikey:serviceKey,Authorization:'Bearer '+serviceKey,'Content-Type':'image/jpeg','x-upsert':'false'},body:bytes as unknown as BodyInit});
  const text=await response.text(); // Require complete original response, not just headers.
  if(response.redirected||![200,201].includes(response.status))throw Error('storage_write_uncertain');
  let body:{Key?:unknown;Id?:unknown;version?:unknown};try{body=JSON.parse(text)}catch{throw Error('storage_write_uncertain')}
  if(body.Key!=='furgo-ai-images/'+path||typeof body.Id!=='string'||!uuid.test(body.Id)||typeof body.version!=='string'||!uuid.test(body.version))throw Error('storage_write_uncertain');
  const receipt=crypto.randomUUID();
  const proof=['furgo-image-terminal-v1',verifier.id,grant.writer,id,path,grant.nonce,dispatched.token,digest,String(bytes.length),body.Id,body.version,String(response.status),receipt].join('\n');
  const key=await crypto.subtle.importKey('raw',secret,{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const signature=hex(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(proof)));
  await authority.receipt({writer:grant.writer,attempt:id,nonce:grant.nonce,token:dispatched.token,verifier:verifier.id,receipt,object:body.Id,version:body.version,status:response.status,signature});
 }};
}
