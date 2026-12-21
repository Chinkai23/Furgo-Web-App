// Test-only real HTTP fault proxy; its upstream writes are single raw http.request calls.
const http=require('node:http'),fs=require('node:fs'),crypto=require('node:crypto'),{Client}=require('/app/node_modules/pg');
let s='';process.stdin.on('data',v=>s+=v);process.stdin.on('end',async()=>{
 const x=JSON.parse(s),pg=new Client({connectionString:process.env.DATABASE_URL});await pg.connect();
 const fd=fs.openSync('/tmp/wp068b2_transport_journal.jsonl','a'),events=[],counts={};
 const log=(kind,data={})=>{const e={kind,at:new Date().toISOString(),...data};events.push(e);fs.writeSync(fd,JSON.stringify(e)+'\n');fs.fsyncSync(fd)};
 const server=http.createServer(async(q,r)=>{
  if(q.headers.authorization!=='Bearer '+x.token){r.writeHead(401).end();return}
  if(q.url==='/counts'){r.setHeader('Content-Type','application/json');r.end(JSON.stringify({counts,events}));return}
  if(q.url==='/shutdown'){r.end('closed');server.close(async()=>{await pg.end();fs.closeSync(fd)});return}
  const m=q.url.match(/^\/(success|drop|redirect|failure|reset)\/storage\/v1(\/object\/furgo-ai-images\/.+)$/);
  if(!m||q.method!=='POST'){r.writeHead(404).end();return}
  const mode=m[1],path=m[2],key=decodeURIComponent(path.split('/object/furgo-ai-images/')[1]);counts[mode]??={incoming:0,upstream:0};counts[mode].incoming++;
  const chunks=[];for await(const chunk of q)chunks.push(chunk);const body=Buffer.concat(chunks),digest=crypto.createHash('sha256').update(body).digest('hex'),op=crypto.randomUUID();
  const records=await pg.query('select w.id,w.sha256,w.bytes,d.token from furgo_ai.image_writers w join furgo_ai.image_writer_dispatches d on d.writer_id=w.id where w.object_path=$1',[key]);
  if(records.rows.length!==1||records.rows[0].sha256!==digest||Number(records.rows[0].bytes)!==body.length){log('untracked_or_mismatched_request_blocked',{mode,key});r.writeHead(500).end();return}
  log('actual_edge_request_received',{mode,op,key,writer:records.rows[0].id,dispatch:records.rows[0].token,bytes:body.length,sha256:digest});
  if(mode==='redirect'){r.writeHead(307,{Location:'http://127.0.0.1:5000'+path}).end();log('actual_redirect_returned',{mode,op,status:307});return}
  if(mode==='failure'){r.writeHead(503).end('controlled upstream unavailable');log('actual_error_returned',{mode,op,status:503});return}
  if(mode==='reset'){q.socket.destroy();log('connection_reset_after_request_received',{mode,op});return}
  counts[mode].upstream++;log('durable_upstream_dispatch',{mode,op,path});
  const upstream=http.request({host:'127.0.0.1',port:5000,path,method:'POST',headers:{Authorization:'Bearer '+x.token,'Content-Type':'image/jpeg','Content-Length':body.length,'x-upsert':'false'}},u=>{const data=[];u.on('data',v=>data.push(v));u.on('end',()=>{const result=Buffer.concat(data).toString();log('actual_storage_response_received',{mode,op,status:u.statusCode,body:result});if(mode==='drop'){q.socket.destroy();log('actual_response_dropped_after_storage_completion',{mode,op});return}r.writeHead(u.statusCode,{'Content-Type':'application/json'}).end(result)})});upstream.on('error',e=>{log('upstream_network_error',{mode,op,error:e.message});r.writeHead(502).end()});upstream.end(body);
 });server.listen(5100,'127.0.0.1',()=>console.log('READY actual HTTP fault proxy'));
});
