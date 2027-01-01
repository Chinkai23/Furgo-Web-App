// Real browser checks. Baseline assets are served from Git in memory; no backups.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict');
const {chromium}=require(process.env.FURGO_PLAYWRIGHT||'playwright');
const root=path.resolve(__dirname,'../..'),origin=process.env.FURGO_PREVIEW||'http://127.0.0.1:43175',out=path.join(root,'docs/performance/release');
const plan=JSON.parse(fs.readFileSync(path.join(root,'tools/performance/image-release-plan.json')));
const results={geometry:[],resources:[],compatibility:[],startup:[]};
const baselineRef=process.env.FURGO_BASELINE_REF||'4445dc86226eac28e5960fe91a365ed46d3693be';
const baselineCache=new Map();
async function routeBaseline(route){
 const relative=decodeURIComponent(new URL(route.request().url()).pathname.split('/__baseline/')[1]||'');
 if(relative==='__fixture')return route.fulfill({contentType:'text/html',body:`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><base href="${origin}/__baseline/"><link rel="stylesheet" href="styles.css"><link rel="stylesheet" href="js/beta-ui/home.css"><div id="app"></div>`});
 try{if(!baselineCache.has(relative))baselineCache.set(relative,cp.execFileSync('git',['show',`${baselineRef}:${relative}`],{cwd:root,maxBuffer:128*1024*1024}));return route.fulfill({contentType:relative.endsWith('.css')?'text/css':/\.m?js$/.test(relative)?'text/javascript':relative.endsWith('.webp')?'image/webp':'image/png',body:baselineCache.get(relative)});}catch{return route.fulfill({status:404,body:'Not found'});}
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.FURGO_CHROMIUM});
 try{
 for(const [viewport,dpr]of[[390,1],[390,3],[480,3],[679,3],[1440,1],[1440,2],[1440,3],[1440,4],[1920,2]]){
  const geometries={};
  for(const label of ['before','after']){
   const context=await browser.newContext({viewport:{width:viewport,height:900},deviceScaleFactor:dpr,serviceWorkers:'block'}),page=await context.newPage();const errors=[],oldRequests=[];
   page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`)});
   page.on('request',r=>{if(label==='after'){const key=decodeURIComponent(new URL(r.url()).pathname.slice(1));if(Object.hasOwn(plan.aliases,key))oldRequests.push(key);}});
   await context.route('**/__baseline/**',routeBaseline);
   await context.route('**/js/supabase.js',r=>r.fulfill({contentType:'text/javascript',body:'export const supabase={auth:{onAuthStateChange(){return {data:{subscription:{unsubscribe(){}}}};}}};export function toMalaysianE164(v){return v;}'}));
   await context.route('**/__release_fixture',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><base href="${origin}/"><link rel="stylesheet" href="styles.css"><link rel="stylesheet" href="js/beta-ui/home.css"><div id="app"></div>`}));
   await page.goto(origin+(label==='before'?'/__baseline/__fixture':'/__release_fixture'));
   geometries[label]={};
   for(const component of ['home','avatars','profile','edit-profile','chat','nutritionist','food-water','local-finder','admin']){
    console.log('checking',label,viewport,dpr,component);
    const measured=await page.evaluate(async({label,component})=>{
     const home=await import('./js/pages/home.js'),care=await import('./js/pages/pet-care-pages.js'),profile=await import('./js/pages/pet-profile.js'),chat=await import('./js/pages/pet-assistant.js'),ai=await import('./js/pages/ai-nutritionist.js'),finder=await import('./js/pages/local-finder.js'),admin=await import('./js/pages/admin.js');
     const loading=label==='after'?await import('./js/image-loading.js'):{imageLoadingMarkup:s=>s};
     if(label==='after'){const {installPublicImageRuntime}=await import('./js/public-images.js');installPublicImageRuntime();}
     const html=component==='home'?home.homePage():component==='avatars'?care.petAvatarPage('jojo-demo'):component==='profile'?care.petProfileOverviewPage('jojo-demo'):component==='edit-profile'?profile.petProfileEditPage({petId:'jojo-demo'}):component==='chat'?chat.petAssistantPage('jojo-demo'):component==='nutritionist'?ai.aiNutritionistPage():component==='food-water'?care.petRecordPage('jojo-demo'):component==='local-finder'?finder.localFinderPage():admin.adminPortalPage();
     document.querySelector('#app').innerHTML=loading.imageLoadingMarkup(html);
     await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
     const visible=[...document.images].filter(i=>{const b=i.getBoundingClientRect();return b.width&&b.height&&b.x<innerWidth&&b.y<innerHeight&&b.right>0&&b.bottom>0;});
     // Eager promotion and ResizeObserver may select a new responsive source.
     // Wait for that source to settle before invoking decode (which rejects
     // if the selected request is replaced while its promise is outstanding).
     visible.forEach(i=>{i.loading='eager';});
     await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
     const deadline=performance.now()+10000;
     while(visible.some(i=>!i.complete||!i.naturalWidth)){
      if(performance.now()>deadline)throw Error('Decode timeout '+component+' '+JSON.stringify(visible.filter(i=>!i.complete||!i.naturalWidth).map(i=>({src:i.src,currentSrc:i.currentSrc,complete:i.complete}))));
      await new Promise(r=>setTimeout(r,20));
     }
     await Promise.all(visible.map(i=>i.decode()));await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
     const images=[...document.images].map(i=>({width:i.getBoundingClientRect().width,height:i.getBoundingClientRect().height,x:i.getBoundingClientRect().x,y:i.getBoundingClientRect().y,src:i.getAttribute('src'),currentSrc:i.currentSrc,loading:i.loading}));
     const background=document.querySelector('.mobile-home')?getComputedStyle(document.querySelector('.mobile-home'),'::before').backgroundImage:'';
     return{images,background};
    },{label,component});geometries[label][component]=measured.images;
    if(label==='after'&&component==='home')results.resources.push({viewport,dpr,background:measured.background,mascot:measured.images.find(i=>i.src?.includes('Furgo%20Assistant%20Dog'))?.currentSrc});
   }
   if(label==='after'){
    const compatibility=await page.evaluate(async()=>{
     const {loadPetProfiles,petAvatarUrl}=await import('./js/pages/home.js'),{petAvatarPage}=await import('./js/pages/pet-care-pages.js'),{imageLoadingMarkup}=await import('./js/image-loading.js'),{setPublicImage}=await import('./js/public-images.js');
     sessionStorage.setItem('furgo-demo-user-profile',JSON.stringify({id:'image-owner'}));const key='furgo-demo-pet-profiles-user-image-owner',raw=JSON.stringify([{id:'legacy-pet',name:'Test Pet',species:'Dog',avatar:'Image/Pet%20Assistant%20Library/Husky.png',avatarPath:'builtin:Image/Pet%20Assistant%20Library/Husky.png',profilePictureMode:'avatar'}]);localStorage.setItem(key,raw);
     const pet=loadPetProfiles()[0];document.querySelector('#app').innerHTML=imageLoadingMarkup(petAvatarPage('legacy-pet'));await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
     const selected=document.querySelector('input[name="pet-avatar-choice"]:checked')?.value,preview=document.querySelector('[data-pet-avatar-current-preview]');await preview.decode();
     const image=document.createElement('img');image.style.width='100px';document.querySelector('#app').append(image);setPublicImage(image,'Image/Icon/Furgo-Pet-Assistant-Default-Avatar.png');await image.decode();const aliasResolved=image.src.endsWith('Furgo%20Assistant%20Dog.webp');
     setPublicImage(image,'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7');await image.decode();const privateSwitch=!image.hasAttribute('srcset')&&!image.hasAttribute('sizes');
     return{selected,avatar:petAvatarUrl(pet),pathUnchanged:pet.avatarPath==='builtin:Image/Pet%20Assistant%20Library/Husky.png',rawStorageUnchanged:localStorage.getItem(key)===raw,aliasResolved,privateSwitch,loaded:preview.naturalWidth>0};
    });assert.equal(compatibility.selected,'free:husky');assert.ok(compatibility.pathUnchanged&&compatibility.rawStorageUnchanged&&compatibility.aliasResolved&&compatibility.privateSwitch&&compatibility.loaded);results.compatibility.push({viewport,dpr,...compatibility});
   }
   assert.deepEqual(errors,[],`${label} browser errors`);assert.deepEqual(oldRequests,[],'new runtime must not request removed PNG paths');await context.close();
  }
  for(const component of Object.keys(geometries.before)){
   const before=geometries.before[component],after=geometries.after[component];assert.equal(after.length,before.length,component+' image count');
   for(let i=0;i<before.length;i++)for(const field of ['width','height','x','y'])assert.ok(Math.abs(before[i][field]-after[i][field])<1,`${component} ${viewport}@${dpr} image ${i} ${field}: ${before[i][field]} → ${after[i][field]}`);
   results.geometry.push({viewport,dpr,component,images:after.length,identical:true});
  }
  console.log('layout, sources and legacy selections passed',viewport,dpr);
 }
 // Actual anonymous startup plus worker alias/offline behavior.
 const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:3}),page=await context.newPage(),startupErrors=[];page.on('pageerror',e=>startupErrors.push(e.message));
 await page.goto(origin+'/');await page.locator('[data-auth-form="login"]').waitFor({timeout:30000});await page.locator('#furgo-startup-shell').waitFor({state:'hidden'});await page.evaluate(()=>navigator.serviceWorker.ready);await page.reload();await page.locator('[data-auth-form="login"]').waitFor();
 const aliases=await page.evaluate(async aliases=>{const proofs=[];for(const [old,target]of Object.entries(aliases)){const response=await fetch(old);const blob=await response.blob();const bitmap=await createImageBitmap(blob);proofs.push({old,target,ok:response.ok,type:blob.type,width:bitmap.width,height:bitmap.height});bitmap.close();}return proofs;},plan.aliases);assert.ok(aliases.every(p=>p.ok&&p.type==='image/webp'&&p.width>0));results.compatibility.push({worker_legacy_aliases:aliases});
 await context.setOffline(true);await page.reload({waitUntil:'domcontentloaded'});await page.locator('[data-auth-form="login"]').waitFor({timeout:20000});const oldOffline=await page.evaluate(async()=>{const r=await fetch('Image/Pet%20Assistant%20Library/Husky.png');return r.ok&&(await r.blob()).type==='image/webp';});assert.equal(oldOffline,true);await context.setOffline(false);assert.deepEqual(startupErrors,[]);results.startup.push({cold:true,warm:true,cachedOffline:true,legacyAliasOffline:true,noPageErrors:true});await context.close();
 results.referencesVerified=true;
 }finally{await browser.close();fs.writeFileSync(path.join(out,'browser-verification.json'),JSON.stringify(results,null,2)+'\n');}
 console.log(JSON.stringify({cases:results.geometry.length,imageComparisons:results.geometry.reduce((n,r)=>n+r.images,0),startup:results.startup,aliasChecks:Object.keys(plan.aliases).length,referencesVerified:results.referencesVerified}));
})().catch(e=>{console.error(e);process.exitCode=1;});
