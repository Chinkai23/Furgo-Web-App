const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const {chromium}=require(process.env.FURGO_PLAYWRIGHT_PATH || 'playwright-core');
const base=fs.readFileSync('/tmp/furgo-wp071r/url','utf8'),password=fs.readFileSync('/tmp/furgo-wp071r/password','utf8');
if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(base)) throw Error('Loopback QA required');
const evidence=path.resolve(__dirname,'../wp071r-evidence');fs.mkdirSync(evidence,{recursive:true});
const sql=q=>execFileSync('docker',['exec','-i','furgo-wp071r-db','psql','-XAtq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','postgres'],{input:q,encoding:'utf8'}).trim();
const A='93000000-0000-4000-8000-000000000001', B='93000000-0000-4000-8000-000000000003';
const ledger=()=>JSON.parse(sql(`select json_build_object('aCoins',(select balance::text from public.furgo_coin_wallets where user_id='${A}'),'pet',(select balance::text from furgo_ai.energy_wallets where user_id='${A}' and service_id='pet_assistant'),'nutrition',(select balance::text from furgo_ai.energy_wallets where user_id='${A}' and service_id='nutritionist'),'aRows',(select count(*) from furgo_ai.financial_ledger where user_id='${A}'),'aExchanges',(select count(*) from furgo_ai.financial_ledger where user_id='${A}' and kind='coin_exchange'),'bCoins',(select balance::text from public.furgo_coin_wallets where user_id='${B}'));`));
(async()=>{
 const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--no-sandbox']});
 const results=[],errors=[];let providers=0;const log=s=>{results.push(s);console.log('PASS',s);};
 const context=await browser.newContext({viewport:{width:390,height:900},serviceWorkers:'block'});
 const page=await context.newPage();
 async function guard(p){p.on('pageerror',e=>errors.push(e.message));await p.route('**/*',r=>{const url=new URL(r.request().url());if(url.pathname.startsWith('/functions/'))providers++;return url.origin===base?r.continue():r.abort();});}
 await guard(page);
 const login=async(p,email)=>{await p.goto(base+'/__login');const result=await p.evaluate(async({email,password})=>{const {supabase}=await import('/js/supabase.js');const {error}=await supabase.auth.signInWithPassword({email,password});return error?.message;},{email,password});assert(!result,result);};
 const rpc=async(p,name,args)=>p.evaluate(async({name,args})=>{const {supabase}=await import('/js/supabase.js');return await supabase.rpc(name,args);},{name,args});
 const load=async(p,service)=>{await p.goto(base+'/fixture?service='+service);await p.locator('.pet-assistant-energy-status').waitFor({state:'attached'});await p.waitForFunction(()=>!document.querySelector('.pet-assistant-energy-status').textContent.includes('Loading'));};
 const done=async p=>{await p.locator('[data-ai-ack-exchange]').click();await p.waitForFunction(()=>!document.querySelector('dialog'));};
 try{
 await login(page,'life-a@example.test');log('real isolated Auth login');
 for(const service of ['pet_assistant','nutritionist']){
  await load(page,service);await page.locator('[data-ai-consent]').waitFor();
  assert.equal(await page.locator('[data-ai-consent]').isChecked(),false);
  assert.equal(await page.locator('[data-ai-claim]').isDisabled(),true);
  await page.locator('[data-ai-consent]').check();await page.evaluate(()=>{const b=document.querySelector('[data-ai-claim]');b.click();b.click();});
  await page.waitForFunction(()=>!document.querySelector('dialog'));
  assert.equal(await page.locator('.furgo-ai-reward').isVisible(),false);
  await page.reload();await page.waitForFunction(()=>document.querySelector('.furgo-ai-reward')?.hidden===true);
 }
 log('authoritative welcome/daily eligibility, unchecked consent, duplicate click and refresh');
 for(const [service,mode] of [['pet_assistant','think'],['nutritionist','instant']]){
  await load(page,service);await page.locator('.furgo-ai-settings').click();await page.locator('[aria-label="Preferred AI capability"]').selectOption(mode);await page.locator('[data-ai-save-mode]').click();
  await page.waitForFunction(()=>document.querySelector('.furgo-ai-dialog-status').textContent.includes('Default saved'));
  await page.locator('[aria-label="Close popup"]').click();await page.reload();await page.locator('[aria-label="AI mode"]').waitFor();
  await page.waitForFunction(mode=>document.querySelector('[aria-label="AI mode"]').value===mode,mode);
 }
 const context2=await browser.newContext({serviceWorkers:'block'}),device=await context2.newPage();await guard(device);
 await login(device,'life-a@example.test');await load(device,'pet_assistant');assert.equal(await device.locator('[aria-label="AI mode"]').inputValue(),'think');assert.equal(await device.locator('.furgo-ai-reward').isVisible(),false);
 await device.evaluate(async()=>{const {supabase}=await import('/js/supabase.js');await supabase.auth.signOut({scope:'local'});});await login(device,'life-a@example.test');await load(device,'nutritionist');assert.equal(await device.locator('[aria-label="AI mode"]').inputValue(),'instant');
 log('independent durable defaults and claim state across fresh device context and relogin');
 // Lose the actual successful settlement response, then reload the entire document.
 await load(page,'pet_assistant');let operation,settledResolve;const settled=new Promise(r=>settledResolve=r);
 await page.route('**/rest/v1/rpc/furgo_ai_submit_exchange',async route=>{operation=route.request().postDataJSON().p_operation;await route.fetch();await route.abort('failed');settledResolve();});
 await page.locator('[data-pet-assistant-energy-topup]').click();assert.match(await page.locator('dialog').textContent(),/Energy estimates are for reference only\. Actual usage may vary depending on the conversation\./);
 await page.locator('[data-ai-exchange]').click();await settled;
 await page.waitForFunction(()=>document.querySelector('.furgo-ai-dialog-status').textContent.includes('not confirmed'));
 await page.screenshot({path:path.join(evidence,'uncertain-exchange-mobile.png'),fullPage:true});
 await page.unroute('**/rest/v1/rpc/furgo_ai_submit_exchange');await page.reload();await page.waitForFunction(()=>document.querySelector('.furgo-ai-recovery')?.hidden===false);
 assert.equal(await page.locator('[data-pet-assistant-energy-topup]').isDisabled(),true);
 await page.locator('.furgo-ai-recovery').click();await page.locator('[data-ai-ack-exchange]').waitFor();
 assert.match(await page.locator('dialog').textContent(),/Exchange completed/);
 const replay=await Promise.all([rpc(page,'furgo_ai_submit_exchange',{p_service:'pet_assistant',p_operation:operation}),rpc(page,'furgo_ai_submit_exchange',{p_service:'pet_assistant',p_operation:operation})]);
 assert(replay.every(r=>!r.error&&r.data.state==='settled'));
 assert.equal(sql(`select count(*) from furgo_ai.financial_ledger where user_id='${A}' and operation_id='${operation}';`),'1');
 assert.equal(ledger().aCoins,'9');await page.screenshot({path:path.join(evidence,'recovered-exchange-mobile.png'),fullPage:true});await done(page);
 log('successful lost response and refresh recover exact ledger result; repeated identity settles once');
 // Refresh after prepare commits but before its response is delivered: zero automatic submission.
 await load(page,'nutritionist');let preparedResolve,pendingOperation;const prepared=new Promise(r=>preparedResolve=r);
 await page.route('**/rest/v1/rpc/furgo_ai_prepare_exchange',async route=>{const response=await route.fetch();pendingOperation=(await response.json()).operation;preparedResolve();await new Promise(r=>setTimeout(r,500));try{await route.abort('failed');}catch{}});
 await page.locator('[data-nutritionist-energy-topup]').click();await page.locator('[aria-label="Increase Coins"]').click();await page.locator('[data-ai-exchange]').click();await prepared;
 await page.reload();await page.waitForFunction(()=>document.querySelector('.furgo-ai-recovery')?.hidden===false);await page.unroute('**/rest/v1/rpc/furgo_ai_prepare_exchange');
 assert.equal(sql(`select count(*) from furgo_ai.financial_ledger where user_id='${A}' and operation_id='${pendingOperation}';`),'0');
 await page.locator('.furgo-ai-recovery').click();await page.locator('[data-ai-retry-exchange]').waitFor();
 assert(! (await page.locator('dialog').textContent()).includes('Exchange completed'));
 const concurrent=await Promise.all([rpc(page,'furgo_ai_submit_exchange',{p_service:'nutritionist',p_operation:pendingOperation}),rpc(page,'furgo_ai_submit_exchange',{p_service:'nutritionist',p_operation:pendingOperation})]);assert(concurrent.every(r=>!r.error&&r.data.state==='settled'));
 await page.locator('[data-ai-retry-exchange]').click();await page.locator('[data-ai-ack-exchange]').waitFor();await done(page);
 assert.equal(ledger().aCoins,'7');log('refresh during preparation reconnects to durable identity; only explicit same-operation retry debits');
 // Owner-only recovery and preferences through real foreign Auth.
 await device.evaluate(async()=>{const {supabase}=await import('/js/supabase.js');await supabase.auth.signOut({scope:'local'});});await login(device,'life-b@example.test');
 const foreign=await rpc(device,'furgo_ai_submit_exchange',{p_service:'pet_assistant',p_operation:operation});assert.equal(foreign.error.code,'42501');
 const foreignStatus=await rpc(device,'furgo_ai_exchange_status',{p_service:'pet_assistant'});assert.equal(foreignStatus.data.state,'none');
 const foreignProfile=await rpc(device,'furgo_ai_customer_status',{p_service:'pet_assistant'});assert.equal(foreignProfile.data.default_mode,null);
 await rpc(device,'furgo_ai_set_mode_preference',{p_service:'pet_assistant',p_mode:'instant',p_config_version:foreignProfile.data.config_version});
 const ownProfile=await rpc(page,'furgo_ai_customer_status',{p_service:'pet_assistant'});assert.equal(ownProfile.data.default_mode,'think');
 log('cross-customer result/preference isolation through real JWT sessions');
 // Spend only B's seven synthetic Coins, then show insufficient state and a server rejection.
 await rpc(device,'furgo_ai_set_consent',{p_service:'pet_assistant',p_version:'v1',p_grant:true,p_explicit:true});
 let op=await rpc(device,'furgo_ai_prepare_exchange',{p_service:'pet_assistant',p_coins:'7'});await rpc(device,'furgo_ai_submit_exchange',{p_service:'pet_assistant',p_operation:op.data.operation});await rpc(device,'furgo_ai_ack_exchange',{p_service:'pet_assistant',p_operation:op.data.operation});
 await load(device,'pet_assistant');if(await device.locator('dialog').count())await device.locator('[aria-label="Close popup"]').click();
 await device.locator('[data-pet-assistant-energy-topup]').click();assert.equal(await device.locator('[data-ai-exchange]').isDisabled(),true);assert.match(await device.locator('.furgo-ai-dialog-status').textContent(),/Insufficient/);await device.locator('[aria-label="Close popup"]').click();
 op=await rpc(device,'furgo_ai_prepare_exchange',{p_service:'pet_assistant',p_coins:'1'});const denied=await rpc(device,'furgo_ai_submit_exchange',{p_service:'pet_assistant',p_operation:op.data.operation});assert.equal(denied.data.reason,'insufficient_coins');await rpc(device,'furgo_ai_ack_exchange',{p_service:'pet_assistant',p_operation:op.data.operation});
 assert.equal(ledger().bCoins,'0');log('insufficient Coins in UI and server settlement; no failed debit');
 // Withdrawal between preparation and submission preserves balances and recovery.
 op=await rpc(page,'furgo_ai_prepare_exchange',{p_service:'nutritionist',p_coins:'1'});
 await rpc(page,'furgo_ai_set_consent',{p_service:'nutritionist',p_version:'v1',p_grant:false,p_explicit:true});
 await load(page,'nutritionist');await page.locator('.furgo-ai-recovery').click();assert.equal(await page.locator('[data-ai-retry-exchange]').isDisabled(),true);
 const withdrawn=await rpc(page,'furgo_ai_submit_exchange',{p_service:'nutritionist',p_operation:op.data.operation});assert.equal(withdrawn.data.reason,'access_denied');
 await page.locator('[data-ai-check-exchange]').click();await page.locator('[data-ai-ack-exchange]').waitFor();assert.match(await page.locator('dialog').textContent(),/Exchange denied/);await done(page);
 assert.equal(await page.locator('[data-nutritionist-energy-topup]').isDisabled(),true);assert.equal(ledger().aCoins,'7');
 log('withdrawn consent blocks prepared exchanges and generation, recovery remains owner-readable');
 // Disable the saved mode, then the rollout, using the approved Director config contract.
 const configure=(rollout,enabled)=>sql(`begin;select set_config('request.jwt.claim.sub','93000000-0000-4000-8000-000000000002',true);select public.furgo_ai_configure('pet_assistant',(select active_version from furgo_ai.services where service_id='pet_assistant'),'${rollout}','[{"mode":"instant","model_id":"gpt-6-luna","reasoning":"none","display_name":"Instant","enabled":true},{"mode":"think","model_id":"gpt-6.1-terra","reasoning":"low","display_name":"Think","enabled":${enabled}}]');commit;`);
 configure('all',false);await load(page,'pet_assistant');assert.equal(await page.locator('[aria-label="AI mode"]').inputValue(),'think');assert.equal(await page.locator('[type="submit"]').isDisabled(),true);
 const disabled=await rpc(page,'furgo_ai_set_mode_preference',{p_service:'pet_assistant',p_mode:'think',p_config_version:(await rpc(page,'furgo_ai_customer_status',{p_service:'pet_assistant'})).data.config_version});assert.equal(disabled.error.code,'42501');
 configure('disabled',true);await page.reload();await page.waitForFunction(()=>document.querySelector('[aria-label="AI mode"]')?.disabled);assert.equal(await page.locator('[type="submit"]').isDisabled(),true);
 assert.equal((await rpc(page,'furgo_ai_customer_status',{p_service:'pet_assistant'})).data.default_mode,'think');configure('all',true);
 log('disabled saved mode/rollout do not silently substitute or erase independent defaults');
 await page.route('**/rest/v1/rpc/furgo_ai_customer_status',r=>r.abort('failed'));await load(page,'pet_assistant');assert.equal(await page.locator('[data-pet-assistant-energy-value]').textContent(),'—');await page.unroute('**/rest/v1/rpc/furgo_ai_customer_status');
 await page.route('**/rest/v1/rpc/furgo_ai_exchange_status',r=>r.abort('failed'));await load(page,'pet_assistant');assert.equal(await page.locator('[data-pet-assistant-energy-topup]').isDisabled(),true);await page.unroute('**/rest/v1/rpc/furgo_ai_exchange_status');
 log('customer/recovery unavailable states fail closed without false balances or fresh exchange');
 for(const width of [390,768,1440])for(const service of ['pet_assistant','nutritionist']){await page.setViewportSize({width,height:900});await load(page,service);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.screenshot({path:path.join(evidence,`${service}-${width}-connected.png`),fullPage:true});}
 log('connected 390/768/1440 pages preserve existing assets and responsive layout');
 const reconciliation=ledger();assert.deepEqual(reconciliation,{aCoins:'7',pet:'212.99999999',nutrition:'340.12345678',aRows:4,aExchanges:2,bCoins:'0'});
 assert.equal(sql(`select balance::text from furgo_ai.energy_wallets where user_id='${B}' and service_id='pet_assistant';`),'700.00000000');
 assert.equal(sql(`select sum(coin_amount) from furgo_ai.financial_ledger where kind='coin_exchange';`),'10');
 assert.equal(providers,0);assert.deepEqual(errors,[]);log('financial reconciliation: A 10−3=7 Coins/+500 Energy, B 7−7=0/+700; zero provider traffic');
 fs.writeFileSync(path.join(evidence,'connected-results.json'),JSON.stringify({passed:results,errors,providerRequests:providers,reconciliation},null,2)+'\n');await context2.close();
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
