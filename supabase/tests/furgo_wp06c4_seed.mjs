import{state,save,sql,quote,http,rpc,signatures,check,begin,upload,close,randomUUID,assert,DIR,matrix}from'./furgo_wp06c4_http.mjs';import{writeFileSync}from'node:fs';
try{
 for(const role of ['owner','other','director','manager','executive','store','driver','revoked']){
  if(state.actors[role])continue;
  const email='c4-'+role+'@example.test',password='C4-only-'+randomUUID()+'!';const created=await http('/auth/v1/admin/users',{as:'service',method:'POST',body:{email,password,email_confirm:true}});assert.equal(created.status,200,JSON.stringify(created.data));
  const login=await http('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}});assert.equal(login.status,200,JSON.stringify(login.data));const id=login.data.user.id;state.actors[role]={id,email,password,token:login.data.access_token,refresh:login.data.refresh_token,pet:randomUUID()};save();
  sql(`insert into furgo_registration.legacy_accounts(user_id)values('${id}');insert into public.pet_profiles(id,user_id,name)values('${state.actors[role].pet}','${id}','C4 synthetic ${role}')`);
 }
 const a=state.actors;state.outlet??=randomUUID();save();
 sql(`insert into public.admin_outlets(id,name,shortform)values('${state.outlet}','C4 Outlet','C4QA')on conflict(id)do nothing;`);
 for(const role of ['director','manager','executive','driver'])sql(`insert into public.user_roles(user_id,role)values('${a[role].id}','${role==='director'?'admin':role==='driver'?'driver':'staff'}')on conflict do nothing`);
 for(const role of ['director','manager','executive'])sql(`insert into public.portal_access(user_id,level,outlet_id)values('${a[role].id}','${role}',${role==='director'?'null':quote(state.outlet)})on conflict(user_id)do nothing`);
 sql(`insert into public.marketplace_supplier_access(supplier_user_id,supplier_name)values('${a.store.id}','C4 Store')on conflict do nothing`);
 state.store??=randomUUID();save();sql(`insert into public.marketplace_stores(id,store_key,store_name)values('${state.store}','c4 store','C4 Store')on conflict do nothing;insert into public.marketplace_store_account_history(user_id,store_id)values('${a.store.id}','${state.store}')on conflict(user_id)do update set store_id=excluded.store_id,removed_at=null`);
 if(!state.configured){
  const modes=[{mode:'instant',model_id:'gpt-6-luna',reasoning:'none',display_name:'Instant',enabled:true},{mode:'think',model_id:'gpt-6.1-terra',reasoning:'low',display_name:'Think',enabled:true}];
  for(const service of ['pet_assistant','nutritionist']){
   let r;if(sql('select version from furgo_ai.consent_required where service_id='+quote(service))!=='c4-v1'){r=await rpc('furgo_ai_publish_consent',[service,'c4-v1','Synthetic C4 acceptance',null],'director');assert.equal(r.status,204,JSON.stringify(r.data));}
   const version=Number(sql('select active_version from furgo_ai.services where service_id='+quote(service)));
   r=await rpc('furgo_ai_configure',[service,version,'all',modes],'director');assert.equal(r.status,200,JSON.stringify(r.data));
   for(const role of Object.keys(a)){r=await rpc('furgo_ai_set_consent',[service,'c4-v1',true,true],role);assert.equal(r.status,200,JSON.stringify(r.data))}
  }
  state.configured=true;save();
 }
 sql(`insert into public.marketplace_orders(id,user_id,reference,status,payment_status,outlet,total)values('c4-order','${a.owner.id}','c4-order','Shipped','Paid','C4 Outlet',15)on conflict do nothing;insert into public.marketplace_order_items(order_id,line_number,item)values('c4-order',1,'{"supplierId":"C4 Store","name":"Synthetic item","quantity":1}')on conflict do nothing;`);
 if(!state.booking){sql(`insert into public.grooming_bookings(user_id,reference,outlet,appointment_date,appointment_time,status,details)values('${a.owner.id}','c4-booking','C4 Outlet',current_date+1,'10:00','Pending / Confirmed','{"includeTaxi":true,"petId":"${a.owner.pet}"}')`);state.booking=true;save()}
 sql("update furgo_ai.image_capacity set limit_bytes=67108864 where limit_bytes=0 and reserved_bytes=0");
 for(const role of Object.keys(a))if(!matrix.some(x=>x.id==='auth-valid-'+role&&x.passed))await check('auth-valid-'+role,{actor:role,operation:'Auth user positive control',expected:200,call:()=>http('/auth/v1/user',{as:role})});
 writeFileSync(new URL('../WP06C4_RPC_CATALOG.json',import.meta.url),JSON.stringify(signatures,null,2)+'\n');
 const request=await begin('primary');const image=await upload('primary',request);
 const sign=await check('owner-sign-primary',{actor:'owner',operation:'signed URL',expected:200,call:()=>http('/functions/v1/furgo-ai-image',{as:'owner',method:'POST',headers:{'x-furgo-operation':'view','x-furgo-image-id':image.id}})});
 state.signed={url:sign.data.url,issuedAt:Date.now()};save();const u=new URL(sign.data.url);const claims=JSON.parse(Buffer.from(u.searchParams.get('token').split('.')[1],'base64url'));state.signed.claims=claims;save();assert.equal(claims.exp-claims.iat,300);
 const fetched=await check('signed-get-initial',{actor:'bearer',operation:'signed retrieval',expected:200,call:()=>http(u.pathname+u.search)});assert.equal(fetched.headers['content-type'],'image/jpeg');assert(!fetched.bytes.includes(Buffer.from('SYNTHETIC_PRIVATE')));
 writeFileSync(DIR+'/processed.jpg',fetched.bytes);
 await check('bind-owner-control',{actor:'trusted owner context',operation:'bind',expected:200,call:()=>rpc('furgo_ai_bind_images',[a.owner.id,request.id,[image.id]])});
 await check('provider-owner-control',{actor:'trusted owner context',operation:'provider authorize',expected:200,denied:true,call:()=>rpc('furgo_ai_image_provider_authorize',[a.owner.id,request.id,image.id])});
 console.log('Real Auth identities, staff roles, actual upload/sign/retrieval/binding/provider positive controls established');
}finally{close()}
