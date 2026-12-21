const assert=require('node:assert/strict');
const {randomUUID,createHmac}=require('node:crypto');
const base='http://127.0.0.1:5000',bucket='furgo-ai-images',key=process.env.SERVICE_KEY,secret=process.env.AUTH_JWT_SECRET;
if(!key||!secret)throw Error('local Storage credentials unavailable');
const headers={Authorization:'Bearer '+key,apikey:key}, prefix='wp06a6r1-'+randomUUID()+'/', objects=['a/one.jpg','a/two.jpg','b/nested/three.jpg','b/nested/four.jpg','root.jpg'].map(x=>prefix+x),created=[];
const enc=p=>p.split('/').map(encodeURIComponent).join('/');
async function call(path,opts={}){const r=await fetch(base+path,opts),body=await r.text();return {status:r.status,body};}
async function list(prefix,cursor,authorization=headers){const response=await call('/object/list-v2/'+bucket,{method:'POST',headers:{...authorization,'content-type':'application/json'},body:JSON.stringify({prefix,limit:2,with_delimiter:false,...(cursor?{cursor}:{})})});console.log('LIST',JSON.stringify(response));return response;}
(async()=>{let failed=false;try{
 const health=await call('/status');console.log('HEALTH',health.status);assert.equal(health.status,200);
 for(const path of objects){const r=await call('/object/'+bucket+'/'+enc(path),{method:'POST',headers:{...headers,'content-type':'image/jpeg','x-upsert':'false'},body:Buffer.from('ffd8ffe000104a46494600010100000100010000ffd9','hex')});console.log('UPLOAD',path,r.status,r.body);assert.equal(r.status,200);created.push(path)}
 let cursor, names=[],pages=0,seen=new Set();do{const r=await list(prefix,cursor);assert.equal(r.status,200);const page=JSON.parse(r.body);assert.equal(page.folders.length,0);assert.ok(page.objects.length<=2);names.push(...page.objects.map(o=>o.name));pages++;if(page.hasNext){assert.ok(page.nextCursor);assert.ok(!seen.has(page.nextCursor));seen.add(page.nextCursor);cursor=page.nextCursor}else cursor=null;}while(cursor);
 console.log('PAGE COUNT',pages,'OBJECT COUNT',names.length);assert.ok(pages>=3);assert.deepEqual([...names].sort(),[...objects].sort());assert.equal(new Set(names).size,objects.length);
 const empty=await list(prefix+'missing/',null);assert.equal(empty.status,200);assert.deepEqual(JSON.parse(empty.body).objects,[]);assert.equal(JSON.parse(empty.body).hasNext,false);
 const b=x=>Buffer.from(JSON.stringify(x)).toString('base64url'), h=b({alg:'HS256',typ:'JWT'}),p=b({role:'anon',exp:Math.floor(Date.now()/1000)+300}),anon=h+'.'+p+'.'+createHmac('sha256',secret).update(h+'.'+p).digest('base64url');
 const noauth=await list(prefix,null,{});console.log('UNAUTHENTICATED STATUS',noauth.status);assert.notEqual(noauth.status,200);
 const anonResult=await list(prefix,null,{Authorization:'Bearer '+anon,apikey:anon});console.log('ANON STATUS',anonResult.status);if(anonResult.status===200){assert.deepEqual(JSON.parse(anonResult.body).objects,[]);assert.deepEqual(JSON.parse(anonResult.body).folders,[])}else assert.ok([400,401,403].includes(anonResult.status));
 const sign=await call('/object/sign/'+bucket+'/'+enc(objects[0]),{method:'POST',headers:{...headers,'content-type':'application/json'},body:JSON.stringify({expiresIn:300})});console.log('SIGN',sign.status,'[token withheld]');assert.equal(sign.status,200);const url=JSON.parse(sign.body).signedURL;assert.ok(url.startsWith('/object/sign/'+bucket+'/'));const result=await fetch(base+url);const data=Buffer.from(await result.arrayBuffer());console.log('SIGNED RETRIEVAL',result.status,'BYTES',data.length);assert.equal(result.status,200);assert.deepEqual(data,Buffer.from('ffd8ffe000104a46494600010100000100010000ffd9','hex'));
 console.log('PASS cursor pages, nested paths, terminal and unauthorized isolation');
 }catch(e){failed=true;console.error('FAIL',e.stack)}finally{
 if(created.length){try{const r=await call('/object/'+bucket,{method:'DELETE',headers:{...headers,'content-type':'application/json'},body:JSON.stringify({prefixes:created})});console.log('DELETE',r.status,r.body);assert.equal(r.status,200);const after=await list(prefix,null);assert.equal(after.status,200);assert.deepEqual(JSON.parse(after.body).objects,[]);console.log('CLEANUP VERIFIED',created.length)}catch(e){failed=true;console.error('CLEANUP FAILED retain fixture paths',created,e.stack)}}
 }
 if(failed)process.exitCode=1;
})();
