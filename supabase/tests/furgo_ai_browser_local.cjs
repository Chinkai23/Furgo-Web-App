// Browser-only frontend contract fixture. No hosted requests are permitted.
const http=require('node:http'), fs=require('node:fs'), path=require('node:path');
const {chromium}=require(process.env.FURGO_PLAYWRIGHT_PATH);
const root=process.cwd();
const stub=`export const supabase={auth:{getUser:async()=>({data:{user:{id:window.fixture.owner}}}),getSession:async()=>({data:{session:{user:{id:window.fixture.owner}}}})},
rpc:async(name)=>({data:name==='furgo_ai_wallet'?{energy:100}:[],error:null}),
functions:{invoke:async()=>({data:{},error:null})}};`;
const server=http.createServer((req,res)=>{
 const pathname=new URL(req.url,'http://localhost').pathname;
 if(pathname==='/fixture'){res.setHeader('Content-Type','text/html');return res.end('<div id="app"></div>');}
 if(pathname==='/js/supabase.js'){res.setHeader('Content-Type','application/javascript');return res.end(stub);}
 const file=path.resolve(root,'.'+decodeURIComponent(pathname));
 if(!file.startsWith(root+path.sep)){res.writeHead(403);return res.end();}
 fs.readFile(file,(err,data)=>{if(!err && pathname==='/js/pages/home.js') data=Buffer.from(data.toString().replace('return savePetAssistantPreferences({ selectedPetId });','return { selectedPetId };')); if(err){res.writeHead(404);res.end();return;}
 res.setHeader('Content-Type',file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':'application/octet-stream');res.end(data);});
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--no-sandbox']});
 try {
 const page=await browser.newPage();
 await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.goto('http://127.0.0.1:'+server.address().port+'/fixture');
 await page.evaluate(async()=>{
 sessionStorage.setItem('furgo-demo-user-profile',JSON.stringify({id:'customer-a'}));
 localStorage.setItem('furgo-demo-pet-profiles-user-customer-a',JSON.stringify([{id:'pet-a',name:'Milo'},{id:'pet-b',name:'Luna'}]));
 const pet=await import('/js/pages/pet-assistant.js'), nut=await import('/js/pages/ai-nutritionist.js');
 window.fixture={pet,nut,calls:0,owner:'customer-a'};
 window.fixture.client={auth:{getUser:async()=>({data:{user:{id:window.fixture.owner}}}),getSession:async()=>({data:{session:{user:{id:window.fixture.owner}}}})},
 rpc:async(name)=>({data:name==='furgo_ai_wallet'?{energy:100}:[],error:null}),
 functions:{invoke:async(_,{body})=>{
  if(body.action==='status') return {data:{state:'settled'},error:null};
  window.fixture.calls++;
  if(body.message==='Hello') return {data:{reply:'Hello',local:true},error:null};
  const events=[{type:'request',id:crypto.randomUUID(),conversationId:crypto.randomUUID()},{type:'text',text:'Synthetic '},{type:'text',text:'reply'},{type:'state',state:'completed'}];
  return {data:new Response(new ReadableStream({async start(c){for(const e of events){if(body.message==='Switch account' && e.type==='text') window.fixture.owner='customer-b';
   c.enqueue(new TextEncoder().encode('data: '+JSON.stringify(e)+'\n\n'));await new Promise(r=>setTimeout(r,50));}c.close();}}),{headers:{'Content-Type':'text/event-stream'}}),error:null};
 }}};
 });
 for(const service of ['pet','nut']){
  await page.evaluate(service=>{const f=window.fixture;document.querySelector('#app').innerHTML=service==='pet'?f.pet.petAssistantPage('pet-a'):f.nut.aiNutritionistPage(); if(service==='pet')f.pet.setupPetAssistant(f.client);else f.nut.setupAiNutritionist(f.client);},service);
  for(const mode of ['instant','think']){
   await page.evaluate(()=>{
    window.fixture.sawStream=false;
    const observer=new MutationObserver(()=>{if(document.querySelector('#app').textContent.includes('Synthetic reply')){window.fixture.sawStream=true;observer.disconnect();}});
    observer.observe(document.querySelector('#app'),{childList:true,subtree:true,characterData:true});
   });
   await page.locator('[aria-label="AI mode"]').selectOption(mode);
   await page.locator('textarea').fill('Synthetic question');
   await page.locator('form button[type=submit]').click();
   await page.waitForFunction(()=>window.fixture.sawStream);
   await page.waitForFunction(()=>!document.querySelector('textarea').value);
  }
  await page.locator('textarea').fill('Hello');await page.locator('form button[type=submit]').click();
  await page.waitForFunction(()=>!document.querySelector('textarea').value || document.querySelector('[data-ai-nutritionist]'));
  console.log('PASS browser page',service,'instant, think and quick reply');
 }
 const calls=await page.evaluate(()=>window.fixture.calls); if(calls!==6) throw Error('Expected six submissions, got '+calls);
 console.log('Synthetic frontend submissions',calls);
 await page.evaluate(()=>{const f=window.fixture;document.querySelector('#app').innerHTML=f.pet.petAssistantPage('pet-a');f.pet.setupPetAssistant(f.client);});
 const beforeSwitch=await page.evaluate(()=>window.fixture.calls);
 await page.locator('textarea').fill('Synthetic slow question');
 await page.evaluate(()=>{const form=document.querySelector('form');form.requestSubmit();form.requestSubmit();});
 await page.locator('[data-pet-assistant-toggle]').click();
 await page.locator('[data-pet-assistant-option="pet-b"]').click();
 await page.waitForTimeout(500);
 const switched=await page.evaluate(()=>({calls:window.fixture.calls,pet:document.querySelector('[data-pet-assistant]').dataset.selectedPet,text:document.querySelector('[data-pet-assistant-messages]').textContent}));
 if(switched.calls!==beforeSwitch+1 || switched.pet!=='pet-b' || switched.text.includes('Synthetic reply')) throw Error('Pet switch or duplicate submission failed');
 console.log('PASS browser duplicate submission and pet switch');
 const isolated=await page.evaluate(async()=>{
  const {createAiClient}=await import('/js/furgo-ai-client.js'); const events=[];
  try {await createAiClient(window.fixture.client,'pet_assistant').send({petId:'pet-a',message:'Switch account'},e=>events.push(e.type));}
  catch {return {events,leaked:sessionStorage.getItem('furgo-ai-pending:customer-b:pet_assistant:pet-a')};}
  throw Error('Expected session change rejection');
 });
 if(isolated.events.includes('text') || isolated.leaked) throw Error('Session isolation failed');
 console.log('PASS browser session change blocks stale text and foreign cache writes');
 } finally {await browser.close();server.close();}
})().catch(e=>{console.error(e.message);server.close();process.exitCode=1;});
