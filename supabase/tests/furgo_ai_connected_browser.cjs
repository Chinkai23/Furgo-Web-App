// Local-only connected browser acceptance. Credentials are supplied by the ephemeral runner.
const {chromium}=require(process.env.FURGO_PLAYWRIGHT_PATH);
const {execFileSync}=require('node:child_process');
const base=process.env.FURGO_LOCAL_URL;
if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(base)) throw Error('Local endpoint required');
(async()=>{
 const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({serviceWorkers:'block'});
 await page.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
 try {
  await page.goto(base+'/__login');
  const login=await page.evaluate(async password=>{
    const {supabase}=await import('/js/supabase.js');
    const {error}=await supabase.auth.signInWithPassword({email:'life-a@example.test',password});
    return error ? {ok:false,status:error.status,code:error.code} : {ok:true};
  },process.env.FURGO_LOCAL_PASSWORD);
  if(!login.ok) throw Error('Local Auth login failed: '+JSON.stringify(login));
  console.log('PASS real local Auth login');
  await page.goto(base+'/#pet-assistant',{waitUntil:'domcontentloaded'});
  await page.locator('[data-pet-assistant] textarea').waitFor({timeout:60000});
  const fs=require('node:fs'), marker=process.cwd()+'/supabase/tests/wp043b/run-extended';
  const debug=process.cwd()+'/supabase/tests/wp043b/run-debug';
  if(fs.existsSync(debug)) {
   fs.unlinkSync(debug);
   await page.goto(base+'/#ai-nutritionist');
   await page.locator('[data-ai-nutritionist] textarea').waitFor({timeout:60000});
   await page.locator('[data-ai-nutritionist] textarea').fill('Synthetic debug nutrition');
   await page.locator('[data-ai-nutritionist] form button[type=submit]').click();
   await page.waitForTimeout(12000);
   console.log('Nutrition diagnostic',JSON.stringify(await page.locator('[data-ai-nutritionist]').evaluate(r=>({status:r.querySelector('[role=status]')?.textContent,textareaPresent:!!r.querySelector('textarea')?.value,log:r.querySelector('[role=log]')?.textContent,formClass:r.querySelector('form')?.className}))));
   return;
  }
  const security=process.cwd()+'/supabase/tests/wp043b/security-browser';
  const portals=process.cwd()+'/supabase/tests/wp043b/portal-browser';
  const financial=process.cwd()+'/supabase/tests/wp043b/financial-browser';
  if(fs.existsSync(financial)) {
   fs.unlinkSync(financial);
   const sql=q=>execFileSync('docker',['exec','furgo-wp01-db-b1430001','psql','-U','supabase_admin','-d','postgres','-Atqc',q],{encoding:'utf8'}).trim();
   const user='93000000-0000-4000-8000-000000000001';
   const count=async()=> (await (await fetch(base+'/functions/v1/mock/count')).json()).calls;
   const n=await count();
   sql("insert into public.furgo_coin_wallets(user_id,balance) values('"+user+"',3) on conflict(user_id) do update set balance=3;");
   await page.reload({waitUntil:'domcontentloaded'});
   await page.locator('[data-pet-assistant-energy-topup]:enabled').waitFor({timeout:60000});
   let operation=null,attempt=0;
   await page.route('**/rest/v1/rpc/furgo_ai_exchange',async route=>{
    const body=route.request().postDataJSON();
    if(operation && operation!==body.p_operation) throw Error('Top-up operation changed');
    operation=body.p_operation;
    if(++attempt===1){await route.fetch(); await route.abort('failed');} else await route.continue();
   });
   await page.locator('[data-pet-assistant-energy-topup]').click();
   await page.getByText('Could not add Energy. Please try again.').waitFor({timeout:30000});
   await page.locator('[data-pet-assistant-energy-topup]').click();
   await page.getByText('100 Energy added.').waitFor({timeout:30000});
   const ledger=sql("select count(*) from furgo_ai.financial_ledger where user_id='"+user+"' and operation_id='"+operation+"';");
   if(ledger!=='1' || sql("select balance from public.furgo_coin_wallets where user_id='"+user+"';")!=='2') throw Error('Duplicate top-up');
   console.log('PASS connected top-up retry idempotency');
   const modes=[{mode:'instant',model_id:'gpt-6-luna',reasoning:'none',display_name:'Instant',enabled:true},{mode:'think',model_id:'gpt-6.1-terra',reasoning:'low',display_name:'Think',enabled:true}];
   const configure=(rollout,m)=>{
    const v=sql("select active_version from furgo_ai.services where service_id='pet_assistant';");
    sql("begin; select set_config('request.jwt.claim.sub','93000000-0000-4000-8000-000000000002',true); select public.furgo_ai_configure('pet_assistant',"+v+",'"+rollout+"','"+JSON.stringify(m)+"'::jsonb); commit;");
   };
   for(const scenario of ['rollout','model']){
    if(scenario==='model') modes[0].enabled=false;
    configure(scenario==='rollout'?'disabled':'all',modes);
    await page.locator('[data-pet-assistant] textarea').fill('Synthetic disabled '+scenario);
    await page.locator('[data-pet-assistant] form button[type=submit]').click();
    await page.getByText('AI service is unavailable right now.').waitFor({timeout:30000});
    if(await count()!==n) throw Error('Disabled service invoked provider');
    console.log('PASS connected disabled',scenario);
   }
   modes[0].enabled=true;configure('all',modes);
   return;
  }
  const rewards=process.cwd()+'/supabase/tests/wp043b/rewards-browser';
  const petSwitch=process.cwd()+'/supabase/tests/wp043b/pet-switch-browser';
  if(fs.existsSync(petSwitch)) {
   fs.unlinkSync(petSwitch);
   const sql=q=>execFileSync('docker',['exec','furgo-wp01-db-b1430001','psql','-U','supabase_admin','-d','postgres','-Atqc',q],{encoding:'utf8'}).trim();
   sql("insert into public.pet_profiles(id,user_id,name) values('94000000-0000-4000-8000-000000000002','93000000-0000-4000-8000-000000000001','Synthetic second pet') on conflict do nothing;");
   await page.reload({waitUntil:'domcontentloaded'});
   const root='[data-pet-assistant]';
   await page.locator(root+' textarea').waitFor({timeout:60000});
   await page.locator(root+' textarea').fill('slow synthetic pet switch');
   await page.locator(root+' form button[type=submit]').click();
   for(let i=0;i<60;i++){
    if(Number(sql("select count(*) from furgo_ai.requests r join furgo_ai.messages m on m.request_id=r.id where m.role='user' and m.content='slow synthetic pet switch';"))) break;
    await page.waitForTimeout(200);
   }
   page.on('dialog',async d=>{console.log('Pet selection dialog',d.message());await d.dismiss();});
   await page.locator('[data-pet-assistant-toggle]').click();
   await page.locator('[data-pet-assistant-option="94000000-0000-4000-8000-000000000002"]').click();
   await page.waitForFunction(()=>document.querySelector('[data-pet-assistant]')?.dataset.selectedPet==='94000000-0000-4000-8000-000000000002',null,{timeout:60000});
   await page.waitForTimeout(18000);
   const text=await page.locator('[data-pet-assistant-messages]').textContent();
   if(text.includes('Synthetic Synthetic Synthetic')) throw Error('Previous pet response leaked');
   console.log('PASS connected chat-local pet switch');
   return;
  }
  if(fs.existsSync(rewards)) {
   fs.unlinkSync(rewards);
   const sql=q=>execFileSync('docker',['exec','furgo-wp01-db-b1430001','psql','-U','supabase_admin','-d','postgres','-Atqc',q],{encoding:'utf8'}).trim();
   sql("insert into public.furgo_coin_exchange_items(id,name,coin_cost,max_redemptions) values('95000000-0000-4000-8000-000000000001','Synthetic reward',1,10) on conflict do nothing; insert into public.furgo_coin_wallets(user_id,balance) values('93000000-0000-4000-8000-000000000001',10) on conflict(user_id) do update set balance=10;");
   await page.evaluate(()=>{location.hash='#tokens';});
   await page.locator('[data-token-checkin]:enabled').waitFor({timeout:60000});
   const before=Number(sql("select balance from public.furgo_coin_wallets where user_id='93000000-0000-4000-8000-000000000001';"));
   await page.locator('[data-token-checkin]').click();
   await page.getByText('Check-in saved.',{exact:false}).waitFor({timeout:60000});
   const after=Number(sql("select balance from public.furgo_coin_wallets where user_id='93000000-0000-4000-8000-000000000001';"));
   if(after<=before) throw Error('Check-in wallet did not increase');
   await page.getByText('Synthetic reward',{exact:true}).waitFor({timeout:60000});
   page.once('dialog',d=>d.accept());
   await page.locator('[data-redeem-coin-item="95000000-0000-4000-8000-000000000001"]').click();
   await page.getByText('Reward redeemed.',{exact:false}).waitFor({timeout:60000});
   if(Number(sql("select balance from public.furgo_coin_wallets where user_id='93000000-0000-4000-8000-000000000001';"))!==after-1) throw Error('Reward balance mismatch');
   console.log('PASS connected check-in and reward redemption');
   return;
  }
  if(fs.existsSync(portals)) {
   fs.unlinkSync(portals);
   const routes=['home','tokens','check-in','pet-profile','pet-data','pet-reminder','grooming','grooming-orders'];
   for(const route of routes) {
    await page.evaluate(r=>{location.hash='#'+r;},route);
    await page.waitForTimeout(1200);
    const state=await page.evaluate(()=>({hash:location.hash.split('?')[0],content:!!document.querySelector('#app main, #app h1')}));
    if(state.hash!=='#'+route || !state.content) throw Error('Customer route failed: '+route+' '+JSON.stringify(state));
    console.log('PASS customer route',route);
   }
   await page.evaluate(()=>{location.hash='#admin';}); await page.waitForTimeout(1000);
   if(await page.evaluate(()=>location.hash)==='#admin') throw Error('Customer entered admin');
   for(const [email,role,route] of [
    ['life-director@example.test','director','admin'],
    ['life-b@example.test','supplier','store'],
    ['life-driver@example.test','driver','driver']]) {
    await page.goto(base+'/__login');
    const result=await page.evaluate(async({email,password})=>{
     const {supabase}=await import('/js/supabase.js'); await supabase.auth.signOut({scope:'local'});
     const {error}=await supabase.auth.signInWithPassword({email,password});return !error;
    },{email,password:process.env.FURGO_LOCAL_PASSWORD});
    if(!result) throw Error('Portal login '+role);
    await page.goto(base+'/#'+route);
    await page.waitForFunction(r=>sessionStorage.getItem('furgo-demo-user-role')===r,role,{timeout:60000});
    await page.waitForTimeout(1500);
    if(await page.evaluate(()=>location.hash.split('?')[0])!=='#'+route) throw Error('Portal route '+role);
    console.log('PASS portal login and route',role);
   }
   return;
  }
  if(fs.existsSync(security)) {
   fs.unlinkSync(security);
   const sql=q=>execFileSync('docker',['exec','furgo-wp01-db-b1430001','psql','-U','supabase_admin','-d','postgres','-Atqc',q],{encoding:'utf8'}).trim();
   const count=async()=> (await (await fetch(base+'/functions/v1/mock/count')).json()).calls;
   const root='[data-pet-assistant]';
   const submit=async message=>{await page.locator(root+' textarea').fill(message);await page.locator(root+' form button[type=submit]').click();};
   const waitDispatch=async message=>{
    for(let i=0;i<60;i++){
     const row=sql("select r.id||'|'||r.conversation_id from furgo_ai.requests r join furgo_ai.messages m on m.request_id=r.id join furgo_ai.executions e on e.request_id=r.id where m.role='user' and m.content='"+message+"' and e.state='dispatched' order by r.created_at desc limit 1;");
     if(row) return row.split('|');
     await page.waitForTimeout(200);
    } throw Error('Active request not observed');
   };
   const rpc=async(name,args)=>page.evaluate(async({name,args})=>{
    const {supabase}=await import('/js/supabase.js'); const {error}=await supabase.rpc(name,args);
    return !error;
   },{name,args});
   let n=await count();
   await submit('slow synthetic clear browser'); const [,conv]=await waitDispatch('slow synthetic clear browser');
   if(!await rpc('furgo_ai_clear_chat',{p_conversation:conv})) throw Error('Clear rejected');
   await page.waitForTimeout(18000);
   if(Number(sql("select count(*) from furgo_ai.messages where conversation_id='"+conv+"';"))!==0) throw Error('Cleared messages restored');
   if(await count()!==++n) throw Error('Clear invocation count');
   sql("update furgo_ai.executions set updated_at=now()-interval '6 minutes' where state='unknown'; select public.furgo_ai_release_stale(request_id) from furgo_ai.executions where state='unknown';");
   console.log('PASS connected clear during stream');
   await submit('slow synthetic withdrawal browser'); await waitDispatch('slow synthetic withdrawal browser');
   if(!await rpc('furgo_ai_set_consent',{p_service:'pet_assistant',p_version:null,p_grant:false,p_explicit:true})) throw Error('Withdrawal rejected');
   await page.waitForTimeout(18000);
   if(await count()!==++n) throw Error('Withdrawal invocation count');
   if(!await rpc('furgo_ai_set_consent',{p_service:'pet_assistant',p_version:'v1',p_grant:true,p_explicit:true})) throw Error('Reconsent rejected');
   sql("update furgo_ai.executions set updated_at=now()-interval '6 minutes' where state='unknown'; select public.furgo_ai_release_stale(request_id) from furgo_ai.executions where state='unknown';");
   console.log('PASS connected consent withdrawal');
   await submit('slow synthetic account switch browser'); await waitDispatch('slow synthetic account switch browser');
   const sessionResult=await page.evaluate(async password=>{
    const {supabase}=await import('/js/supabase.js');
    const {data}=await supabase.auth.getSession(); const old=data.session.access_token;
    await supabase.auth.signOut({scope:'local'});
    const revoked=await fetch('/auth/v1/user',{headers:{Authorization:'Bearer '+old,apikey:supabase.supabaseKey}});
    const {error}=await supabase.auth.signInWithPassword({email:'life-b@example.test',password});
    return {login:!error,oldTokenStatus:revoked.status};
   },process.env.FURGO_LOCAL_PASSWORD);
   if(!sessionResult.login) throw Error('Second synthetic login failed');
   await page.goto(base+'/#pet-assistant');await page.waitForTimeout(8000);
   const leaked=await page.getByText('slow synthetic account switch browser',{exact:false}).count();
   if(leaked) throw Error('Previous customer content exposed');
   console.log('PASS account switch UI isolation; revoked JWT HTTP',sessionResult.oldTokenStatus);
   return;
  }
  if(fs.existsSync(marker)) {
   fs.unlinkSync(marker);
   const sql=q=>execFileSync('docker',['exec','furgo-wp01-db-b1430001','psql','-U','supabase_admin','-d','postgres','-Atqc',q],{encoding:'utf8'}).trim();
   const count=async()=> (await (await fetch(base+'/functions/v1/mock/count')).json()).calls;
   const user='93000000-0000-4000-8000-000000000001';
   const submit=async(root,message,mode='instant')=>{
    await page.locator(root+' [aria-label="AI mode"]').selectOption(mode);
    await page.locator(root+' textarea').fill(message);
    await page.locator(root+' form button[type=submit]').click();
   };
   const done=async root=>page.waitForFunction(r=>!document.querySelector(r+' textarea')?.value,root,{timeout:60000});
   let n=await count();
   const lifecycleOnly=fs.existsSync(process.cwd()+'/supabase/tests/wp043b/lifecycle-only');
   if(lifecycleOnly) fs.unlinkSync(process.cwd()+'/supabase/tests/wp043b/lifecycle-only');
   if(!lifecycleOnly) {
   await submit('[data-pet-assistant]','Synthetic connected think','think'); await done('[data-pet-assistant]');
   if(await count()!==++n) throw Error('Pet Think invocation count');
   await page.goto(base+'/#ai-nutritionist',{waitUntil:'domcontentloaded'});
   await page.locator('[data-ai-nutritionist] textarea').waitFor({timeout:60000});
   for(const mode of ['instant','think']){
    console.log('Submitting nutrition',mode);
    await submit('[data-ai-nutritionist]','Synthetic nutrition '+mode,mode); await done('[data-ai-nutritionist]');
    if(await count()!==++n) throw Error('Nutrition invocation count');
    console.log('PASS connected Nutritionist',mode);
   }
   for(const root of ['[data-ai-nutritionist]','[data-pet-assistant]']){
    if(root==='[data-pet-assistant]'){await page.goto(base+'/#pet-assistant');await page.locator(root+' textarea').waitFor();}
    await submit(root,'Hello');await done(root);
    if(await count()!==n) throw Error('Quick reply called provider');
   }
   console.log('PASS connected Quick Replies');
   }
   await submit('[data-pet-assistant]','slow synthetic reconnect');
   for(let i=0;i<30;i++){
    const dispatched=sql("select count(*) from furgo_ai.requests r join furgo_ai.executions e on e.request_id=r.id join furgo_ai.messages m on m.request_id=r.id where m.role='user' and m.content='slow synthetic reconnect';");
    if(Number(dispatched)>0) break;
    await page.waitForTimeout(200);
   }
   if(await count()!==++n) throw Error('Request did not dispatch before refresh');
   await page.reload({waitUntil:'domcontentloaded'});
   await page.locator('[data-pet-assistant] textarea').waitFor({timeout:60000});
   await page.waitForTimeout(18000);
   if(await count()!==n) throw Error('Reconnect redispatched');
   console.log('PASS refresh without redispatch');
   await submit('[data-pet-assistant]','slow synthetic stop');
   await page.getByRole('button',{name:'Stop Response'}).click({timeout:30000});
   await done('[data-pet-assistant]');
   if(await count()!==++n) throw Error('Stop invocation count');
   console.log('PASS connected Stop');
   // Release any uncertain stopped execution before the next request.
   sql("update furgo_ai.executions set updated_at=now()-interval '6 minutes' where state='unknown'; select public.furgo_ai_release_stale(request_id) from furgo_ai.executions where state='unknown';");
   const balance=sql("select balance from furgo_ai.energy_wallets where user_id='"+user+"' and service_id='pet_assistant';");
   sql("update furgo_ai.energy_wallets set balance=0 where user_id='"+user+"' and service_id='pet_assistant';");
   await submit('[data-pet-assistant]','Synthetic connected pause'); await done('[data-pet-assistant]');
   if(await count()!==n) throw Error('Paused request called provider');
   sql("update furgo_ai.energy_wallets set balance="+balance+" where user_id='"+user+"' and service_id='pet_assistant';");
   await page.getByRole('button',{name:'Continue Response'}).click({timeout:30000});
   await page.waitForTimeout(4000);
   if(await count()!==++n) throw Error('Continuation invocation count');
   console.log('PASS connected pause and explicit continuation');
   return;
  }
  await page.locator('[data-pet-assistant] textarea').fill('Synthetic connected question');
  await page.locator('[data-pet-assistant] form button[type=submit]').click();
  await page.getByText('Synthetic Synthetic Synthetic Synthetic',{exact:false}).first().waitFor({timeout:45000});
  console.log('PASS actual Furgo page received streamed response');
  await page.waitForFunction(()=>!document.querySelector('[data-pet-assistant] textarea')?.value,{timeout:45000});
  const sql=`select jsonb_build_object('request',r.state,'execution',e.state,'reserved',l.reserved,'charged',l.charged,'released',l.released,'balance',w.balance,'messages',(select count(*) from furgo_ai.messages m where m.request_id=r.id)) from furgo_ai.requests r join furgo_ai.executions e on e.request_id=r.id join furgo_ai.execution_entries l on l.request_id=r.id join furgo_ai.energy_wallets w on w.user_id=r.user_id and w.service_id=r.service_id where r.user_id='93000000-0000-4000-8000-000000000001' order by r.created_at desc limit 1;`;
  const raw=execFileSync('docker',['exec','furgo-wp01-db-b1430001','psql','-U','supabase_admin','-d','postgres','-Atqc',sql],{encoding:'utf8'}).trim();
  const row=JSON.parse(raw);
  if(row.request!=='completed'||row.execution!=='settled'||row.messages!==2||row.charged<=0||Math.abs(row.reserved-row.charged-row.released)>1e-7||Math.abs(1000-row.charged-row.balance)>1e-7) throw Error('Financial reconciliation failed');
  console.log('PASS connected financial reconciliation',row);
 } catch(e){
  console.error('Connected test failed:',e.message.slice(0,1800));
  console.log('Form diagnostics',await page.locator('form').evaluateAll(fs=>fs.map(f=>({class:f.className,buttons:[...f.querySelectorAll('button')].map(b=>({type:b.type,disabled:b.disabled,hidden:b.hidden}))}))).catch(()=>[]));
  console.log('Page state',await page.locator('h1').allTextContents());
  console.log('Status',await page.locator('[role=status]').allTextContents());
  console.log('AI DOM',await page.locator('[data-ai-nutritionist] form').evaluateAll(fs=>fs.map(f=>({valuePresent:!!f.querySelector('textarea')?.value,classes:f.className,buttons:[...f.querySelectorAll('button')].map(b=>({text:b.textContent,hidden:b.hidden}))}))));
  process.exitCode=1;
 } finally {await browser.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
