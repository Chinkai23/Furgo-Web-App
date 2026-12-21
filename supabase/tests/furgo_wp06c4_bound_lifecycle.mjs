import{state,save,sql,quote,http,rpc,check,begin,upload,close,assert,randomUUID,matrix}from'./furgo_wp06c4_http.mjs';
const run=async(id,o)=>{if(!matrix.some(r=>r.id===id&&r.passed))return check(id,o)};
const imageCall=(operation,id)=>http('/functions/v1/furgo-ai-image',{as:'owner',method:'POST',headers:{'x-furgo-operation':operation,'x-furgo-image-id':id}});
try{
 const a=state.actors.owner;
 for(const kind of ['expiry','deletion','generation']){
  const label='bound-'+kind;
  if(kind==='generation'&&!state.requests[label]){const prior=a.pet,pet=randomUUID();sql(`insert into public.pet_profiles(id,user_id,name)values('${pet}','${a.id}','C4 bound-generation isolated pet')`);a.pet=pet;try{await begin(label)}finally{a.pet=prior;save()}}
  const req=await begin(label),image=await upload(label,req);
  await run(label+'-bind-before',{actor:'trusted owner context',operation:'bind before '+kind,expected:200,call:()=>rpc('furgo_ai_bind_images',[a.id,req.id,[image.id]])});
  await run(label+'-provider-before',{actor:'trusted owner context',operation:'provider authorization before '+kind,expected:200,denied:true,call:async()=>{const r=await rpc('furgo_ai_image_provider_authorize',[a.id,req.id,image.id]);assert.equal(r.data,true);return r}});
  if(!state[label+'-transition']){
   if(kind==='expiry')sql('update furgo_ai.image_attachments set expires_at=clock_timestamp()-interval \'1 second\' where id='+quote(image.id));
   if(kind==='deletion'){const r=await imageCall('delete',image.id);assert.equal(r.status,200)}
   if(kind==='generation'){const r=await rpc('furgo_ai_clear_chat',[req.conversation_id],'owner');assert.equal(r.status,200)}
   state[label+'-transition']=true;save();
  }
  for(const operation of ['bind','provider'])await run(label+'-'+operation+'-after',{actor:'trusted owner context',operation:operation+' after '+kind,scope:'same previously authorized bound input',expected:403,denied:true,call:()=>operation==='bind'?rpc('furgo_ai_bind_images',[a.id,req.id,[image.id]]):rpc('furgo_ai_image_provider_authorize',[a.id,req.id,image.id])});
  await run(label+'-view-after',{actor:'owner',operation:'view after '+kind,expected:400,denied:true,call:()=>imageCall('view',image.id)});
  if(kind==='expiry'){const r=await imageCall('delete',image.id);assert.equal(r.status,200)}
  if(kind==='generation'){
   const claim=await rpc('furgo_ai_image_cleanup_claim',[image.object_path,image.id]);assert.equal(claim.status,200);
   const removed=await http('/storage/v1/object/furgo-ai-images',{as:'service',method:'DELETE',body:{prefixes:[image.object_path]}});assert.equal(removed.status,200);
   const ack=await rpc('furgo_ai_image_cleanup_ack',[image.object_path,image.id,claim.data.token,claim.data.generation]);assert.equal(ack.status,200);
  }
 }
 console.log('Three bound lifecycle inputs: provider authorized before transition, binding/provider/view fenced after transition; genuine cleanup completed');
}finally{close()}
