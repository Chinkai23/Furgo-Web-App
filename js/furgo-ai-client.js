import { captureCloudSession } from './app-data-sync.js';

export function createAiClient(supabase, service) {
  const endpoint = service === 'pet_assistant' ? 'pet-assistant-chat' : 'ai-nutritionist-chat';
  const owner = async () => { const {data,error}=await supabase.auth.getUser(); if(error||!data?.user?.id)throw new Error('Please sign in again.'); return data.user.id; };
  const isOwner = async id => {const {data}=await supabase.auth.getSession();return Boolean(id&&data?.session?.user?.id===id);};
  const invoke = async body => {
    const {data,error}=await supabase.functions.invoke(endpoint,{body});
    if(error||data?.error){
      const failure=new Error('AI service is unavailable. Check the saved response before trying again.');
      // Only explicit pre-admission rejections confirm that no request was submitted.
      // Generic 400/request_unavailable and transport errors remain uncertain.
      const response=error?.context;
      if(response instanceof Response){try{const detail=await response.clone().json();failure.submissionRejected=(response.status===401&&detail?.error==='unauthorized')||(response.status===403&&['pet_profile_required','pet_context_unavailable'].includes(detail?.error))||(response.status===413&&detail?.error==='invalid_request')||(response.status===400&&detail?.error==='invalid_request')||(response.status===503&&['service_unavailable','image_execution_unavailable'].includes(detail?.error));}catch{/* No authoritative rejection proof. */}}
      throw failure;
    }return data;
  };
  async function guarded(body){const session=captureCloudSession(),id=await owner();const data=await invoke(body);if(!session()||!await isOwner(id))throw new Error('The sign-in session changed.');return data;}
  async function control(name,requestId,conversationId,petId){const session=captureCloudSession(),id=await owner();const {data,error}=await supabase.rpc(name,{p_request:requestId,p_service:service,p_conversation:conversationId,p_pet:petId??null});if(error||!session()||!await isOwner(id))throw new Error('Saved response unavailable or no longer authorized.');return data;}
  function remember(id,pet,ref){try{sessionStorage.setItem(`furgo-ai-pending:${id}:${service}:${pet||'none'}`,JSON.stringify(ref));}catch{/* Server discovery is authoritative. */}}
  return {
    owner,isOwner,
    emergency:message=>guarded({action:'emergency_check',message}),
    prepare:input=>guarded({...input,service,continuationAction:input.action,action:'prepare_images'}),
    resolveAction:(actionId,petId,targetId,category)=>guarded({action:'resolve_action',actionId,petId,targetId,category}),
    async send({petId,mode='instant',message,clientRequestId=crypto.randomUUID(),parentId,action,imageIds,preparedRequestId,preparedConversationId,timeZone,location},onEvent){
      const session=captureCloudSession();let id;try{id=await owner();}catch{const error=new Error('Please sign in again.');error.submissionRejected=true;throw error;}const valid=async()=>session()&&await isOwner(id);
      const data=await invoke({service,petId,mode,message,clientRequestId,parentId,action,...(timeZone?{timeZone}:{}),...(location?{location}:{}),...(imageIds?.length?{imageIds,preparedRequestId,preparedConversationId}:{})});
      if(!await valid())throw new Error('The sign-in session changed.');
      const emit=async event=>{if(!await valid())throw new Error('The sign-in session changed.');if(event.type==='request'){if(Object.hasOwn(event,'petId'))petId=event.petId||undefined;remember(id,petId,{requestId:event.id,conversationId:event.conversationId,petId});}await onEvent?.(event);};
      if(!(data instanceof Response)){
        if(data?.request_id)await emit({type:'request',id:data.request_id,conversationId:data.conversation_id,...(Object.hasOwn(data,'pet_id')?{petId:data.pet_id}:{})});
        if(data?.metadata)await emit({type:'metadata',metadata:data.metadata});
        if(data?.reply)await emit({type:'text',text:data.reply});return data;
      }
      if(!data.body)throw new Error('Response unavailable.');
      const reader=data.body.getReader(),decoder=new TextDecoder();let pending='';
      try{for(;;){const {value,done}=await reader.read();pending+=decoder.decode(value,{stream:!done});if(pending.length>65536)throw new Error('Response frame unavailable.');let match;
        while((match=/\r?\n\r?\n/.exec(pending))){const frame=pending.slice(0,match.index);pending=pending.slice(match.index+match[0].length);const lines=frame.split(/\r?\n/).filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trimStart());if(!lines.length)continue;const event=JSON.parse(lines.join('\n'));await emit(event);if(event.type==='state'||event.type==='error'){await reader.cancel().catch(()=>{});return event;}}
        if(done)break;}
        throw new Error('Connection interrupted. Check the saved response; no new request has been sent.');
      }finally{reader.releaseLock();}
    },
    status:(requestId,conversationId,petId)=>control('furgo_ai_request_status',requestId,conversationId,petId),
    stop:(requestId,conversationId,petId)=>control('furgo_ai_stop_request',requestId,conversationId,petId),
    pending:(conversationId,petId)=>guarded({action:'pending',conversationId,petId}),
    async image(operation,id,file,requestId){const session=captureCloudSession(),identity=await owner();const {data,error}=await supabase.functions.invoke('furgo-ai-image',{method:'POST',headers:{'x-furgo-operation':operation,'x-furgo-image-id':id,...(requestId?{'x-furgo-request-id':requestId}:{})},...(file?{body:file}:{})});if(!session()||!await isOwner(identity))throw new Error('The sign-in session changed.');if(error||!data||data.error)throw new Error('Image unavailable. An interrupted upload may still require server cleanup.');return data;},
    async saved(petId){try{return JSON.parse(sessionStorage.getItem(`furgo-ai-pending:${await owner()}:${service}:${petId||'none'}`)||'null');}catch{return null;}},
    async forget(petId){sessionStorage.removeItem(`furgo-ai-pending:${await owner()}:${service}:${petId||'none'}`);}
  };
}
