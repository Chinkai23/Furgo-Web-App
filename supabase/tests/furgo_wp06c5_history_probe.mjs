// Fresh-session history discovery: no cached image IDs are used to issue viewing requests.
import{state,http,rpc,close,assert,sql,hash}from'./furgo_wp06c5_http.mjs';import{readFileSync,writeFileSync}from'node:fs';
const phase=process.env.C5_HISTORY_PHASE||'before';
try{
 const cases=JSON.parse(readFileSync(new URL('../WP06C5_CONNECTED_RESULTS.json',import.meta.url))).cases,first=cases.find(x=>x.label==='pa_instant');assert(first);
 const a=state.actors.owner,login=await http('/auth/v1/token?grant_type=password',{method:'POST',body:{email:a.email,password:a.password}});assert.equal(login.status,200);const token=login.data.access_token;
 const conversations=await rpc('furgo_ai_conversations',['pet_assistant'],token);assert.equal(conversations.status,200);assert(conversations.data.some(c=>c.id===first.conversation));
 const history=await rpc('furgo_ai_history',[first.conversation,null],token);assert.equal(history.status,200);const message=history.data.find(m=>m.request_id===first.request&&m.role==='user');assert(message);
 const result={phase,conversationListHTTP:200,historyHTTP:200,userMessagePresent:true,expectedImageCount:first.images.length,actualImageIds:message.image_ids??null,messageKeys:Object.keys(message),associationPresent:Array.isArray(message.image_ids)&&message.image_ids.length===first.images.length};
 if(phase==='before'){assert.equal(result.associationPresent,false,'Expected reproducible missing association before correction');}
 else{
  assert.deepEqual(message.image_ids,first.images);const before=sql('select balance::text from furgo_ai.energy_wallets where user_id=\''+a.id+'\'and service_id=\'pet_assistant\'');
  for(const id of message.image_ids){const signed=await http('/functions/v1/furgo-ai-image',{as:token,method:'POST',headers:{'x-furgo-operation':'view','x-furgo-image-id':id}});assert.equal(signed.status,200);const u=new URL(signed.data.url),image=await http(u.pathname+u.search);assert.equal(image.status,200);assert.equal(image.headers['content-type'],'image/jpeg');result.retrievedImageSha256=hash(image.bytes)}
  assert.equal(sql('select balance::text from furgo_ai.energy_wallets where user_id=\''+a.id+'\'and service_id=\'pet_assistant\''),before);
  const text=cases.find(x=>x.label==='text_only');const plain=history.data.find(m=>m.request_id===text.request&&m.role==='user');assert(plain&&!Object.hasOwn(plain,'image_ids'));
  const other=state.actors.other,auth=await http('/auth/v1/token?grant_type=password',{method:'POST',body:{email:other.email,password:other.password}});assert.equal(auth.status,200);const denied=await rpc('furgo_ai_history',[first.conversation,null],auth.data.access_token);assert.equal(denied.status,403);result.foreignHistoryHTTP=denied.status;result.textOnlyShapePreserved=true;
  const triple=cases.find(x=>x.label==='pa_think'),tripleMessage=history.data.find(m=>m.request_id===triple.request&&m.role==='user');assert.deepEqual(tripleMessage.image_ids,triple.images);result.orderedThreeImagesPreserved=true;
 }
 writeFileSync(new URL('../WP06C5_HISTORY_DISCOVERY_'+phase.toUpperCase()+'.json',import.meta.url),JSON.stringify(result,null,2)+'\n');console.log('History discovery '+phase+': '+result.associationPresent);
}finally{close()}
