// WP07.1 isolated browser contract tests. All non-loopback traffic is blocked.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const {chromium} = require(process.env.FURGO_PLAYWRIGHT_PATH || 'playwright-core');
const root = path.resolve(__dirname, '../..');
const evidence = path.join(root, 'supabase/tests/wp071r-evidence/mock');
const stub = `export const supabase = {auth:{getUser:async()=>({data:{user:{id:'customer-a'}}}),getSession:async()=>({data:{session:{user:{id:'customer-a'}}}})},rpc:async()=>({data:[],error:null})};`;
const server = http.createServer((req,res)=>{
 const pathname = new URL(req.url, 'http://localhost').pathname;
 if(pathname === '/fixture') { res.setHeader('Content-Type','text/html'); return res.end('<meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/styles.css"><div id="app"></div>'); }
 if(pathname === '/js/supabase.js') {res.setHeader('Content-Type','application/javascript');return res.end(stub);}
 const file=path.resolve(root, '.'+decodeURIComponent(pathname));
 if(!file.startsWith(root+path.sep)) {res.writeHead(403);return res.end();}
 fs.readFile(file,(err,data)=>{ if(err){res.writeHead(404);res.end();return;} res.setHeader('Content-Type',file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':file.endsWith('.png')?'image/png':'application/octet-stream');res.end(data); });
});
(async()=>{
 fs.mkdirSync(evidence,{recursive:true}); await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--no-sandbox']});
 const results=[], errors=[];
 try {
 const page=await browser.newPage({viewport:{width:390,height:844}});
 page.on('pageerror', e=>errors.push(e.message));
 await page.route('**/*', r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.goto('http://127.0.0.1:'+server.address().port+'/fixture');
 await page.evaluate(async()=>{
  sessionStorage.setItem('furgo-demo-user-profile',JSON.stringify({id:'customer-a'}));
  localStorage.setItem('furgo-demo-pet-profiles-user-customer-a',JSON.stringify([{id:'pet-a',name:'Milo'},{id:'pet-b',name:'Luna'}]));
  const pet=await import('/js/pages/pet-assistant.js'), nut=await import('/js/pages/ai-nutritionist.js');
  window.fixture={pet,nut,energy:{pet_assistant:'12.99999999',nutritionist:'40.12345678'},consent:{pet_assistant:false,nutritionist:false},coins:5,claims:{},operations:{},calls:[],failure:null,version:'qa-v1',delay:50,providerCalls:0};
  const f=window.fixture; f.intent={}; f.modesAvailable=true; f.history={pet_assistant:[{role:'user',content:'Saved Pet Assistant question'}],nutritionist:[{role:'assistant',content:'Saved nutrition guidance'}]};
  f.client={rpc:async(name,args={})=>{
   f.calls.push({name,args}); await new Promise(r=>setTimeout(r,f.delay));
   const service=args.p_service;
   if(f.failure===name) return {error:{message:'Synthetic unavailable'}};
   if(name==='furgo_ai_customer_status') {
    if(f.failure==='furgo_ai_wallet')return {error:{message:'Unavailable'}};
    return {data:{service,energy:f.energy[service],coins:String(f.coins),consent:{valid:f.consent[service],version:f.version,disclosure:'QA ONLY — Messages and relevant pet data may be sent to the AI provider. AI can make mistakes. Withdraw in AI Settings.'},config_version:'3',modes:[{mode:'instant',display_name:'Instant',available:f.modesAvailable},{mode:'think',display_name:'Think',available:f.modesAvailable}],default_mode:null,can_generate:f.consent[service],can_exchange:f.consent[service],reward:{day:'2026-12-21',amount:'100',claimed:!!f.claims[service],first_claim:!!f.claims[service],claim_eligible:f.consent[service]&&!f.claims[service],welcome_eligible:!f.claims[service]},estimates:{available:false}}};
   }
   if(name==='furgo_ai_exchange_status')return {data:f.intent[service]||{state:'none'}};
   if(name==='furgo_ai_prepare_exchange'){
    if(f.intent[service])return {data:{...f.intent[service],created:false}};
    return {data:{...(f.intent[service]={state:'pending',operation:crypto.randomUUID(),coins_requested:args.p_coins}),created:true}};
   }
   if(name==='furgo_ai_submit_exchange'){
    const i=f.intent[service];if(i.state==='settled')return {data:i};
    const result=await f.client.rpc('furgo_ai_exchange',{p_service:service,p_coins:i.coins_requested,p_operation:i.operation});
    if(f.operations[i.operation])Object.assign(i,{state:'settled',result:f.operations[i.operation],wallet:f.operations[i.operation]});
    return result.error?result:{data:i};
   }
   if(name==='furgo_ai_ack_exchange'){delete f.intent[service];return {data:null};}
   if(name==='furgo_ai_conversations') return {data:[{id:service,pet_id:'pet-a'}]};
   if(name==='furgo_ai_history') return {data:f.history[args.p_conversation]};
   if(name==='furgo_ai_clear_chat') {f.history[args.p_conversation]=[];return {data:{}};}
   if(name==='furgo_ai_wallet') return {data:{service,energy:f.energy[service]}};
   if(name==='get_furgo_coin_energy_balance') return {data:{coin_balance:String(f.coins),energy_balance:'0'}};
   if(name==='furgo_ai_consent_status') return {data:{valid:f.consent[service],version:f.version,disclosure:'QA ONLY — Messages, relevant pet data and conversation context may be sent to the AI provider. AI can make mistakes. Withdraw consent in AI Settings.'}};
   if(name==='furgo_ai_set_consent') {
    if(args.p_grant && (args.p_version!==f.version || !args.p_explicit)) return {error:{message:'Explicit current consent required'}};
    f.consent[service]=args.p_grant;return {data:{valid:f.consent[service]}};
   }
   if(name==='furgo_ai_claim' || name==='furgo_ai_exchange') {
    if(!f.consent[service]) return {error:{message:'Financial access denied'}};
    if(f.operations[args.p_operation]) return {data:{...f.operations[args.p_operation],replayed:true}};
    if(name==='furgo_ai_claim') {
     if(f.claims[service]) return {error:{message:'Daily reward already claimed',code:'23505'}};
     f.claims[service]=true; f.energy[service]=(Number(f.energy[service])+100).toFixed(8);
    } else {
     if(f.coins<Number(args.p_coins)) return {error:{message:'Insufficient Coins',code:'22003'}};
     f.coins-=Number(args.p_coins);f.energy[service]=(Number(f.energy[service])+Number(args.p_coins)*100).toFixed(8);
    }
    const data={energy:f.energy[service],coins:String(f.coins)};f.operations[args.p_operation]=data;
    if(f.loseResponse){f.loseResponse=false;return {error:{message:'Connection lost'}};} return {data};
   }
   return {data:[]};
  },functions:{invoke:async()=>{f.providerCalls++;return {error:{message:'Must not be called'}};}}};
  f.mount=service=>{document.querySelector('#app').innerHTML=service==='pet_assistant'?pet.petAssistantPage('pet-a'):nut.aiNutritionistPage();service==='pet_assistant'?pet.setupPetAssistant(f.client):nut.setupAiNutritionist(f.client);};
 });
 const mount=async service=>{await page.evaluate(s=>window.fixture.mount(s),service);await page.waitForFunction(()=>!document.querySelector('.pet-assistant-energy-status').textContent.includes('Loading'));};
 const log=(name)=>{results.push(name);console.log('PASS',name);};
 for(const service of ['pet_assistant','nutritionist']) {
  await mount(service);
  assert.equal(await page.locator('.pet-assistant-energy-meter-copy strong').textContent(),service==='pet_assistant'?'12':'40');
  assert.equal(await page.locator('[type="submit"]').isDisabled(),true);
  await page.locator('[data-ai-consent]').waitFor();
  assert.equal(await page.locator('[data-ai-consent]').isChecked(),false);
  assert.equal(await page.locator('[data-ai-claim]').isDisabled(),true);
  assert.equal(await page.locator('dialog a').count(),2);
  await page.screenshot({path:path.join(evidence,service+'-welcome-mobile.png'),fullPage:true});
  await page.locator('[data-ai-consent]').check();
  await page.evaluate(()=>{const b=document.querySelector('[data-ai-claim]');b.click();b.click();});
  await page.waitForFunction(()=>!document.querySelector('dialog'));
  assert.equal(await page.locator('.furgo-ai-reward').isVisible(),false);
  assert.equal(await page.evaluate(s=>window.fixture.calls.filter(c=>c.name==='furgo_ai_claim'&&c.args.p_service===s).length,service),1);
  log(service+' welcome, explicit versioned consent, one reward and duplicate-click protection');
 }
 assert.equal(await page.evaluate(()=>window.fixture.energy.pet_assistant),'112.99999999');
 assert.equal(await page.evaluate(()=>window.fixture.energy.nutritionist),'140.12345678');
 log('independent wallets and consents');
 await page.locator('[data-nutritionist-energy-topup]').click();
 assert.equal(await page.locator('output').textContent(),'1');
 await page.locator('[aria-label="Increase Coins"]').click();
 assert.match(await page.locator('[data-ai-result]').textContent(),/200 Energy added/);
 await page.screenshot({path:path.join(evidence,'nutritionist-add-energy-mobile.png'),fullPage:true});
 await page.evaluate(()=>{window.fixture.loseResponse=true;});
 await page.locator('[data-ai-exchange]').click();
 await page.waitForFunction(()=>document.querySelector('.furgo-ai-dialog-status').textContent.includes('not confirmed'));
 assert.equal(await page.locator('[aria-label="Increase Coins"]').isDisabled(),true);
 await page.locator('[data-ai-exchange]').click();
 await page.locator('[data-ai-ack-exchange]').click();
 await page.waitForFunction(()=>!document.querySelector('dialog'));
 assert.equal(await page.evaluate(()=>window.fixture.coins),3);
 await page.evaluate(async()=>{const f=window.fixture;const c=f.calls.find(c=>c.name==='furgo_ai_exchange');await f.client.rpc('furgo_ai_exchange',c.args);});
 const ops=await page.evaluate(()=>window.fixture.calls.filter(c=>c.name==='furgo_ai_exchange').map(c=>c.args.p_operation));
 assert.equal(ops[0],ops[1]);
 assert.equal(await page.locator('[data-nutritionist-energy-value]').textContent(),'340');
 log('Coin exchange uses authoritative settlement and replays lost response without double debit');
 await mount('nutritionist');
 assert.equal(await page.locator('.furgo-ai-reward').isVisible(),false);
 const duplicate=await page.evaluate(()=>window.fixture.client.rpc('furgo_ai_claim',{p_service:'nutritionist',p_operation:crypto.randomUUID()}));
 assert.equal(duplicate.error.code,'23505');log('server duplicate daily denial and authoritative remount state');
 await page.evaluate(()=>window.fixture.modesAvailable=false);await mount('nutritionist');
 await page.locator('.furgo-ai-settings').click();
 assert.equal(await page.locator('[aria-label="Preferred AI capability"]').isDisabled(),true);
 assert.equal(await page.getByRole('button',{name:'Set As Default'}).isDisabled(),true);
 await page.locator('[data-ai-withdraw]').click();
 await page.waitForFunction(()=>document.querySelector('.furgo-ai-dialog-status').textContent.includes('withdrawn'));
 await page.locator('[aria-label="Close popup"]').click();
 assert.equal(await page.locator('[data-nutritionist-energy-topup]').isDisabled(),true);
 assert.equal(await page.locator('[type="submit"]').isDisabled(),true);
 assert.equal(await page.evaluate(()=>window.fixture.consent.pet_assistant),true);
 assert.match(await page.locator('[role=log]').textContent(),/Saved nutrition guidance/);
 await page.locator('.furgo-ai-settings').click();await page.locator('[data-ai-clear]').click();await page.locator('[data-ai-confirm-clear]').click();
 await page.waitForFunction(()=>document.querySelector('.furgo-ai-dialog-status').textContent.includes('cleared'));
 assert.equal(await page.evaluate(()=>window.fixture.history.nutritionist.length),0);
 assert.equal(await page.evaluate(()=>window.fixture.history.pet_assistant.length),1);
 await page.locator('[aria-label="Close popup"]').click();
 log('authorized history viewing and Clear Chat remain available after withdrawal');
 await page.locator('.furgo-ai-settings').click();
 assert.equal(await page.locator('[data-ai-settings-consent]').isChecked(),false);
 await page.locator('[data-ai-settings-consent]').check();await page.locator('[data-ai-grant]').click();
 await page.waitForFunction(()=>!document.querySelector('dialog'));
 log('independent withdrawal restrictions, retained balance and independent re-consent');
 await page.evaluate(()=>window.fixture.coins=0); await mount('nutritionist');
 await page.locator('[data-nutritionist-energy-topup]').click();
 assert.equal(await page.locator('[data-ai-exchange]').isDisabled(),true);
 assert.match(await page.locator('.furgo-ai-dialog-status').textContent(),/Insufficient/);
 await page.locator('[aria-label="Close popup"]').click();log('insufficient Coins visible without submitting an exchange');
 // Version changes between viewing and granting are denied, never silently accepted.
 await page.evaluate(()=>{window.fixture.consent.nutritionist=false;window.fixture.claims.nutritionist=false;});
 await mount('nutritionist');await page.locator('[data-ai-consent]').waitFor();
 await page.evaluate(()=>window.fixture.version='qa-v2');await page.locator('[data-ai-consent]').check();await page.locator('[data-ai-claim]').click();
 await page.waitForFunction(()=>document.querySelector('.furgo-ai-dialog-status').textContent.includes('unavailable'));
 assert.equal(await page.evaluate(()=>window.fixture.consent.nutritionist),false);
 await page.waitForFunction(()=>!document.querySelector('[data-ai-claim]').disabled);
 await page.locator('[aria-label="Close popup"]').click();log('stale consent version fails closed');
 await page.evaluate(()=>{window.fixture.failure='furgo_ai_wallet';window.fixture.claims.nutritionist=true;});await mount('nutritionist');
 assert.equal(await page.locator('[data-nutritionist-energy-value]').textContent(),'—');
 assert.equal(await page.locator('.furgo-ai-reward').isDisabled(),true);
 log('wallet error uses unavailable balance, never a fabricated zero');
 await page.evaluate(()=>{window.fixture.failure=null;window.fixture.coins=3;window.fixture.delay=300;});
 await page.evaluate(()=>window.fixture.mount('pet_assistant'));
 assert.equal(await page.locator('[data-pet-assistant-energy-value]').textContent(),'—');
 await page.waitForFunction(()=>document.querySelector('[data-pet-assistant-energy-value]').textContent==='112');
 log('loading state');
 for(const width of [390,768,1440]) for(const service of ['pet_assistant','nutritionist']) {
  await page.setViewportSize({width,height:900});await mount(service);
  const spacing=await page.evaluate(()=>{const box=s=>document.querySelector(s).getBoundingClientRect(); return {title:box('.pet-assistant-energy-title').bottom,button:box('.pet-assistant-energy-feed').top,coins:box('.pet-assistant-energy-coins').bottom,status:box('.pet-assistant-energy-status').top};});
  assert(spacing.title<=spacing.button && spacing.coins<=spacing.status, 'Energy Card controls overlap');
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
  assert.equal(overflow,false,service+' overflow at '+width);
  assert.equal(await page.locator('[data-pet-assistant-toggle]').count(),service==='pet_assistant'?1:0);
  await page.screenshot({path:path.join(evidence,service+'-'+width+'.png'),fullPage:true});
 }
 log('390 / 768 / 1440 layouts, original assets, Pet Assistant switcher and no Nutritionist switcher');
 await page.evaluate(()=>document.querySelector('form').requestSubmit());
 assert.equal(await page.evaluate(()=>window.fixture.providerCalls),0);
 const precision=await page.evaluate(async()=>{const {energyFloor}=await import('/js/furgo-ai-interface.js');return energyFloor('999999999999999999999999.99999999').toString();});
 assert.equal(precision,'999999999999999999999999');log('full decimal precision retained for flooring and forced generation submission blocked');
 assert.deepEqual(errors,[]);
 fs.writeFileSync(path.join(evidence,'results.json'),JSON.stringify({scope:'WP07.1 browser contract mocks only; no connected backend or provider calls',passed:results,errors},null,2)+'\n');
 } finally {await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
