import{state,save,sql,quote,http,rpc,close,randomUUID,assert}from'./furgo_wp06c5_http.mjs';
try{
 for(const role of ['owner','poor','other','director'])if(!state.actors[role]){
  const email='c5-'+role+'@example.test',password='C5-'+randomUUID()+'!';const r=await http('/auth/v1/admin/users',{as:'service',method:'POST',body:{email,password,email_confirm:true}});assert.equal(r.status,200);const login=await http('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}});assert.equal(login.status,200);const id=login.data.user.id,pet=randomUUID();state.actors[role]={id,email,password,pet,token:login.data.access_token};save();sql(`insert into furgo_registration.legacy_accounts(user_id)values('${id}');insert into public.pet_profiles(id,user_id,name,species,weight_kg,birth_date,birth_date_type,neutered)values('${pet}','${id}','C5_${role}_PET1','Dog',10,'2020-01-01','birthday',true);insert into furgo_ai.energy_wallets(user_id,service_id,balance)values('${id}','pet_assistant',${role==='poor'?0:1000}),('${id}','nutritionist',${role==='poor'?0:1000})`);
 }
 const a=state.actors;if(!state.configured){sql(`insert into public.user_roles(user_id,role)values('${a.director.id}','admin')on conflict do nothing;insert into public.portal_access(user_id,level)values('${a.director.id}','director')on conflict(user_id)do nothing`);
  if(sql('select active_version is not null from furgo_ai.fx_state where singleton')!=='t'){const fx=await rpc('furgo_ai_override_fx',[4.5,null],'director');assert.equal(fx.status,200,JSON.stringify(fx.data));}
  const modes=[{mode:'instant',model_id:'gpt-6-luna',reasoning:'none',display_name:'Instant',enabled:true},{mode:'think',model_id:'gpt-6.1-terra',reasoning:'low',display_name:'Think',enabled:true}];
  for(const service of ['pet_assistant','nutritionist']){
   if(sql('select version from furgo_ai.consent_required where service_id='+quote(service))!=='c5-v1'){const r=await rpc('furgo_ai_publish_consent',[service,'c5-v1','Synthetic C5 disclosure',null],'director');assert.equal(r.status,204,JSON.stringify(r.data));}
   let version=Number(sql('select active_version from furgo_ai.services where service_id='+quote(service)));
   if(version===1){const r=await rpc('furgo_ai_configure',[service,version,'all',modes],'director');assert.equal(r.status,200,JSON.stringify(r.data));version=Number(r.data);}
   const pricing=sql('select pricing_version from furgo_ai.config_versions where service_id='+quote(service)+'and version='+version);
   if(!pricing){const r=await rpc('furgo_ai_activate_pricing',[service,version,1],'director');assert.equal(r.status,200,JSON.stringify(r.data));}
   for(const role of Object.keys(a)){const r=await rpc('furgo_ai_set_consent',[service,'c5-v1',true,true],role);assert.equal(r.status,200,JSON.stringify(r.data))}
  }
  sql('update furgo_ai.image_capacity set limit_bytes=67108864');state.configured=true;save();
 }
 for(const role of Object.keys(a)){const r=await http('/auth/v1/user',{as:role});assert.equal(r.status,200)}
 console.log('C5 real sessions, accepted pricing/FX snapshots and explicit synthetic wallet balances ready');
}finally{close()}
