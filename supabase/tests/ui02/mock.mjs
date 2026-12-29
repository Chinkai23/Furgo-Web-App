// Synthetic browser fixtures only. No external SDK, Auth, database or provider calls.
export const q=window.__qa={epoch:0,intervals:[],owner:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'};
const nativeInterval=window.setInterval;window.setInterval=(fn,ms)=>{if(ms===8000){q.intervals.push(fn);return q.intervals.length;}return nativeInterval(fn,ms);};
const P='cccccccc-cccc-4ccc-8ccc-cccccccccccc',C='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',R='dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const frame=x=>'data: '+JSON.stringify(x)+'\n\n';
export const wait=async predicate=>{for(let n=0;n<120;n++){if(predicate())return;await new Promise(r=>setTimeout(r,10));}throw Error('Fixture wait timed out');};
export const settle=async()=>{for(let i=0;i<12;i++)await Promise.resolve();await new Promise(r=>setTimeout(r,20));};
q.reset=()=>{q.epoch++;Object.assign(q,{sends:0,stops:0,statusCalls:0,rows:[],ref:null,controller:null,body:null,local:false,reject:false,deferReject:false,rejectNow:null,ambiguous:false,lost:false,delayReceipt:false,statusError:false,lookupError:false,lookupMissing:false,terminal:false});};
q.emit=x=>{try{q.controller?.enqueue(new TextEncoder().encode(frame(x)));}catch{/* Mock transport may already be interrupted. */}};
q.receipt=()=>q.emit({type:'request',id:q.ref?.request_id||R,conversationId:C});
q.finish=()=>{q.terminal=true;if(q.ref){Object.assign(q.ref,{state:'settled',outcome:'completed'});q.rows.push({id:'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',role:'assistant',content:'A short synthetic response, settled by the mock service.',request_id:q.ref.request_id,pet_id:P,sequence:String(q.rows.length+1)});}q.emit({type:'text',text:'A short synthetic response, settled by the mock service.'});q.emit({type:'state',state:{state:'settled',outcome:'completed'}});try{q.controller?.close();}catch{/* Mock transport already ended. */}};
q.pause=()=>{q.ref.state='paused';q.emit({type:'state',state:{state:'paused'}});q.controller.close();};
q.interrupt=()=>q.controller?.error(Error('Synthetic interrupted connection'));
q.tick=async()=>{for(const fn of q.intervals.slice())fn();await settle();};
const sdk={auth:{getUser:async()=>({data:{user:{id:q.owner}}}),getSession:async()=>({data:{session:{user:{id:q.owner}}}}),onAuthStateChange:fn=>{q.authChange=fn;return{data:{subscription:{unsubscribe(){}}}};}},rpc:async(name,args={})=>{
 if(name==='furgo_ai_chat_state'){if(args.p_client_request_id&&q.lookupError)return{error:true};return{data:{conversation_id:C,generation:'1',pet_id:P,pending:q.ref&&!q.terminal?[{...q.ref}]:[],lookup:args.p_client_request_id&&!q.lookupMissing&&q.ref?{...q.ref}:null,images_available:false},error:null};}
 if(name==='furgo_ai_history')return{data:q.rows.slice().reverse(),error:null};
 if(name==='furgo_ai_request_status'){q.statusCalls++;if(q.statusError)return{error:true};return{data:{...q.ref,conversation_id:C,pet_id:P,message:q.body?.message,stop_requested:q.stops>0,response:q.terminal?'A short synthetic response, settled by the mock service.':null},error:null};}
 if(name==='furgo_ai_stop_request'){q.stops++;q.stopId=args.p_request;return{data:true,error:null};}
 if(name==='furgo_ai_customer_status')return{data:{service:q.service,energy:'100',coins:'1',consent:{version:'local-ui02',valid:true,disclosure:'Offline synthetic UI fixture only.'},config_version:'2',modes:[{mode:'instant',display_name:'Instant',available:true},{mode:'think',display_name:'Think',available:true}],default_mode:'instant',can_generate:true,can_exchange:true,reward:{claimed:true,first_claim:true,welcome_eligible:false,claim_eligible:false}},error:null};
 if(name==='furgo_ai_exchange_status')return{data:{state:'none'},error:null};
 if(name==='furgo_ai_energy_references')return{data:{groups:[{mode:'instant',image_assisted:false,available:true,display_energy:'4'},{mode:'think',image_assisted:false,available:true,display_energy:'60'}]},error:null};
 if(name==='furgo_ai_pet_eligibility')return{data:true,error:null};
 if(name==='furgo_ai_my_pets')return{data:[{id:P,name:'Milo'}],error:null};
 if(name==='furgo_ai_confirm_nutrition_pet')return{data:true,error:null};
 throw Error('Unexpected offline RPC: '+name);
},functions:{invoke:async(endpoint,{body})=>{q.sends++;q.body=body;
 if(q.local)return{data:{local:true,reply:'Synthetic local safety guidance',metadata:{}},error:null};
 if(q.deferReject)await new Promise(resolve=>q.rejectNow=resolve);
 if(q.ambiguous)return{data:null,error:{context:new Response(JSON.stringify({error:'request_unavailable'}),{status:400})}};
 if(q.reject)return{data:null,error:{context:new Response(JSON.stringify({error:'service_unavailable'}),{status:503})}};
 if(q.lost)return{data:null,error:Error('Synthetic network uncertainty')};
 q.ref={request_id:body.parentId?'dddddddd-dddd-4ddd-8ddd-ddddddddddde':R,pet_id:P,mode:body.mode,state:'dispatched'};
 if(!body.parentId)q.rows=[{id:'ffffffff-ffff-4fff-8fff-ffffffffffff',role:'user',content:body.message,request_id:R,pet_id:P,sequence:'1'}];
 return{data:new Response(new ReadableStream({start(controller){q.controller=controller;if(!q.delayReceipt)q.receipt();}}),{headers:{'Content-Type':'text/event-stream'}}),error:null};
}}};
export async function boot(service='pet_assistant',version='after',scenario='normal'){
 q.reset();q.service=service;if(scenario==='recovered'){q.body={message:'Saved synthetic question'};q.ref={request_id:R,pet_id:P,mode:'instant',state:'dispatched'};q.rows=[{id:'ffffffff-ffff-4fff-8fff-ffffffffffff',role:'user',content:q.body.message,request_id:R,pet_id:P,sequence:'1'}];}const base=version==='before'?'/before':'';
 const page=await import(base+'/js/pages/'+(service==='pet_assistant'?'pet-assistant':'ai-nutritionist')+'.js');
 document.querySelector('#app').innerHTML=service==='pet_assistant'?page.petAssistantPage(P):page.aiNutritionistPage();
 service==='pet_assistant'?page.setupPetAssistant(sdk):page.setupAiNutritionist(sdk);
 await wait(()=>document.querySelector('.furgo-ai-mode-trigger')?.textContent==='Instant'&&!document.querySelector('[data-ai-settings]').disabled);await settle();
 if(scenario==='waiting'){const input=document.querySelector('textarea');input.value='Suggest two gentle enrichment games for my pet.';input.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('form').requestSubmit();await wait(()=>q.sends===1);await settle();}
 document.documentElement.dataset.fixtureReady='true';
}
