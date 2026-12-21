import{state,save,sql,quote,http,rpc,signatures,check,begin,upload,close,assert,randomUUID,DIR,matrix}from'./furgo_wp06c4_http.mjs';import{readFileSync,writeFileSync}from'node:fs';
const passed=id=>matrix.some(x=>x.id===id&&x.passed);const run=async(id,options)=>{if(!passed(id))return check(id,options)};
const imageCall=(actor,operation,image,request,body)=>http('/functions/v1/furgo-ai-image',{as:actor,method:'POST',headers:{'x-furgo-operation':operation,'x-furgo-image-id':image,...(request?{'x-furgo-request-id':request}:{})},body});
try{
 assert(state.images.primary,'Seed positive controls must pass first');const a=state.actors,img=state.images.primary,req=state.requests.primary;
 const catalog=JSON.parse(sql("select jsonb_agg(jsonb_build_object('table',c.relname,'anon',has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE'),'authenticated',has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE'))order by c.relname)from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='furgo_ai'and c.relkind='r'and(c.relname like 'image_%' or c.relname in ('requests','executions','execution_entries','financial_ledger','energy_wallets'))"));assert(catalog.every(t=>!t.anon&&!t.authenticated));writeFileSync(new URL('../WP06C4_TABLE_ACL.json',import.meta.url),JSON.stringify(catalog,null,2)+'\n');
 for(const role of ['owner','other','director','manager','executive','store','driver']){
  const path=role==='store'?'/rest/v1/rpc/get_marketplace_supplier_orders':role==='other'?'/rest/v1/pet_profiles?user_id=eq.'+a.other.id+'&select=id':'/rest/v1/grooming_bookings?reference=eq.c4-booking&select=id,reference,details';
  await run('portal-positive-'+role,{actor:role,operation:'ordinary portal read positive control',expected:200,denied:true,call:async()=>{const r=await http(path,{as:role,...(role==='store'?{method:'POST',body:{}}:{})});assert.equal(r.status,200,role+' portal '+JSON.stringify(r.data));assert(Array.isArray(r.data)&&r.data.length>0,role+' portal must return actual authorized records');if(role==='store')assert(JSON.stringify(r.data).includes('c4-order'),'Store fixture must relate to owner order');for(const image of Object.values(state.images))assert(!r.bytes.includes(Buffer.from(image.object_path)));return r;}});
 }
 for(const role of ['none','invalid','other','director','manager','executive','store','driver']){
  const actor=role==='invalid'?'invalid.jwt.value':role;
  for(const op of ['upload','view','delete'])await run(role+'-'+op+'-owner-image',{actor:role,operation:op,scope:'owner foreign image/request',expected:role==='none'||role==='invalid'?401:400,denied:true,call:()=>imageCall(actor,op,op==='upload'?randomUUID():img.id,req.id,op==='upload'?readFileSync(DIR+'/fixture.png'):undefined)});
  if(!['none','invalid'].includes(role)){
   await run(role+'-trusted-context-bind',{actor:role,operation:'bind trusted actor',scope:'owner foreign request',expected:403,denied:true,call:()=>rpc('furgo_ai_bind_images',[a[role].id,req.id,[img.id]])});
   await run(role+'-trusted-context-provider',{actor:role,operation:'provider authorize trusted actor',scope:'owner foreign image',expected:403,denied:true,call:()=>rpc('furgo_ai_image_provider_authorize',[a[role].id,req.id,img.id])});
  }
 }
 // Every image-specific public overload is catalogued and exercised with its exact argument names.
 const privileged=signatures.filter(f=>!f.authenticated&&f.service&&(f.name.includes('image')||f.name==='furgo_ai_reconciliation_read'));
 for(const role of ['anon','owner','other','director','manager','executive','store','driver'])for(const f of privileged){
  const body=Object.fromEntries((f.args||[]).slice(0,f.n).map(k=>[k,null]));
  await run(role+'-rpc-'+f.name+'-'+f.n,{actor:role,operation:f.name,scope:'privileged RPC denial; exact catalog signature',expected:[401,403,404],denied:true,call:()=>rpc(f.name,body,role)});
 }
 for(const role of ['anon','owner','other','director','manager','executive','store','driver']){
  for(const table of catalog.filter(t=>t.table.startsWith('image_'))){await run(role+'-private-table-'+table.table,{actor:role,operation:'SELECT '+table.table,scope:'private schema',expected:406,denied:true,call:()=>http('/rest/v1/'+table.table+'?select=*',{as:role,headers:{'Accept-Profile':'furgo_ai'}})});}
  for(const method of ['POST','PATCH','DELETE'])await run(role+'-private-table-'+method,{actor:role,operation:method+' image_attachments',scope:'private schema write',expected:406,denied:true,call:()=>http('/rest/v1/image_attachments?id=eq.'+img.id,{as:role,method,headers:{'Content-Profile':'furgo_ai'},...(method==='DELETE'?{}:{body:{id:img.id}})})});
  await run(role+'-private-list',{actor:role,operation:'Storage object listing',expected:[200,400,401,403],denied:true,call:async()=>{const r=await http('/storage/v1/object/list/furgo-ai-images',{as:role,method:'POST',body:{prefix:'',limit:100,offset:0}});if(r.status===200)assert.deepEqual(r.data,[]);return r}});
  await run(role+'-bucket-list',{actor:role,operation:'Storage bucket listing',expected:[200,400,401,403],denied:true,call:async()=>{const r=await http('/storage/v1/bucket',{as:role});if(r.status===200)assert(!r.data.some(b=>b.id==='furgo-ai-images'));return r}});
  await run(role+'-private-get',{actor:role,operation:'Storage authenticated/unsigned object GET',expected:[400,401,403,404],denied:true,call:()=>http('/storage/v1/object/furgo-ai-images/'+img.object_path,{as:role})});
  await run(role+'-storage-direct-write',{actor:role,operation:'Storage direct upload',expected:[400,401,403],denied:true,call:()=>http('/storage/v1/object/furgo-ai-images/'+img.object_path,{as:role,method:'POST',body:readFileSync(DIR+'/fixture.png'),headers:{'content-type':'image/png','x-upsert':'true'}})});
  await run(role+'-storage-direct-delete',{actor:role,operation:'Storage direct delete',expected:[200,400,401,403],denied:true,call:()=>http('/storage/v1/object/furgo-ai-images',{as:role,method:'DELETE',body:{prefixes:[img.object_path]}})});
 }
 await run('public-storage-denied',{actor:'none',operation:'Storage public URL',expected:[400,403,404],denied:true,call:()=>http('/storage/v1/object/public/furgo-ai-images/'+img.object_path)});
 await run('monitoring-aggregate-control',{actor:'service monitor',operation:'accounting',expected:200,denied:true,call:async()=>{const r=await rpc('furgo_ai_image_accounting',[]);for(const x of Object.values(state.images))assert(!r.bytes.includes(Buffer.from(x.object_path)));assert(!r.bytes.includes(Buffer.from('SYNTHETIC_PRIVATE')));return r}});
 for(const [label,role,service] of [['same-conversation-new-request','owner','pet_assistant'],['cross-service','owner','nutritionist'],['cross-customer','other','pet_assistant']]){
  const target=await begin(label,role,service);
  for(const op of ['bind','provider'])await run(label+'-'+op,{actor:role,operation:op,scope:label,expected:403,denied:true,call:()=>op==='bind'?rpc('furgo_ai_bind_images',[a[role].id,target.id,[img.id]]):rpc('furgo_ai_image_provider_authorize',[a[role].id,target.id,img.id])});
 }
 if(!state.requests['cross-conversation']){const pet=randomUUID();sql(`insert into public.pet_profiles(id,user_id,name)values('${pet}','${a.owner.id}','C4 second conversation pet')`);const prior=a.owner.pet;a.owner.pet=pet;try{await begin('cross-conversation')}finally{a.owner.pet=prior;save()}}
 const target=state.requests['cross-conversation'];assert.notEqual(target.conversation_id,req.conversation_id);
 for(const op of ['bind','provider'])await run('cross-conversation-'+op,{actor:'owner',operation:op,scope:'cross-conversation',expected:403,denied:true,call:()=>op==='bind'?rpc('furgo_ai_bind_images',[a.owner.id,target.id,[img.id]]):rpc('furgo_ai_image_provider_authorize',[a.owner.id,target.id,img.id])});
 const before=m=>m;console.log('C4 matrix accepted cases:',matrix.filter(x=>x.passed).length,'privileged signatures:',privileged.length);
}finally{close()}
