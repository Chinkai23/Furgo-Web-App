// Isolated loopback adapter: real app and SDK, unmodified Auth/PostgREST responses.
const fs=require('fs'),http=require('http'),path=require('path'),{execFileSync,spawn}=require('child_process'),crypto=require('crypto');
const root=process.env.FURGO_SOURCE_ROOT||'/Users/CKdesign/.codex/worktrees/furgo-ai/Furgo Web App',dir='/tmp/furgo-wp082b';
const env=JSON.parse(fs.readFileSync(dir+'/local-env.json'));
const bridge=spawn('docker',['exec','-i','furgo-wp082b-gateway','node','/qa/bridge.cjs']);let buffered='';const pending=new Map();bridge.stderr.resume();
bridge.stdout.on('data',chunk=>{buffered+=chunk;let at;while((at=buffered.indexOf('\n'))>=0){const q=JSON.parse(buffered.slice(0,at));buffered=buffered.slice(at+1);const res=pending.get(q.id);if(!res)continue;if(q.type==='head')res.writeHead(q.status,{...q.headers,'cache-control':'no-store'});if(q.type==='chunk')res.write(Buffer.from(q.data,'base64'));if(q.type==='end'){res.end();pending.delete(q.id);}if(q.type==='error'){res.writeHead(502);res.end();pending.delete(q.id);}}});
const head=Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url'),payload=Buffer.from(JSON.stringify({role:'anon',exp:Math.floor(Date.now()/1000)+28800})).toString('base64url');
const anon=head+'.'+payload+'.'+crypto.createHmac('sha256',env.GOTRUE_JWT_SECRET).update(head+'.'+payload).digest('base64url');
const sdk=root+'/supabase/tests/wp043b/node_modules/@supabase/supabase-js/dist/umd/supabase.js';
const server=http.createServer((req,res)=>{
 const pathname=new URL(req.url,'http://localhost').pathname;
 res.setHeader('Cache-Control','no-store');
 const prefix=pathname.startsWith('/auth/v1/')?'/auth/v1/':pathname.startsWith('/rest/v1/')?'/rest/v1/':null;
 if(prefix){const chunks=[];req.on('data',b=>chunks.push(b));req.on('end',()=>{const id=crypto.randomUUID(),headers={...req.headers,host:'127.0.0.1'};delete headers.connection;delete headers['accept-encoding'];pending.set(id,res);bridge.stdin.write(JSON.stringify({id,path:req.url,method:req.method,headers,body:Buffer.concat(chunks).toString('base64')})+'\n');});return;}
 if(pathname.startsWith('/functions/')||pathname.startsWith('/storage/')){res.writeHead(503);res.end('No provider or Storage operations in WP082B');return;}
 if(pathname==='/__sdk.js'){res.setHeader('Content-Type','text/javascript');res.end(fs.readFileSync(sdk));return;}
 if(pathname==='/js/supabase.js'){res.setHeader('Content-Type','text/javascript');let source=fs.readFileSync(root+'/js/supabase.js','utf8');source=source.replace("import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';",'const createClient=window.supabase.createClient;').replace(/const SUPABASE_URL = .*;/,'const SUPABASE_URL = location.origin;').replace(/const SUPABASE_PUBLISHABLE_KEY = .*;/,'const SUPABASE_PUBLISHABLE_KEY = '+JSON.stringify(anon)+';');res.end(source);return;}
 const file=path.resolve(root,'.'+decodeURIComponent(pathname==='/'?'/index.html':pathname));
 if(!file.startsWith(root+path.sep)||pathname.startsWith('/supabase/')||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
 let data=fs.readFileSync(file);if(file.endsWith('/index.html'))data=Buffer.from(data.toString().replace('<head>','<head><script src="/__sdk.js"></script>'));
 res.setHeader('Content-Type',file.endsWith('.html')?'text/html':/\.m?js$/.test(file)?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.png')?'image/png':'application/octet-stream');res.end(data);
});server.listen(18884,'127.0.0.1',()=>console.log('Connected WP082B Admin Portal ready on loopback :18884'));
