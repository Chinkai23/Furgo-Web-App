// Isolated localhost UI test runner;built-in Node APIs only. Never connects to a user browser.
import{spawn}from'node:child_process';import{mkdtemp,readFile,writeFile,mkdir}from'node:fs/promises';import{tmpdir}from'node:os';import path from'node:path';
const profile=await mkdtemp(path.join(tmpdir(),'furgo-wp12-render-'));
const chrome=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new','--remote-debugging-address=127.0.0.1','--remote-debugging-port=0','--user-data-dir='+profile,'--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-component-update','--disable-default-apps','--disable-sync','--disable-extensions','about:blank'],{stdio:['ignore','ignore','ignore']});
let ws;const pending=new Map();let next=1;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
try{
 let port;for(let i=0;i<100;i++){try{port=(await readFile(path.join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0];break;}catch{await pause(50);}}if(!port)throw Error('Isolated Chrome unavailable');
 const targets=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();const target=targets.find(x=>x.type==='page');ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true});});
 ws.addEventListener('message',event=>{const x=JSON.parse(event.data);if(x.id){const p=pending.get(x.id);pending.delete(x.id);x.error?p?.reject(Error(x.error.message)):p?.resolve(x.result);}});
 const call=(method,params={})=>new Promise((resolve,reject)=>{const id=next++;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
 const evaluate=async expression=>(await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})).result.value;
 await call('Page.enable');await call('Runtime.enable');
 const results=[];const popupOnly=process.argv.includes('--popup-only');const allScenarios=[
  {name:'small-mobile-header',width:320,height:740,lang:'en',preview:'header'},
  {name:'mobile-header',width:390,height:844,lang:'en',preview:'header',image:true},
  {name:'tablet-header',width:768,height:1024,lang:'en',preview:'header'},
  {name:'desktop-header',width:1440,height:900,lang:'en',preview:'header'},
  ...['en','zh','ms'].map(lang=>({name:'mobile-popup-'+lang,width:390,height:844,lang,preview:'popup',image:true})),
  ...['en','zh','ms'].map(lang=>({name:'confirmed-delete-'+lang,width:390,height:844,lang,preview:'checks'})),
  {name:'mobile-actions-zh',width:390,height:844,lang:'zh',preview:'actions',image:true}
 ];
 const scenarios=popupOnly?allScenarios.filter(x=>['popup','actions'].includes(x.preview)):allScenarios;
 await mkdir('supabase/tests/wp12/screenshots',{recursive:true});
 for(const s of scenarios){
  await call('Emulation.setDeviceMetricsOverride',{width:s.width,height:s.height,deviceScaleFactor:1,mobile:s.width<500});
  const url='http://127.0.0.1:19016/supabase/tests/wp12/fixture.html?lang='+s.lang+'&preview='+s.preview+'&case='+s.name;
  await call('Page.navigate',{url});let result;
  for(let i=0;i<200;i++){const raw=await evaluate('document.querySelector("#wp12-results")?.textContent');if(raw){result=JSON.parse(raw);break;}await pause(25);}
  if(!result)throw Error('No result for '+s.name);if(result.error||!result.passed)throw Error(s.name+':'+JSON.stringify(result));if(result.viewport.width!==s.width||result.viewport.height!==s.height)throw Error('Viewport mismatch');
  if(s.image){await evaluate('document.fonts.ready.then(()=>true)');const {data}=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await writeFile('supabase/tests/wp12/screenshots/'+s.name+'.png',Buffer.from(data,'base64'));}
  results.push({name:s.name,...result});console.log('PASS '+s.name);
 }
 const output={status:'PASS',scenarios:results.length,failed:0,providerCalls:0,hostedOperations:0,renderer:'Isolated headless Chrome;actual Pet Assistant/page/dialog modules;synthetic SDK;CSP connect-src none;no installed test dependencies',results};await writeFile('supabase/tests/wp12/'+(popupOnly?'BACKGROUND_RESULTS.json':'UI_RESULTS.json'),JSON.stringify(output,null,2)+'\n');console.log(JSON.stringify({scenarios:results.length,failed:0,providerCalls:0}));
}finally{ws?.close();chrome.kill('SIGTERM');}
