// Local protocol capability probe only; sends no image bytes and proves no race guarantees.
import {execFileSync} from 'node:child_process';
import {createHmac,randomUUID} from 'node:crypto';
const auth=JSON.parse(execFileSync('docker',['inspect','--format','{{json .Config.Env}}','furgo-b143-auth'],{encoding:'utf8'}));
const secret=auth.find(s=>s.startsWith('GOTRUE_JWT_SECRET=')).slice(18),b=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const h=b({alg:'HS256',typ:'JWT'}),p=b({role:'service_role',exp:Math.floor(Date.now()/1000)+600}),token=h+'.'+p+'.'+createHmac('sha256',secret).update(h+'.'+p).digest('base64url');
const input={token,path:'wp06a8a-session-probe/'+randomUUID()+'.jpg'};
const script=`let s='';process.stdin.on('data',v=>s+=v);process.stdin.on('end',async()=>{const x=JSON.parse(s),base='http://127.0.0.1:5000',headers={Authorization:'Bearer '+x.token,'Tus-Resumable':'1.0.0'};let location;
const events=[];const request=async(method,url,extra={})=>{const r=await fetch(url,{method,headers:{...headers,...extra},signal:AbortSignal.timeout(4000)});events.push({method,path:new URL(url).pathname,status:r.status,body:await r.text()});return r};
try{await request('OPTIONS',base+'/upload/resumable/');const m=Object.entries({bucketName:'furgo-ai-images',objectName:x.path,contentType:'image/jpeg',cacheControl:'3600'}).map(([k,v])=>k+' '+Buffer.from(v).toString('base64')).join(',');const r=await request('POST',base+'/upload/resumable/',{'Upload-Length':'22','Upload-Metadata':m,'Content-Length':'0'});location=r.headers.get('location');if(r.status===201&&location){const u=new URL(location,base);await request('DELETE',base+u.pathname);await request('HEAD',base+u.pathname);await request('PATCH',base+u.pathname,{'Upload-Offset':'0','Content-Type':'application/offset+octet-stream','Content-Length':'0'});}console.log(JSON.stringify({imageBytesSent:0,events}));}catch(e){console.log(JSON.stringify({error:e.message,sessionLocation:location,events}));process.exitCode=1}});`;
console.log(execFileSync('docker',['exec','-i','furgo-b143-storage','node','-e',script],{input:JSON.stringify(input),encoding:'utf8'}).trim());
