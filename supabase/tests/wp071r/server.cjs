const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync,spawn}=require('node:child_process');
const root=path.resolve(__dirname,'../../..');
const env=JSON.parse(fs.readFileSync('/tmp/furgo-wp071r/local-env.json'));
const ports=JSON.parse(execFileSync('docker',['inspect','--format','{{json .NetworkSettings.Ports}}','furgo-wp071r-db'],{encoding:'utf8'}));
const base64=s=>Buffer.from(s).toString('base64url');
const h=base64(JSON.stringify({alg:'HS256',typ:'JWT'})),p=base64(JSON.stringify({role:'anon',exp:Math.floor(Date.now()/1000)+7200}));
const anon=h+'.'+p+'.'+crypto.createHmac('sha256',env.GOTRUE_JWT_SECRET).update(h+'.'+p).digest('base64url');
const sdk=path.join(root,'supabase/tests/wp043b/node_modules/@supabase/supabase-js/dist/umd/supabase.js');
const fixture=`<meta name="viewport" content="width=device-width, initial-scale=1"><script src="/__sdk.js"></script><link rel="stylesheet" href="/styles.css"><div id="app"></div><script type="module">
import {supabase} from '/js/supabase.js';
import {petAssistantPage,setupPetAssistant} from '/js/pages/pet-assistant.js';
import {aiNutritionistPage,setupAiNutritionist} from '/js/pages/ai-nutritionist.js';
const service=new URLSearchParams(location.search).get('service')||'pet_assistant';
window.fixture={supabase,service};
const {data}=await supabase.auth.getUser();
if(data.user){sessionStorage.setItem('furgo-demo-user-profile',JSON.stringify({id:data.user.id}));localStorage.setItem('furgo-demo-pet-profiles-user-'+data.user.id,JSON.stringify([{id:'94000000-0000-4000-8000-000000000001',name:'Milo'}]));document.querySelector('#app').innerHTML=service==='pet_assistant'?petAssistantPage('94000000-0000-4000-8000-000000000001'):aiNutritionistPage();service==='pet_assistant'?setupPetAssistant(supabase):setupAiNutritionist(supabase);}
</script>`;
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost'), pathname=url.pathname;
 const prefix=pathname.startsWith('/auth/v1/')?'/auth/v1/':pathname.startsWith('/rest/v1/')?'/rest/v1/':null;
 if(prefix){
  const port=prefix==='/auth/v1/'?9999:3000;
  const chunks=[];req.on('data',c=>chunks.push(c));req.on('end',()=>{
   const body=Buffer.concat(chunks),headers=Object.entries(req.headers).filter(([k])=>!['host','connection','content-length','accept-encoding'].includes(k));
   headers.push(['host','127.0.0.1'],['connection','close'],['content-length',body.length]);
   const raw=Buffer.concat([Buffer.from(req.method+' /'+req.url.slice(prefix.length)+' HTTP/1.0\r\n'+headers.map(([k,v])=>k+': '+v+'\r\n').join('')+'\r\n'),body]);
   const child=spawn('docker',['exec','-i','furgo-wp071r-db','bash','-c',`exec 3<>/dev/tcp/127.0.0.1/${port}; cat >&3; cat <&3`]);
   const socket=res.socket;child.stdout.pipe(socket,{end:false});child.stderr.resume();child.on('close',()=>socket.end());child.on('error',()=>socket.destroy());child.stdin.end(raw);
  });return;
 }
 if(pathname.startsWith('/functions/')){res.writeHead(503);return res.end('No provider transport in WP071R QA');}
 if(pathname==='/__sdk.js'){res.setHeader('Content-Type','application/javascript');return res.end(fs.readFileSync(sdk));}
 if(pathname==='/__login'){res.setHeader('Content-Type','text/html');return res.end('<script src="/__sdk.js"></script>Local isolated login');}
 if(pathname==='/fixture'){res.setHeader('Content-Type','text/html');return res.end(fixture);}
 if(pathname==='/js/supabase.js'){res.setHeader('Content-Type','application/javascript');return res.end('export const supabase=window.supabase.createClient(location.origin,'+JSON.stringify(anon)+',{auth:{persistSession:true,autoRefreshToken:true}}); export function toMalaysianE164(){throw Error("Unused QA helper");}');}
 const f=path.resolve(root,'.'+decodeURIComponent(pathname));
 if(!f.startsWith(root+path.sep)||pathname.startsWith('/supabase/')||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end();}
 res.setHeader('Content-Type',f.endsWith('.js')?'application/javascript':f.endsWith('.css')?'text/css':f.endsWith('.png')?'image/png':'application/octet-stream');res.end(fs.readFileSync(f));
});server.listen(0,'127.0.0.1',()=>{fs.writeFileSync('/tmp/furgo-wp071r/url','http://127.0.0.1:'+server.address().port);console.log('Local connected UI server ready');});
