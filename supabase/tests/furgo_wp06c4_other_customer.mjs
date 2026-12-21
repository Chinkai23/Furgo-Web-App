import{state,save,http,rpc,check,begin,upload,close,assert,randomUUID,DIR,matrix}from'./furgo_wp06c4_http.mjs';import{readFileSync,writeFileSync}from'node:fs';
const run=async(id,o)=>{if(!matrix.some(r=>r.id===id&&r.passed))return check(id,o)};
try{
 const a=state.actors,request=await begin('cross-customer','other'),image=await upload('other-customer',request,'other');
 await run('other-customer-preflight-positive',{actor:'other',operation:'own request preflight',expected:200,denied:true,call:()=>rpc('furgo_ai_image_preflight',[request.id],'other')});
 const signed=await run('other-customer-sign-positive',{actor:'other',operation:'own signed URL',expected:200,call:()=>http('/functions/v1/furgo-ai-image',{as:'other',method:'POST',headers:{'x-furgo-operation':'view','x-furgo-image-id':image.id}})});
 if(signed){state.otherSignedURL=signed.data.url;save();}
 await run('other-customer-signed-get',{actor:'other bearer',operation:'own signed retrieval',expected:200,call:async()=>{const u=new URL(state.otherSignedURL),r=await http(u.pathname+u.search);assert.equal(r.headers['content-type'],'image/jpeg');assert.deepEqual(r.bytes,readFileSync(DIR+'/processed.jpg'));return r}});
 await run('other-customer-bind-positive',{actor:'trusted other context',operation:'own bind',expected:200,call:()=>rpc('furgo_ai_bind_images',[a.other.id,request.id,[image.id]])});
 await run('other-customer-provider-positive',{actor:'trusted other context',operation:'own provider authorization',expected:200,denied:true,call:()=>rpc('furgo_ai_image_provider_authorize',[a.other.id,request.id,image.id])});
 for(const operation of ['upload','view','delete'])await run('owner-cannot-other-'+operation,{actor:'owner',operation,scope:'reverse cross-customer',expected:400,denied:true,call:()=>http('/functions/v1/furgo-ai-image',{as:'owner',method:'POST',headers:{'x-furgo-operation':operation,'x-furgo-image-id':operation==='upload'?randomUUID():image.id,'x-furgo-request-id':request.id},...(operation==='upload'?{body:readFileSync(DIR+'/fixture.png')}:{})})});
 for(const operation of ['bind','provider'])await run('owner-cannot-other-'+operation,{actor:'trusted owner context',operation,scope:'reverse cross-customer',expected:403,denied:true,call:()=>operation==='bind'?rpc('furgo_ai_bind_images',[a.owner.id,request.id,[image.id]]):rpc('furgo_ai_image_provider_authorize',[a.owner.id,request.id,image.id])});
 console.log('Independent second-customer positive controls and reverse ownership denials passed');
}finally{close()}
