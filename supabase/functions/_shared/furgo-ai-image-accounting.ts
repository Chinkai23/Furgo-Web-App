// Server-only aggregate transport. Storage traversal and this MVCC observation are independent.
import { aggregateReconciliationPages } from './furgo-ai-image-reconciliation.ts';
const numericFields=['configuredLimitBytes','authoritativeReservedBytes','outstandingReservationBytes','activeAttachmentBytes','pendingUploadBytes','uncertainWriterBytes','cleanupPendingBytes','unclassifiedReservationBytes','releasedReservationBytes','releasedReservationCount','integrityErrorCount','accountingDiscrepancyBytes'] as const;
type Accounting=Record<typeof numericFields[number],number>&{contractVersion:1;observedAt:string;consistentDatabaseSnapshot:true;accountingVerified:boolean;imageAdmissionSafe:boolean;databaseAdmissionHeadroomBytes:number|null;verifiedPhysicalAvailableBytes:null};
export async function readImageAccounting(baseUrl:string,serviceKey:string,fetcher:typeof fetch=fetch):Promise<Accounting>{
 if(!baseUrl||!serviceKey)throw Error('accounting_unavailable');
 const r=await fetcher(baseUrl.replace(/\/$/,'')+'/rest/v1/rpc/furgo_ai_image_accounting',{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+serviceKey,apikey:serviceKey,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('accounting_unavailable');const x=await r.json();
 if(x.contractVersion!==1||x.consistentDatabaseSnapshot!==true||!Number.isFinite(Date.parse(x.observedAt))||numericFields.some(k=>!Number.isSafeInteger(x[k])||(k!=='accountingDiscrepancyBytes'&&x[k]<0))||typeof x.accountingVerified!=='boolean'||x.imageAdmissionSafe!==x.accountingVerified||x.verifiedPhysicalAvailableBytes!==null)throw Error('accounting_unavailable');
 const sum=x.activeAttachmentBytes+x.pendingUploadBytes+x.uncertainWriterBytes+x.cleanupPendingBytes+x.unclassifiedReservationBytes;
 if(sum!==x.outstandingReservationBytes||x.authoritativeReservedBytes-x.outstandingReservationBytes!==x.accountingDiscrepancyBytes||(x.accountingVerified&&(x.accountingDiscrepancyBytes!==0||x.integrityErrorCount!==0)))throw Error('accounting_unavailable');
 const headroom=x.accountingVerified?Math.max(x.configuredLimitBytes-x.authoritativeReservedBytes,0):null;
 if(x.databaseAdmissionHeadroomBytes!==headroom)throw Error('accounting_unavailable');
 // Explicit allowlist: neither unexpected RPC fields nor credentials reach monitoring.
 return {...Object.fromEntries(numericFields.map(k=>[k,x[k]])),contractVersion:1,observedAt:x.observedAt,consistentDatabaseSnapshot:true,accountingVerified:x.accountingVerified,imageAdmissionSafe:x.imageAdmissionSafe,databaseAdmissionHeadroomBytes:headroom,verifiedPhysicalAvailableBytes:null} as Accounting;
}
export async function imageAccountingMonitoring(read:()=>Promise<Accounting>,pages:Parameters<typeof aggregateReconciliationPages>[0]){
 let database:Accounting|null=null;try{database=await read()}catch{/* Unavailable is never an empty verified baseline. */}
 const storage=aggregateReconciliationPages(pages);
 return {status:!database||!database.accountingVerified||storage.status==='incomplete'?'incomplete' as const:'advisory' as const,database,storage,observationsShareSnapshot:false,verifiedPhysicalAvailableBytes:null,remediationAuthorized:false};
}
