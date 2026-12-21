// Test-only. Executed inside the existing isolated Storage container; never deploy.
const {Client}=require('/app/node_modules/pg');
const {spawn}=require('node:child_process');
const fs=require('node:fs/promises');
const path=require('node:path');
const {hashStringToInt}=require('/app/dist/internal/hashing');
const assert=require('node:assert/strict');
let input='';process.stdin.on('data',s=>input+=s);process.stdin.on('end',async()=>{
 const x=JSON.parse(input),events=[];const log=(kind,data={})=>{events.push({kind,at:new Date().toISOString(),...data})};
 const auth={Authorization:'Bearer '+x.token};let child,locker,observer;
 async function info(){const r=await fetch('http://127.0.0.1:5000/object/info/furgo-ai-images/'+x.path,{headers:auth});return {status:r.status,body:await r.json()}}
 async function until(fn,ms=2000){const end=Date.now()+ms;while(Date.now()<end){const v=await fn();if(v)return v;await new Promise(r=>setTimeout(r,20))}throw Error('observation barrier not reached')}
 async function staged(root){let total=0;for(const d of await fs.readdir(root,{withFileTypes:true}).catch(()=>[])){const p=path.join(root,d.name);if(d.isDirectory())total+=await staged(p);else if(d.name.endsWith('.tmp')&&p.includes(x.path.split('/')[0]))total+=(await fs.stat(p).catch(()=>({size:0}))).size}return total}
 const code=`const http=require('node:http');process.on('message',x=>{const q=http.request({host:'127.0.0.1',port:5000,path:'/object/furgo-ai-images/'+x.path,method:'POST',headers:{Authorization:'Bearer '+x.token,'Content-Type':'image/jpeg','Content-Length':x.mode==='partial'?1048576:22,'x-upsert':'false'}},r=>{let b='';r.on('data',s=>b+=s);r.on('end',()=>process.send({kind:'response',status:r.statusCode,body:b}))});q.on('error',e=>process.send({kind:'error',message:e.message}));const b=Buffer.from('ffd8ffe000104a46494600010100000100010000ffd9','hex');if(x.mode==='partial'){q.write(Buffer.alloc(65536,42));process.send({kind:'body_part_sent',bytes:65536})}else q.end(b,()=>process.send({kind:'body_sent',bytes:b.length}));setInterval(()=>{},1000)});`;
 try{
  assert.equal(process.env.STORAGE_BACKEND,'file');
  if(x.mode==='complete_disconnect'){
   locker=new Client({connectionString:process.env.DATABASE_URL});observer=new Client({connectionString:process.env.DATABASE_URL});await locker.connect();await observer.connect();
   const hash=hashStringToInt('furgo-ai-images/'+x.path);await locker.query('select pg_advisory_lock($1::bigint)',[hash]);log('completion_lock_held',{hash});
  }
  const messages=[];child=spawn(process.execPath,['-e',code],{stdio:['ignore','ignore','pipe','ipc']});child.on('message',m=>{messages.push(m);log('worker_event',m)});child.send(x);
  if(x.mode==='partial'){
   const bytes=await until(()=>staged(process.env.FILE_STORAGE_BACKEND_PATH),4000);log('actual_backend_partial_file_observed',{bytes});
  }else if(x.mode==='complete_disconnect'){
   const hash=hashStringToInt('furgo-ai-images/'+x.path);
   await until(async()=>{const r=await observer.query("select count(*)::int as n from pg_locks where locktype='advisory' and objid=$1::oid and not granted",[hash]);return r.rows[0].n>0},3000);
   log('actual_storage_completion_wait_observed');log('object_before_worker_kill',await info());
  }else{await until(()=>messages.find(m=>m.kind==='response'),4000);assert.equal(messages.find(m=>m.kind==='response').status,200);log('actual_success_received_before_settlement')}
  const closed=new Promise(r=>child.once('exit',(code,signal)=>r({code,signal})));child.kill('SIGKILL');log('worker_terminated',await closed);
  if(locker){await locker.query('select pg_advisory_unlock_all()');log('completion_lock_released')}
  if(x.mode==='partial'){await until(async()=>await staged(process.env.FILE_STORAGE_BACKEND_PATH)===0,4000);log('partial_file_no_longer_observed')}
  else await until(async()=>{const v=await info();return v.status===200&&v},4000);
  log('object_after_worker_termination',await info());
  log('client_termination_is_not_settlement_proof',{mode:x.mode});
  console.log(JSON.stringify({ok:true,events}));
 }catch(e){console.log(JSON.stringify({ok:false,error:e.stack,events}));process.exitCode=1}
 finally{if(child&&!child.killed)child.kill('SIGKILL');await locker?.end();await observer?.end()}
});
