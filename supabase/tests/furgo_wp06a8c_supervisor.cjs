// Real child-process crash and recovery coordination; no fabricated Storage outcome.
const {fork}=require('node:child_process'),{Client}=require('/app/node_modules/pg'),fs=require('node:fs');
const {hashStringToInt}=require('/app/dist/internal/hashing');
let s='';process.stdin.on('data',v=>s+=v);process.stdin.on('end',async()=>{
 const x=JSON.parse(s),events=[],children=[],fd=fs.openSync('/tmp/wp068c_workers.jsonl','a');let holder,watch;
 const log=(kind,data={})=>{const e={kind,at:new Date().toISOString(),...data};events.push(e);fs.writeSync(fd,JSON.stringify(e)+'\n');fs.fsyncSync(fd)};
 async function until(fn,ms=18000){const end=Date.now()+ms;while(Date.now()<end){const v=await fn();if(v)return v;await new Promise(r=>setTimeout(r,15))}throw Error('Required actual barrier not observed')}
 function start(job){log('issued_worker',{mode:job.mode,id:job.id,path:job.path,crashPoint:job.crashPoint,transport:job.transport});const c=fork('/tmp/wp068c/furgo_wp06a8c_worker.mjs',[],{stdio:['pipe','pipe','pipe','ipc']});const state={c,messages:[],exit:null};children.push(state);c.on('message',m=>{state.messages.push(m);log('worker_event',m)});c.on('exit',(code,signal)=>{state.exit={code,signal};log('actual_worker_exit',{pid:c.pid,code,signal})});c.stderr.on('data',b=>log('worker_stderr',{text:b.toString().slice(0,1500)}));c.send(job);return state}
 async function info(){const r=await fetch('http://127.0.0.1:5000/object/info/furgo-ai-images/'+x.job.path,{headers:{Authorization:'Bearer '+x.job.token}});return {status:r.status,body:await r.text()}}
 try{
  if(x.action==='interrupt'){
   holder=new Client({connectionString:process.env.DATABASE_URL});watch=new Client({connectionString:process.env.DATABASE_URL});await holder.connect();await watch.connect();const hash=hashStringToInt('furgo-ai-images/'+x.job.path);await holder.query('select pg_advisory_lock($1::bigint)',[hash]);log('actual_completion_lock_held',{hash});const w=start(x.job);
   await until(async()=>{const r=await watch.query("select count(*)::int n from pg_locks where locktype='advisory' and objid=$1::oid and not granted",[hash]);return r.rows[0].n>0},3500);log('actual_storage_finalization_wait_observed',{hash});log('before_interruption_storage_info',await info());w.c.kill('SIGKILL');await until(()=>w.exit);await holder.query('select pg_advisory_unlock_all()');log('completion_lock_released_after_client_death');await until(async()=>{const r=await info();return r.status===200},4000);log('actual_late_storage_object',await info());
  }else if(x.action==='pair'){
   const all=[start({...x.job,mode:'recover',barrier:'claim'}),start({...x.job,mode:'recover',barrier:'claim'})];await until(()=>all.every(w=>w.messages.some(m=>m.kind==='barrier'&&m.stage==='claim_acquired')));log('both_real_claims_acquired_before_deletion');for(const w of all)w.c.send({command:'continue_cleanup'});await until(()=>all.every(w=>w.exit));
  }else{
   const w=start(x.job);
   if(x.action==='crash'){const stage=x.job.crashPoint==='receipt'?'durable_receipt':'settled_before_cleanup';await until(()=>w.messages.some(m=>m.kind==='barrier'&&m.stage===stage));log('crash_after_acknowledged_boundary',{stage});w.c.kill('SIGKILL')}
   await until(()=>w.exit);
  }
  console.log(JSON.stringify({ok:true,events}));
 }catch(e){log('supervisor_error',{error:e.stack});console.log(JSON.stringify({ok:false,events}));process.exitCode=1}
 finally{for(const w of children)if(!w.exit)w.c.kill('SIGKILL');if(holder){await holder.query('select pg_advisory_unlock_all()');await holder.end()}await watch?.end();fs.closeSync(fd)}
});
