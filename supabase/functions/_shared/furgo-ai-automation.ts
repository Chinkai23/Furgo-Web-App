// Trusted maintenance only. No provider generation, redispatch, timeout release or counter repair.
import {cleanupImage} from './furgo-ai-image-cleanup.ts';
import {scanReconciliationPage,aggregateReconciliationPages} from './furgo-ai-image-reconciliation.ts';
export type Rpc={rpc(name:string,args:Record<string,unknown>):PromiseLike<{data:any;error:any}>};
type ScanDeps=Parameters<typeof scanReconciliationPage>[0];
export type AutomationDeps={fx?:()=>Promise<unknown>;storage?:{remove(path:string):Promise<void>};scan?:ScanDeps;scannerSecret?:string;now?:()=>number;wallMs?:number};
const sumDecimal=(a:string,b:string)=>{const parse=(s:string)=>{const negative=s.startsWith('-'),[i,f='']=s.replace(/^-/, '').split('.');return BigInt(i+f.padEnd(32,'0'))*(negative?-1n:1n);};const n=parse(a)+parse(b),s=(n<0n?-n:n).toString().padStart(33,'0'),f=s.slice(-32).replace(/0+$/, '');return(n<0n?'-':'')+s.slice(0,-32)+(f?'.'+f:'');};
const jobs=['recovery','retention','storage','fx','budget','financial','estimates','technical'];
export async function runAutomation(client:Rpc,deps:AutomationDeps={}){
 const call=async(name:string,args:Record<string,unknown>)=>{const r=await client.rpc(name,args);if(r.error)throw Object.assign(Error('maintenance_unavailable'),{code:r.error.code});return r.data;};
 const now=deps.now||Date.now,start=now(),offset=Math.floor(start/60000)%jobs.length,ordered=[...jobs.slice(offset),...jobs.slice(0,offset)],results=[];
 for(const name of ordered){if(now()-start>(deps.wallMs||45000))break;let grant:any;try{grant=await call('furgo_ai_automation_claim',{p_job:name});}catch{results.push({job:name,status:'unavailable',code:'database_unavailable'});continue;}if(!grant)continue;
 let status='success',code='none',metrics:Record<string,number|boolean|null|string>={};let state=grant.state||{};
 const checkpoint=async(next:any=state)=>{await call('furgo_ai_automation_checkpoint',{p_job:name,p_token:grant.token,p_state:next});state=next;};
 try{
 if(['recovery','budget','technical','estimates'].includes(name)){
 metrics=await call('furgo_ai_automation_database',{p_job:name,p_token:grant.token});
 if(name==='recovery'&&(metrics.unresolvedStale||metrics.capturedFailures))code='unresolved_evidence';
 if(name==='technical'&&Number(metrics.deletedTechnicalLogs)>=1000){status='partial';code='technical_backlog';}
 if(name==='estimates'){if(metrics.sampleBoundExceeded){status='unavailable';code='bounded_scan_limit';}else if(!metrics.available)code='insufficient_samples';}
 }else if(name==='fx'){
 if(!deps.fx){status='unavailable';code='fx_network';}else{let body;try{body=await deps.fx();}catch{await call('furgo_ai_automation_fx_failure',{p_token:grant.token});throw Error('fx_network');}
 const ok=await call('furgo_ai_automation_fx',{p_token:grant.token,p_response:body});metrics={updated:ok===true};if(!ok){status='failed';code='invalid_fx';}}
 }else if(name==='retention'){
 let rows=await call('furgo_ai_automation_cleanup',{p_token:grant.token,p_after:state.after||null});if(!rows.length&&state.after){await checkpoint({after:null});rows=await call('furgo_ai_automation_cleanup',{p_token:grant.token,p_after:null});}metrics={processed:0,confirmed:0,retryPending:0};
 for(const row of rows){try{await checkpoint();if(!deps.storage)throw Error('storage_unavailable');await cleanupImage(row.id,row.path,
 async(path,id)=>call('furgo_ai_image_cleanup_claim',{p_path:path,p_id:id}),
 async path=>{await checkpoint();await deps.storage!.remove(path);},
 async(path,id,token,generation)=>{await checkpoint();await call('furgo_ai_image_cleanup_ack',{p_path:path,p_id:id,p_token:token,p_generation:generation});});metrics.confirmed=Number(metrics.confirmed)+1;
 }catch{metrics.retryPending=Number(metrics.retryPending)+1;}metrics.processed=Number(metrics.processed)+1;await checkpoint({after:row.path});}
 if(!rows.length)await checkpoint({after:null});
 if(rows.length===20||metrics.retryPending){status='partial';code='storage_unavailable';}
 }else if(name==='storage'){
 if(!deps.scan||!deps.scannerSecret){status='unavailable';code='storage_unavailable';}else{
 let pages=Array.isArray(state.pages)?state.pages:[],cursor=state.cursor||{phase:'storage',cursor:null};if(cursor.phase==='done'){pages=[];cursor={phase:'storage',cursor:null};}
 for(let i=0;i<2&&pages.length<100;i++){const page=await scanReconciliationPage(deps.scan,deps.scannerSecret,cursor,50,10000);pages.push(page);cursor=page.continuation;await checkpoint({pages,cursor});if(page.traversalComplete||page.status==='incomplete')break;}
 const report=aggregateReconciliationPages(pages);metrics={traversalComplete:report.traversalComplete,consistentPhysicalSnapshot:false,missingObjects:report.counts.missing_settled,unknownObjects:report.counts.unknown_provenance,sizeMismatches:report.counts.size_mismatch,unresolvedWriterObjects:report.counts.unresolved_writer,incompleteFindings:report.counts.incomplete,observedObjectBytes:report.storage.observedObjectBytes,unknownObjectBytes:report.storage.unknownProvenanceObjectBytes,conflictingObservations:report.storage.conflictingObservationCount,scanPages:pages.length};
 if(!report.traversalComplete||report.status==='incomplete'){status='partial';code='scan_incomplete';}else if(report.counts.missing_settled||report.counts.unknown_provenance||report.counts.size_mismatch)code='accounting_drift';
 if(pages.length>=100&&!report.traversalComplete)await checkpoint({pages:[],cursor:{phase:'storage',cursor:null}});
 const db=await call('furgo_ai_image_accounting',{});if(['configuredLimitBytes','authoritativeReservedBytes','outstandingReservationBytes','uncertainWriterBytes','accountingDiscrepancyBytes'].some(k=>!Number.isSafeInteger(db[k])))throw Error('accounting_unavailable');metrics.databaseAccountingVerified=db.accountingVerified;metrics.databaseDriftBytes=Number(db.accountingDiscrepancyBytes);if(!db.accountingVerified)code='accounting_drift';
 }}else if(name==='financial'){
 const report=await call('furgo_ai_automation_financial',{p_token:grant.token,p_after:state.after||null,p_limit:100});metrics={...report.metrics};for(const [key,value]of Object.entries(state.totals||{}))if(typeof metrics[key]==='number'&&typeof value==='number')metrics[key]=Number(metrics[key])+value;else if(typeof metrics[key]==='string'&&typeof value==='string')metrics[key]=sumDecimal(metrics[key]as string,value);await checkpoint({after:report.complete?null:report.cursor,totals:report.complete?{}:metrics});if(!report.complete)status='partial';if(metrics.exchangeMismatch||metrics.rewardMismatch||metrics.settlementMismatch||metrics.costMismatch||metrics.snapshotMissing)code='financial_mismatch';
 }
 }catch(e){status='failed';code=(e as any)?.code==='40001'?(name==='fx'?'fx_conflict':'lease_conflict'):(e as Error)?.message==='fx_network'?'fx_network':'worker_failure';}
 try{await call('furgo_ai_automation_complete',{p_job:name,p_token:grant.token,p_status:status,p_code:code,p_metrics:metrics});}catch{status='unavailable';code='database_unavailable';}
 results.push({job:name,status,code});
 }return results;
}
export async function fetchApprovedFx(fetcher:typeof fetch=fetch){
 const r=await fetcher('https://open.er-api.com/v6/latest/USD',{method:'GET',redirect:'error',signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('fx_network');const reader=r.body?.getReader();if(!reader)throw Error('invalid_fx');let size=0;const chunks:Uint8Array[]=[];try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>64000){await reader.cancel();throw Error('invalid_fx');}chunks.push(value);}}finally{reader.releaseLock();}const bytes=new Uint8Array(size);let at=0;for(const chunk of chunks){bytes.set(chunk,at);at+=chunk.length;}return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
