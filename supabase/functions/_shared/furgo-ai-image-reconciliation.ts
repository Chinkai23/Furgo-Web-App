// Server-only. Continuations contain private paths/cursors: never return them to customers or staff.
// A traversal is advisory and never a consistent snapshot or authority for remediation.
export type Category='valid_active'|'known_cleanup'|'missing_settled'|'unresolved_writer'|'unknown_provenance'|'size_mismatch'|'incomplete';
type RecordRow={path:string;attachment:null|{id:string;state:string;reserved_bytes:number;expires_at:string};attempt:null|{id:string;state:string};cleanup:null|{id:string;reserved_bytes:number;confirmed:boolean}};
type ByteObservation={id:string;present:boolean;size:number|null;unknown:boolean};
type Cursor={phase:'storage'|'database'|'done';cursor:string|null};
type StorageRow={name:string;metadata?:{size?:number}};
type Listing={objects:StorageRow[];folders:unknown[];hasNext:boolean;nextCursor?:string};
type Deps={list:(cursor:string|null,limit:number,signal:AbortSignal)=>Promise<Listing>;read:(paths:string[]|null,after:string|null,limit:number,signal:AbortSignal)=>Promise<RecordRow[]>;info:(path:string,signal:AbortSignal)=>Promise<{present:boolean;size?:number}>};
function category(r:RecordRow|undefined,present:boolean,size?:number):Category|null{
 if(!r) return present?'unknown_provenance':null;
 const a=r.attachment,t=r.attempt,q=r.cleanup;
 if(t && t.state!=='settled') return 'unresolved_writer';
 if(!t || (a&&a.id!==t.id) || (q&&q.id!==t.id)) return 'incomplete';
 if(q&&a&&(a.state==='ready'||a.state==='pending')) return 'incomplete';
 const reserved=q&&!q.confirmed?q.reserved_bytes:a&&a.state!=='deleted'&&a.state!=='expired'?a.reserved_bytes:0;
 if(q&&!q.confirmed&&a&&q.reserved_bytes!==a.reserved_bytes) return 'size_mismatch';
 if(present && reserved>0 && (!Number.isSafeInteger(size)||size!==reserved)) return 'size_mismatch';
 if(!present && reserved>0) return 'missing_settled';
 if(!present) return null;
 if(q&&!q.confirmed) return 'known_cleanup';
 if(a&&a.state==='ready'&&reserved>0) return Number.isFinite(Date.parse(a.expires_at))&&Date.parse(a.expires_at)>Date.now()?'valid_active':'incomplete';
 return 'incomplete';
}
async function anomalyId(secret:string,path:string):Promise<string>{const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',k,new TextEncoder().encode(path))),b=>b.toString(16).padStart(2,'0')).join('');}
export async function scanReconciliationPage(deps:Deps,secret:string,continuation:Cursor={phase:'storage',cursor:null},limit=50,maxMs=10000){
 if(secret.length<32||!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(maxMs)||maxMs<100||maxMs>30000||!['storage','database','done'].includes(continuation.phase))throw Error('invalid_scan_request');
 const counts:Record<Category,number>={valid_active:0,known_cleanup:0,missing_settled:0,unresolved_writer:0,unknown_provenance:0,size_mismatch:0,incomplete:0};
 const storageObservations:ByteObservation[]=[];
 const observe=async(path:string,present:boolean,size:number|undefined,unknown:boolean)=>{storageObservations.push({id:await anomalyId(secret,path),present,size:present&&Number.isSafeInteger(size)&&size!>=0?size!:null,unknown})};
 const findings:{id:string;category:Category}[]=[];let next=continuation;const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),maxMs);
 try{
  const deadline=<T>(p:Promise<T>):Promise<T>=>new Promise<T>((resolve,reject)=>{const signal=controller.signal;const abort=()=>reject(Error('deadline'));if(signal.aborted){reject(Error('deadline'));return}signal.addEventListener('abort',abort,{once:true});p.then(v=>{signal.removeEventListener('abort',abort);resolve(v)},e=>{signal.removeEventListener('abort',abort);reject(e)})});
  const add=async(path:string,c:Category|null)=>{if(c){counts[c]++;findings.push({id:await anomalyId(secret,path),category:c})}};
  if(continuation.phase==='storage'){
   const page=await deadline(deps.list(continuation.cursor,limit,controller.signal));if(!Array.isArray(page.objects)||!Array.isArray(page.folders)||page.folders.length||typeof page.hasNext!=='boolean'||page.objects.length>limit||(page.hasNext&&(!page.nextCursor||page.nextCursor===continuation.cursor)))throw Error('ambiguous_listing');
   const paths=page.objects.map(x=>x.name);if(paths.some(x=>typeof x!=='string'||!x)||new Set(paths).size!==paths.length)throw Error('ambiguous_listing');
   const rows=paths.length?await deadline(deps.read(paths,null,limit,controller.signal)):[];const byPath=new Map(rows.map(r=>[r.path,r]));if(byPath.size!==rows.length||rows.some(r=>!paths.includes(r.path)))throw Error('ambiguous_database');
   for(const x of page.objects){await observe(x.name,true,x.metadata?.size,!byPath.has(x.name));await add(x.name,category(byPath.get(x.name),true,x.metadata?.size))}
   next=page.hasNext?{phase:'storage',cursor:page.nextCursor!}:{phase:'database',cursor:null};
  }else if(continuation.phase==='database'){
   const rows=await deadline(deps.read(null,continuation.cursor,limit,controller.signal));if(!Array.isArray(rows)||rows.length>limit||new Set(rows.map(r=>r.path)).size!==rows.length)throw Error('ambiguous_database');
   for(const row of rows){const obs=await deadline(deps.info(row.path,controller.signal));await observe(row.path,obs.present,obs.size,false);if(!obs.present)await add(row.path,category(row,false));}
   next=rows.length===limit?{phase:'database',cursor:rows[rows.length-1].path}:{phase:'done',cursor:null};
  }
  if(controller.signal.aborted)throw Error('deadline');
  return {status:counts.incomplete?'incomplete' as const:'advisory' as const,counts,findings,storageObservations,continuation:next,traversalComplete:next.phase==='done',consistentSnapshot:false,verifiedAvailableCapacity:null,revalidationRequired:true};
 }catch{counts.incomplete++;return {status:'incomplete' as const,counts,findings:[],storageObservations:[] as ByteObservation[],continuation,traversalComplete:false,consistentSnapshot:false,verifiedAvailableCapacity:null,revalidationRequired:true};}finally{clearTimeout(timer)}
}
// Construct only in a trusted worker; do not expose this adapter or its continuation to clients.
export function reconciliationTransport(baseUrl:string,serviceKey:string,fetcher:typeof fetch=fetch):Deps{
 if(!baseUrl||!serviceKey)throw Error('invalid_scan_request');const root=baseUrl.replace(/\/$/,'');const headers={Authorization:'Bearer '+serviceKey,apikey:serviceKey,'Content-Type':'application/json'};
 async function request(path:string,body:unknown,signal:AbortSignal){const r=await fetcher(root+path,{method:'POST',headers,body:JSON.stringify(body),signal});if(!r.ok)throw Error('scan_unavailable');return await r.json();}
 return {
  list:(cursor,limit,signal)=>request('/storage/v1/object/list-v2/furgo-ai-images',{limit,with_delimiter:false,...(cursor?{cursor}:{})},signal),
  read:(paths,after,limit,signal)=>request('/rest/v1/rpc/furgo_ai_reconciliation_read',{p_paths:paths,p_after:after,p_limit:limit},signal),
  async info(path,signal){const r=await fetcher(root+'/storage/v1/object/info/furgo-ai-images/'+path.split('/').map(encodeURIComponent).join('/'),{headers,signal});if(r.status===404||r.status===400){const x=await r.json().catch(()=>null);if(String(x?.statusCode)==='404'&&x?.code==='NoSuchKey')return {present:false};throw Error('scan_unavailable')}if(!r.ok)throw Error('scan_unavailable');const x=await r.json();return {present:true,size:x.size};}
 };
}
// Only this projection is suitable for future monitoring; continuation remains server-side.
export function sanitizedReconciliationSummary(page:Awaited<ReturnType<typeof scanReconciliationPage>>){
 const {continuation: _privateContinuation,...summary}=page;
 return summary;
}
// Deduplicate opaque identities across pages/retries. Conflicting observations are never counted as clean.
export function aggregateReconciliationPages(pages:Awaited<ReturnType<typeof scanReconciliationPage>>[]){
 if(!Array.isArray(pages)||pages.length>100)throw Error('invalid_scan_request');
 const categories:Category[]=['valid_active','known_cleanup','missing_settled','unresolved_writer','unknown_provenance','size_mismatch','incomplete'];
 const counts=Object.fromEntries(categories.map(c=>[c,0])) as Record<Category,number>;
 const byId=new Map<string,Category>();let duplicates=0,conflicts=0,failed=false,total=0;
 for(const page of pages){if(page.status==='incomplete')failed=true;for(const finding of page.findings){if(++total>10000)throw Error('invalid_scan_request');const old=byId.get(finding.id);if(old){duplicates++;if(old!==finding.category&&old!=='incomplete'){byId.set(finding.id,'incomplete');conflicts++;}}else byId.set(finding.id,finding.category)}}
 for(const value of byId.values())counts[value]++;
 // Distinct opaque identities, never sum duplicate observations or certify physical usage.
 const observed=new Map<string,ByteObservation>();const conflicting=new Set<string>();
 for(const page of pages)for(const o of page.storageObservations??[]){const old=observed.get(o.id);if(old&&(old.present!==o.present||old.size!==o.size||old.unknown!==o.unknown))conflicting.add(o.id);else observed.set(o.id,o)}
 let observedObjectBytes=0,unknownProvenanceObjectBytes=0,unknownSizeCount=0,observedObjectCount=0;
 for(const [id,o] of observed){if(conflicting.has(id)||!o.present)continue;observedObjectCount++;if(o.size===null){unknownSizeCount++;continue}observedObjectBytes+=o.size;if(o.unknown)unknownProvenanceObjectBytes+=o.size}
 const unsafeByteTotals=!Number.isSafeInteger(observedObjectBytes)||!Number.isSafeInteger(unknownProvenanceObjectBytes);
 const storage={advisory:true,observedObjectBytes:unsafeByteTotals?null:observedObjectBytes,unknownProvenanceObjectBytes:unsafeByteTotals?null:unknownProvenanceObjectBytes,observedObjectCount,unknownSizeCount,conflictingObservationCount:conflicting.size,unsafeByteTotals,physicalUsageCertified:false};
 const last=pages.at(-1);return {storage,status:failed||conflicts||conflicting.size||counts.incomplete||unknownSizeCount||unsafeByteTotals||!last?.traversalComplete?'incomplete' as const:'advisory' as const,counts,duplicates,conflicts,traversalComplete:!!last?.traversalComplete,consistentSnapshot:false,verifiedAvailableCapacity:null,revalidationRequired:true};
}
