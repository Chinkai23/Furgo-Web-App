import { captureCloudSession } from './app-data-sync.js';

// Private chat transport. Persist only request identifiers, scoped to the signed-in user.
export function createAiClient(supabase, service) {
  const endpoint = service === 'pet_assistant' ? 'pet-assistant-chat' : 'ai-nutritionist-chat';
  const call = async body => {
    const { data, error } = await supabase.functions.invoke(endpoint, { body });
    if (error) throw new Error('AI service is unavailable right now.');
    return data;
  };
  const identity = async () => {
    const { data } = await supabase.auth.getUser();
    if (!data?.user?.id) throw new Error('Please sign in again.');
    return data.user.id;
  };
  const key = async pet => 'furgo-ai-pending:' + await identity() + ':' + service + ':' + (pet || 'none');
  return {
    owner:identity,
    async isOwner(owner) {
      const {data}=await supabase.auth.getSession();
      return Boolean(owner && data?.session?.user?.id===owner);
    },
    async send({petId, mode='instant', message, clientRequestId=crypto.randomUUID(), parentId, action}, onEvent) {
      const sessionCurrent=captureCloudSession();
      const owner=await identity();
      const current=async()=>{
        const {data}=await supabase.auth.getSession();
        return sessionCurrent() && data?.session?.user?.id===owner;
      };
      const data = await call({service, petId, mode, message, clientRequestId, parentId, action});
      if (!await current()) throw new Error('The sign-in session changed.');
      if (!(data instanceof Response)) {
        if (data?.reply) onEvent?.({type:'text',text:data.reply});
        if (data?.metadata) onEvent?.({type:'metadata',metadata:data.metadata});
        return data;
      }
      if (!data.body) throw new Error('Response unavailable.');
      const reader=data.body.getReader(), decoder=new TextDecoder();
      let pending='';
      try {
        for (;;) {
          const {value,done}=await reader.read();
          pending+=decoder.decode(value,{stream:!done}).replace(/\r\n/g,'\n');
          let end;
          while ((end=pending.indexOf('\n\n'))>=0) {
            const frame=pending.slice(0,end); pending=pending.slice(end+2);
            const line=frame.split('\n').find(x=>x.startsWith('data:'));
            if (!line) continue;
            const event=JSON.parse(line.slice(5));
            if (!await current()) { await reader.cancel(); throw new Error('The sign-in session changed.'); }
            if (event.type==='request') {
              sessionStorage.setItem('furgo-ai-pending:' + owner + ':' + service + ':' + (petId || 'none'),JSON.stringify({requestId:event.id,conversationId:event.conversationId}));
            }
            onEvent?.(event);
            if (event.type==='state' || event.type==='error') {
              // Settlement or a terminal error has been delivered. Do not wait for
              // an intermediary to close its keep-alive connection.
              void reader.cancel().catch(()=>{});
              return;
            }
          }
          if (done) break;
        }
      } finally { reader.releaseLock(); }
    },
    status: (requestId, conversationId, petId) => call({action:'status',requestId,conversationId,petId}),
    stop: (requestId, conversationId, petId) => call({action:'stop',requestId,conversationId,petId}),
    pending: (conversationId, petId) => call({action:'pending',conversationId,petId}),
    async saved(petId) { try { return JSON.parse(sessionStorage.getItem(await key(petId)) || 'null'); } catch { return null; } },
    async forget(petId) { sessionStorage.removeItem(await key(petId)); }
  };
}

// Minimal lifecycle controls. Checkpoint text replaces the current preview on reconnect.
export function attachAiLifecycle({form, client, getPet, getMode, onText, onStatus, onComplete}) {
  if (!form) return;
  const stop=document.createElement('button'), resume=document.createElement('button');
  stop.className=resume.className='furgo-ai-lifecycle-button';
  stop.type=resume.type='button'; stop.textContent='Stop Response'; resume.textContent='Continue Response';
  stop.hidden=resume.hidden=true; form.append(stop,resume);
  let current=null, generation=0;
  async function inspect(ref) {
    if (!ref) return;
    const pet=getPet(), n=++generation;
    const sessionCurrent=captureCloudSession();
    try {
      const owner=await client.owner();
      const state=await client.status(ref.requestId,ref.conversationId,pet);
      if (!await client.isOwner(owner) || !sessionCurrent() || n!==generation || pet!==getPet()) return;
      current={...ref,state};
      stop.hidden=!['dispatched','unknown'].includes(state.state);
      resume.hidden=!(state.state==='paused' || state.outcome==='limit');
      if (state.response || state.partial) onText(state.response || state.partial, true);
      if (state.state==='paused') onStatus('Additional Energy needed: '+state.additional_energy);
    } catch { /* expired session or conversation */ }
  }
  form.addEventListener('furgo-ai-request', e=>{ current=e.detail; stop.hidden=false; });
  stop.addEventListener('click',async()=>{
    if (!current) return;
    try { await client.stop(current.requestId,current.conversationId,getPet()); await inspect(current); }
    catch { onStatus('Could not stop this response.'); }
  });
  resume.addEventListener('click',async()=>{
    if (!current?.state?.message) return;
    const ref=current, petId=getPet();
    resume.disabled=true;
    try {
      await client.send({petId,mode:ref.state.mode,message:ref.state.message,parentId:ref.requestId,
        action:ref.state.state==='paused'?'continue_paused':undefined},e=>{
        if (getPet()!==petId) return;
        if (e.type==='request') form.dispatchEvent(new CustomEvent('furgo-ai-request',{detail:{requestId:e.id,conversationId:e.conversationId}}));
        if (e.type==='text') onText(e.text,false);
      });
      await inspect(current);
      await onComplete?.();
    } catch { onStatus('Could not continue this response.'); }
    finally { resume.disabled=false; }
  });
  async function reconnect() { generation++; current=null; stop.hidden=resume.hidden=true; await inspect(await client.saved(getPet())); }
  void reconnect();
  return {reconnect,inspect};
}
