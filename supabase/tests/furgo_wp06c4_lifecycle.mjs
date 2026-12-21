import{state,save,sql,quote,http,rpc,check,begin,upload,close,assert,randomUUID,DIR,matrix,secrets,createHmac,hash}from'./furgo_wp06c4_http.mjs';import{readFileSync,writeFileSync}from'node:fs';
const passed=id=>matrix.some(x=>x.id===id&&x.passed);const run=async(id,o)=>{if(!passed(id))return check(id,o)};
const imageCall=(as,operation,id,request,body)=>http('/functions/v1/furgo-ai-image',{as,method:'POST',headers:{'x-furgo-operation':operation,'x-furgo-image-id':id,...(request?{'x-furgo-request-id':request}:{})},body});
const denial=async(label,request,image,actor='owner',deletion=false)=>{
 await run(label+'-upload',{actor,operation:'upload',scope:label,expected:400,denied:true,call:()=>imageCall(actor,'upload',deletion?image.id:randomUUID(),request.id,readFileSync(DIR+'/fixture.png'))});
 await run(label+'-bind',{actor,operation:'bind',scope:label,expected:403,denied:true,call:()=>rpc('furgo_ai_bind_images',[state.actors[actor].id,request.id,[image.id]])});
 await run(label+'-provider',{actor,operation:'provider authorize',scope:label,expected:403,denied:true,call:()=>rpc('furgo_ai_image_provider_authorize',[state.actors[actor].id,request.id,image.id])});
};
try{
 const a=state.actors,req=state.requests.primary,img=state.images.primary;assert(img);
 state.financialBaseline??=hash(sql("select jsonb_build_object('wallets',(select jsonb_agg(to_jsonb(t)order by to_jsonb(t)::text)from furgo_ai.energy_wallets t),'ledger',(select jsonb_agg(to_jsonb(t)order by to_jsonb(t)::text)from furgo_ai.financial_ledger t),'executions',(select jsonb_agg(to_jsonb(t)order by to_jsonb(t)::text)from furgo_ai.executions t),'entries',(select jsonb_agg(to_jsonb(t)order by to_jsonb(t)::text)from furgo_ai.execution_entries t))"));save();
 const [h,p]=a.owner.token.split('.');const claims=JSON.parse(Buffer.from(p,'base64url'));claims.exp=Math.floor(Date.now()/1000)-60;const ep=Buffer.from(JSON.stringify(claims)).toString('base64url'),expired=h+'.'+ep+'.'+createHmac('sha256',secrets.jwtSecret).update(h+'.'+ep).digest('base64url');
 for(const operation of ['upload','view','delete'])await run('expired-auth-'+operation,{actor:'expired real-identity JWT',operation,expected:401,denied:true,call:()=>imageCall(expired,operation,operation==='upload'?randomUUID():img.id,req.id,operation==='upload'?readFileSync(DIR+'/fixture.png'):undefined)});
 await run('expired-auth-preflight',{actor:'expired real-identity JWT',operation:'PostgREST preflight',expected:401,denied:true,call:()=>rpc('furgo_ai_image_preflight',[req.id],expired)});
 const revokedRequest=await begin('revocation','revoked');const revokedImage=await upload('revocation',revokedRequest,'revoked');
 if(!state.loggedOut){await run('revoked-before-view',{actor:'revoked account before logout',operation:'view positive control',expected:200,call:()=>imageCall('revoked','view',revokedImage.id)});const r=await http('/auth/v1/logout?scope=global',{as:'revoked',method:'POST'});assert.equal(r.status,204);state.loggedOut=true;save();}
 for(const operation of ['upload','view','delete'])await run('revoked-after-'+operation,{actor:'revoked real session',operation,expected:401,denied:true,call:()=>imageCall('revoked',operation,operation==='upload'?randomUUID():revokedImage.id,revokedRequest.id,operation==='upload'?readFileSync(DIR+'/fixture.png'):undefined)});
 await run('revoked-auth-user',{actor:'revoked real session',operation:'Auth user validation',expected:403,denied:true,call:()=>http('/auth/v1/user',{as:'revoked'})});
 const historical=await upload('historical-deletion',await begin('historical-deletion'));
 if(!state.consentSigned){const r=await imageCall('owner','view',img.id);assert.equal(r.status,200);state.consentSigned=r.data.url;save();}
 if(!state.withdrawn){const r=await rpc('furgo_ai_set_consent',['pet_assistant','c4-v1',false,false],'owner');assert.equal(r.status,200);state.withdrawn=true;save();}
 await denial('withdrawn-consent',req,img);
 await run('withdrawn-owner-view',{actor:'owner',operation:'historical view after consent withdrawal',expected:200,call:()=>imageCall('owner','view',img.id)});
 await run('withdrawn-issued-bearer-get',{actor:'issued bearer',operation:'previously issued URL retrieval after withdrawal',expected:200,call:async()=>{const u=new URL(state.consentSigned);return http(u.pathname+u.search)}});
 await run('withdrawn-owner-delete',{actor:'owner',operation:'historical delete after consent withdrawal',expected:200,call:()=>imageCall('owner','delete',historical.id)});
 if(!state.consentRestored){const r=await rpc('furgo_ai_set_consent',['pet_assistant','c4-v1',true,true],'owner');assert.equal(r.status,200);state.consentRestored=true;save();}
 const rolloutDelete=await upload('rollout-deletion',await begin('rollout-deletion'));
 const modes=[{mode:'instant',model_id:'gpt-6-luna',reasoning:'none',display_name:'Instant',enabled:true},{mode:'think',model_id:'gpt-6.1-terra',reasoning:'low',display_name:'Think',enabled:true}];
 if(!state.rolloutDisabled){const v=Number(sql("select active_version from furgo_ai.services where service_id='pet_assistant'"));const r=await rpc('furgo_ai_configure',['pet_assistant',v,'disabled',modes],'director');assert.equal(r.status,200);state.rolloutDisabled=true;save();}
 await denial('disabled-rollout',req,img);
 await run('disabled-rollout-owner-view',{actor:'owner',operation:'historical view while rollout disabled',expected:200,call:()=>imageCall('owner','view',img.id)});
 await run('disabled-rollout-owner-delete',{actor:'owner',operation:'historical delete while rollout disabled',expected:200,call:()=>imageCall('owner','delete',rolloutDelete.id)});
 if(!state.rolloutRestored){const v=Number(sql("select active_version from furgo_ai.services where service_id='pet_assistant'"));const r=await rpc('furgo_ai_configure',['pet_assistant',v,'all',modes],'director');assert.equal(r.status,200);state.rolloutRestored=true;save();}
 const expReq=await begin('attachment-expiration'),expImage=await upload('attachment-expiration',expReq);
 if(!state.attachmentAged){sql("update furgo_ai.image_attachments set expires_at=clock_timestamp()-interval '1 second' where id="+quote(expImage.id));state.attachmentAged=true;save();}
 await denial('expired-attachment',expReq,expImage,'owner',true);
 await run('expired-attachment-view',{actor:'owner',operation:'view expired attachment',expected:400,denied:true,call:()=>imageCall('owner','view',expImage.id)});
 await run('expired-attachment-delete',{actor:'owner',operation:'delete expired owned attachment',expected:200,call:()=>imageCall('owner','delete',expImage.id)});
 const deletedReq=await begin('attachment-deleted'),deletedImage=await upload('attachment-deleted',deletedReq);
 await run('owned-delete-control',{actor:'owner',operation:'delete owned ready attachment',expected:200,call:()=>imageCall('owner','delete',deletedImage.id)});
 await denial('deleted-attachment',deletedReq,deletedImage,'owner',true);
 await run('deleted-attachment-view',{actor:'owner',operation:'view deleted attachment',expected:400,denied:true,call:()=>imageCall('owner','view',deletedImage.id)});
 if(!state.requests['stale-generation']){const prior=a.owner.pet,pet=randomUUID();sql(`insert into public.pet_profiles(id,user_id,name)values('${pet}','${a.owner.id}','C4 isolated Clear Chat pet')`);a.owner.pet=pet;try{await begin('stale-generation')}finally{a.owner.pet=prior;save()}}
 const staleReq=state.requests['stale-generation'],staleImage=await upload('stale-generation',staleReq);
 if(!state.cleared){const r=await rpc('furgo_ai_clear_chat',[staleReq.conversation_id],'owner');assert.equal(r.status,200,JSON.stringify(r.data));state.cleared=true;save();}
 await denial('stale-generation',staleReq,staleImage);
 for(const operation of ['view','delete'])await run('stale-generation-'+operation,{actor:'owner',operation,expected:400,denied:true,call:()=>imageCall('owner',operation,staleImage.id)});
 await run('post-rejection-consent-status',{actor:'owner',operation:'ordinary AI consent status',expected:200,denied:true,call:()=>rpc('furgo_ai_consent_status',['pet_assistant'], 'owner')});
 console.log('C4 expiry, revocation, consent, rollout, deletion and generation checks passed');
}finally{close()}
