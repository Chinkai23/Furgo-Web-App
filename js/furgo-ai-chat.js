import {setupPetPersonality} from './furgo-ai-personality.js';
import { captureCloudSession } from './app-data-sync.js';
import { createAiClient } from './furgo-ai-client.js';
import { createAiHistoryClient } from './furgo-ai-history.js';
import { escapeHTML } from './shared.js';

const editActionIds=new Set(['pet_profile_edit','special_care_notes','health_records','daily_care','medicine_reminders','pet_reminders']);
const actionLabels=Object.freeze({pet_profile_edit:'Click Here to Edit',special_care_notes:'Click Here to Edit',health_records:'Click Here to Edit',daily_care:'Click Here to Edit',medicine_reminders:'Click Here to Edit',pet_reminders:'Click Here to Edit',pet_preferences:'Review saved personality',local_finder_pet_clinic:'Find a Pet Clinic',local_finder_cafe:'Find pet-friendly cafes',local_finder_park:'Find pet-friendly places',local_finder_place:'Open verified listing',grooming:'Open Grooming Bookings',hotel:'Open Pet Hotel',daycare:'Open Daycare',help:'Open Help Centre',support:'Contact Furgo Support'});
const maximumBytes = 10 * 1024 * 1024;
const idPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const textMarkup = text => escapeHTML(text).replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>');

export function setupAiChat({root,supabase,service,aiInterface,getPet,getAvatar,getName}) {
  const session=captureCloudSession(),client=createAiClient(supabase,service),history=createAiHistoryClient(supabase);
  const form=root.querySelector('form'),input=form?.querySelector('textarea'),log=root.querySelector('[role="log"]');
  if(!form||!input||!log)return;
  form.setAttribute('data-ai-chat-managed',''); input.removeAttribute('maxlength'); input.rows=1;input.setAttribute('enterkeyhint','send');
  let composing=false;
  input.addEventListener('compositionstart',()=>{composing=true;});
  input.addEventListener('compositionend',()=>{composing=false;});
  input.addEventListener('keydown',event=>{
    if(event.key!=='Enter'||event.shiftKey||event.isComposing||composing||event.keyCode===229)return;
    event.preventDefault();
    if(send.type!=='button'&&!send.disabled)form.requestSubmit(send);
  });
  const send=form.querySelector('[type="submit"]'),mode=form.querySelector('[aria-label="AI mode state"]');
  let epoch=0,owner=null,busy=false,conversation=null,chatState=null,selectedPet=null,rows=[],before=null,more=false,loadingHistory=false;
  let uncertain=null,current=null,pending=[],draft=null,files=[],localReply=null,timer=null,clearing=false,follow=true;
  let disposed=false,authSubscription=null,choosingPets=false;
  let optimistic=null,streamReply=null,inputRevision=0,stopQueued=false,stopping=false,recovering=false,sending=false;
  const manualChecks=new Set(),recoveryAttempts=new Map();
  const sendIcon=send.innerHTML,sendLabel=send.getAttribute('aria-label')||'Send message';
  send.classList.add('furgo-ai-send');
  const terminal=state=>['settled','released','completed','failed','paused'].includes(state);
  const activeRef=()=>pending.find(ref=>['created','processing','dispatched','unknown','captured'].includes(ref.state));
  const waiting=()=>Boolean(uncertain||activeRef()||(sending&&!terminal(current?.state?.state)));
  function clearPrepared(){for(const file of files)URL.revokeObjectURL(file.preview);files=[];draft=null;}
  function clearComposer(){input.value='';input.style.height='auto';input.dispatchEvent(new Event('input',{bubbles:true}));}
  function restoreComposer(submission){if(inputRevision===submission.clearedRevision&&!input.value){input.value=submission.originalInput;input.dispatchEvent(new Event('input',{bubbles:true}));}}

  const active=()=>!disposed&&session()&&root.isConnected;
  const personality=service==='pet_assistant'?setupPetPersonality({root,supabase,aiInterface,getPet,isIdle:()=>!busy&&!uncertain&&!activeRef()}):null;
  const pet=()=>service==='pet_assistant'?getPet():selectedPet||undefined;
  const valid=async revision=>active()&&revision===epoch&&await client.isOwner(owner);
  const greeting=()=>({id:'greeting',role:'assistant',content:service==='pet_assistant'?`Hi! Ask me about ${getName()}, their saved profile, or how to use Furgo.`:'Hi! I’m your AI Nutritionist. Ask me about nutrition and feeding guidance for your pet.'});
  log.innerHTML='<button type="button" class="furgo-ai-text-button" data-ai-older hidden>Load older messages</button><div data-ai-message-list></div><div class="furgo-ai-request-controls" data-ai-requests></div><p class="pet-assistant-status" data-ai-chat-status role="status" aria-live="polite"></p><button type="button" class="furgo-ai-text-button" data-ai-new hidden>New messages ↓</button>';
  const list=log.querySelector('[data-ai-message-list]'),status=log.querySelector('[data-ai-chat-status]'),older=log.querySelector('[data-ai-older]'),requests=log.querySelector('[data-ai-requests]'),newMessages=log.querySelector('[data-ai-new]');
  const attachments=document.createElement('div');attachments.className='furgo-ai-attachments';attachments.setAttribute('data-ai-attachments','');form.before(attachments);
  const tools=document.createElement('div');tools.className='furgo-ai-composer-tools';tools.innerHTML='<input type="file" accept="image/jpeg,image/png,.jpg,.jpeg,.png" multiple data-ai-files hidden><button type="button" class="furgo-ai-text-button" data-ai-prepare hidden>Prepare Images</button><span data-ai-input-count></span>';form.before(tools);
  const chooser=tools.querySelector('input'),prepare=tools.querySelector('[data-ai-prepare]'),count=tools.querySelector('[data-ai-input-count]');
  const addImages=document.createElement('button');addImages.type='button';addImages.className='furgo-ai-add-images';addImages.setAttribute('aria-label','Add Images');addImages.textContent='+';form.prepend(addImages);
  const approvedImageGuidance='Images are checked and counted before generating a response. If a request exceeds the allowed limits, it may be rejected before an AI response is generated.';
  addImages.addEventListener('click',()=>{
    const dialog=aiInterface.openPopup('Add Images','<ul class="furgo-ai-image-limits"><li>JPEG or PNG.</li><li>Up to 3 images.</li><li>Maximum 10 MiB per image.</li><li>Processed to a maximum of 1280 px.</li></ul><p>Preparing and previewing images does not use Energy.</p><p data-ai-image-guidance>'+approvedImageGuidance+'</p><p data-ai-upload-state></p><button class="button button-primary" type="button" data-ai-upload>Upload Image</button>',addImages);
    if(!dialog)return;const upload=dialog.querySelector('[data-ai-upload]');upload.disabled=chooser.disabled;
    dialog.querySelector('[data-ai-upload-state]').textContent=!chatState?.images_available?'Images are currently unavailable.':!aiInterface.canGenerate()?'Current consent and an available AI mode are required.':files.length>=3?'Remove an image before adding another.':'HEIC conversion is unavailable. Choose JPEG or PNG.';
    upload.addEventListener('click',()=>{if(upload.disabled)return;aiInterface.closePopup();chooser.click();});
  });
  const notice=document.createElement('p');notice.className='furgo-ai-chat-notice';notice.innerHTML='<span class="furgo-ai-safety-actions"><button type="button" class="furgo-ai-text-button" data-ai-clinic>Find a Pet Clinic</button><button type="button" class="furgo-ai-text-button" data-ai-urgent>Urgent Help</button></span>';form.after(notice);
  const tell=text=>{if(active())status.textContent=text;};
  const nearBottom=()=>log.scrollHeight-log.clientHeight-log.scrollTop<80;
  log.addEventListener('scroll',()=>{follow=nearBottom();if(follow)newMessages.hidden=true;},{passive:true});
  newMessages.addEventListener('click',()=>{follow=true;log.scrollTop=log.scrollHeight;newMessages.hidden=true;});
  function scroll(wasFollowing){if(wasFollowing){log.scrollTop=log.scrollHeight;newMessages.hidden=true;}else newMessages.hidden=false;}
  function messageMarkup(row,petAction=false){
    const user=['user','legacy_user'].includes(row.role),meta=row.response_metadata||{};
    const links=Array.isArray(meta.actions)?meta.actions.filter(a=>a&&Object.hasOwn(actionLabels,a.id)):[];
    return `<article class="pet-assistant-message ${user?'is-user':'is-assistant'}" data-chat-message="${escapeHTML(row.id)}">${user?'':`<img class="pet-assistant-message-avatar" src="${escapeHTML(getAvatar())}" alt=""/>`}<div class="pet-assistant-message-content">${user?'':`<span class="pet-assistant-message-name">${escapeHTML(getName())}</span>`}<div class="pet-assistant-message-bubble"><div class="furgo-ai-message-text" dir="auto">${row.id==='thinking'?'<span class="furgo-ai-thinking" aria-label="Thinking">Thinking<span aria-hidden="true"><span>.</span><span>.</span><span>.</span></span></span>':textMarkup(row.content||'')}</div>${row.image_ids?.length?`<div class="furgo-ai-history-images">${row.image_ids.map(id=>`<button type="button" class="furgo-ai-image-view" data-ai-view="${escapeHTML(id)}">View image</button><button type="button" class="furgo-ai-image-view" data-ai-delete-image="${escapeHTML(id)}">Delete image</button>`).join('')}</div>`:''}</div>${user||['greeting','thinking'].includes(row.id)||!String(row.content||'').trim()?'':`<button type="button" class="furgo-ai-copy" data-ai-copy="${escapeHTML(row.id)}">Copy</button>`}${meta.safety?.disclaimer?`<p class="furgo-ai-safety">${escapeHTML(meta.safety.disclaimer)}</p>`:''}${links.length?`<div class="furgo-ai-smart-actions">${links.map(a=>`<button type="button" class="furgo-ai-text-button ${editActionIds.has(a.id)?'furgo-ai-edit-action':''}" data-ai-action="${escapeHTML(a.id)}" data-ai-action-pet="${escapeHTML(row.pet_id||'')}" data-ai-action-target="${escapeHTML(a.targetId||'')}" data-ai-action-category="${escapeHTML(a.category||'')}">${a.id==='local_finder_place'?escapeHTML(a.label||actionLabels[a.id]):actionLabels[a.id]}</button>`).join('')}</div>`:''}${petAction?`<div class="furgo-ai-pet-actions"><button type="button" class="furgo-ai-text-button" data-ai-pets aria-expanded="false">${selectedPet?'Discuss another pet':'Choose a pet'}</button></div>`:''}</div></article>`;
  }
  function renderMessages(){
    const oldTop=log.scrollTop,pinned=follow;
    const visible=rows.filter(row=>String(row.content||'').trim()||row.image_ids?.length);
    if(!visible.length)visible.push(greeting());
    if(optimistic&&!visible.some(row=>row.role==='user'&&row.request_id&&row.request_id===optimistic.requestId))visible.push({id:optimistic.id,role:'user',content:optimistic.message});
    if(localReply)visible.push(localReply);
    const responseRequestId=streamReply?.request_id||activeRef()?.request_id||(busy?optimistic?.requestId:null);
    const hasSavedReply=responseRequestId&&visible.some(row=>row.role==='assistant'&&row.request_id===responseRequestId);
    if(streamReply?.content&&!hasSavedReply)visible.push(streamReply);
    else if(waiting()&&!manualChecks.has(uncertain?'delivery':activeRef()?.request_id)&&!hasSavedReply)visible.push({id:'thinking',role:'assistant',content:'Thinking...'});
    const latestAssistant=visible.reduce((last,row,index)=>['user','legacy_user'].includes(row.role)?last:index,-1);
    // Keep the existing pet action reachable after a first request has no assistant reply.
    const petActionIndex=latestAssistant>=0?latestAssistant:visible.length-1;
    list.innerHTML=visible.map((row,index)=>messageMarkup(row,service==='nutritionist'&&index===petActionIndex&&Boolean(selectedPet||row.response_metadata?.petClarification?.required)&&!['thinking','streaming'].includes(row.id))).join('');
    older.hidden=!more;if(!pinned)log.scrollTop=oldTop;scroll(pinned);
  }
  function sync(){
    const length=Array.from(input.value).length;count.textContent=length?`${length}/1200`:'';tools.hidden=!files.length&&!length;addImages.disabled=busy||clearing||Boolean(uncertain);
    const allowed=aiInterface.canGenerate();const unresolved=files.some(f=>f.state!=='ready');
    const stopMode=waiting();send.type=stopMode?'button':'submit';send.setAttribute('aria-label',stopMode?'Stop response':sendLabel);send.title=stopMode?(stopQueued?'Stopping response…':'Stop response'):sendLabel;
    send.dataset.aiState=stopMode?'stop':'send';const icon=stopMode?'<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="1.5" fill="currentColor"/></svg>':sendIcon;if(send.innerHTML!==icon)send.innerHTML=icon;
    send.disabled=stopMode?(!owner||clearing||stopping||stopQueued):!owner||busy||clearing||Boolean(uncertain)||pending.some(r=>['dispatched','unknown','captured'].includes(r.state))||!allowed||!input.value.trim()||length>1200||unresolved;
    form.classList.toggle('has-message',Boolean(input.value.trim()));form.setAttribute('aria-busy',String(busy));
    input.readOnly=Boolean(draft)&&!waiting()&&!optimistic;mode.disabled=Boolean(draft)||busy||Boolean(uncertain)||Boolean(activeRef())||!aiInterface.getSnapshot()?.modes?.some(m=>m.available);aiInterface.syncModel();
    chooser.disabled=busy||clearing||Boolean(uncertain)||!chatState?.images_available||!allowed||files.length>=3;
    for(const button of list.querySelectorAll('[data-ai-pets]'))button.disabled=busy||clearing||Boolean(uncertain)||files.length>0||!allowed;
    prepare.hidden=!files.length||files.every(f=>f.state==='ready');prepare.disabled=busy||!allowed||!input.value.trim()||length>1200||files.some(f=>['uploading','removing','failed'].includes(f.state));
    attachments.innerHTML=files.map(f=>`<div class="furgo-ai-attachment" data-ai-file="${f.id}"><img src="${f.preview}" alt="Selected image"><span>${escapeHTML(f.file.name)} · ${(f.file.size/1048576).toFixed(2)} MiB</span><span role="status">${escapeHTML(f.label)}</span>${f.state==='uploading'?'<progress aria-label="Uploading image"></progress>':''}<button type="button" data-ai-remove="${f.id}" ${busy||uncertain?'disabled':''}>Remove</button></div>`).join('');
  }
  input.addEventListener('input',()=>{inputRevision++;input.style.height='auto';const line=parseFloat(getComputedStyle(input).lineHeight)||22;input.style.height=Math.min(input.scrollHeight,line*5+20)+'px';input.style.overflowY=input.scrollHeight>line*5+20?'auto':'hidden';sync();});
  root.addEventListener('furgo-ai-availability',sync);mode.addEventListener('change',sync);
  async function discover(){
    const revision=epoch;const {data,error}=await supabase.rpc('furgo_ai_chat_state',{p_service:service,p_pet:service==='pet_assistant'?pet():null});
    if(error)throw error;if(!await valid(revision))return;
    if(conversation && (data.conversation_id!==conversation || (chatState?.generation && data.generation!==chatState.generation))){epoch++;rows=[];before=null;more=false;localReply=null;current=null;uncertain=null;busy=false;sending=false;optimistic=null;streamReply=null;stopQueued=false;manualChecks.clear();recoveryAttempts.clear();files.forEach(f=>URL.revokeObjectURL(f.preview));files=[];draft=null;renderMessages();}
    chatState=data;conversation=data.conversation_id;selectedPet=data.pet_id||(!conversation?selectedPet:null);pending=data.pending||[];
    sync();renderRequests();return {revision:epoch};
  }
  async function loadHistory(append=false){
    if(loadingHistory)return;loadingHistory=true;let revision=epoch;const pinned=follow,oldHeight=log.scrollHeight,oldTop=log.scrollTop;
    try{
      if(!append){const state=await discover();if(!state)return;revision=state.revision;}if(!conversation){rows=[];more=false;renderMessages();return;}
      const page=await history.page(conversation,append?before:null);if(!await valid(revision))return;
      const merged=new Map((append?[...page,...rows]:[...rows,...page]).map(row=>[row.id,row]));
      rows=[...merged.values()].filter(row=>row.sequence).sort((a,b)=>BigInt(a.sequence)<BigInt(b.sequence)?-1:1);
      before=rows[0]?.sequence||null;more=page.length===20;localReply=null;renderMessages();
      if(append){log.scrollTop=oldTop+(log.scrollHeight-oldHeight);follow=false;}else scroll(pinned);
    }catch{if(active()&&revision===epoch)tell('Chat history is unavailable. Check again before sending.');}
    finally{loadingHistory=false;older.disabled=false;}
  }
  older.addEventListener('click',()=>{older.disabled=true;void loadHistory(true);});
  async function action(id,petId,targetId,category){
    try{const result=await client.resolveAction(id,petId||undefined,targetId||undefined,category||undefined);if(!active())return;
      if(!result||result.id!==id||!Object.hasOwn(actionLabels,id)||typeof result.href!=='string'||!/^#[a-z-]+(?:\?[^#]*)?$/.test(result.href))throw Error('Unavailable');
      if(id==='pet_preferences'&&personality&&petId===getPet()){await personality.open();return;}
      window.location.hash=result.href;
    }catch{tell('This action is unavailable for the current account or pet.');}
  }
  notice.querySelector('[data-ai-clinic]').addEventListener('click',()=>action('local_finder_pet_clinic'));
  const urgentHelp=notice.querySelector('[data-ai-urgent]');
  urgentHelp.addEventListener('click',()=>{
    const dialog=aiInterface.openPopup('Urgent Help','<div class="furgo-ai-urgent-warning" aria-hidden="true"><svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3 2 21h20Z"/><path d="M12 9v5m0 3v1"/></svg></div><p><strong>If you believe your pet is experiencing an emergency, contact a veterinarian immediately.</strong></p><p>Furgo AI cannot diagnose emergencies or replace professional veterinary care.</p><button type="button" class="button button-primary" data-ai-urgent-clinic>Find a Pet Clinic</button><button type="button" class="button button-light" data-ai-close-urgent>Close</button>',urgentHelp);
    if(!dialog)return;
    dialog.querySelector('[data-ai-close-urgent]').addEventListener('click',()=>aiInterface.closePopup());
    dialog.querySelector('[data-ai-urgent-clinic]').addEventListener('click',()=>{aiInterface.closePopup();void action('local_finder_pet_clinic');});
  });
  log.addEventListener('click',async event=>{
    const button=event.target.closest('button');if(!button)return;
    if(button.dataset.aiCopy){const row=[...rows,greeting(),localReply].filter(Boolean).find(r=>r.id===button.dataset.aiCopy);if(row){try{await navigator.clipboard.writeText(row.content);button.textContent='Copied';}catch{tell('Copy is unavailable. Select the response text to copy it.');}}}
    if(button.dataset.aiAction)void action(button.dataset.aiAction,button.dataset.aiActionPet,button.dataset.aiActionTarget,button.dataset.aiActionCategory);
    if(button.hasAttribute('data-ai-pets'))void choosePets(button.closest('article'));
    if(button.dataset.aiDeleteImage){
      const revision=epoch,id=button.dataset.aiDeleteImage;
      const dialog=document.createElement('dialog');dialog.className='furgo-ai-dialog';dialog.innerHTML='<div class="furgo-ai-dialog-body"><span class="furgo-ai-eyebrow">FURGO AI</span><h2>Delete image?</h2><p>The image will be removed. Chat text and balances are preserved.</p><button type="button" class="button button-primary" data-ai-delete-confirm>Delete Image</button><button type="button" class="button" data-ai-delete-cancel>Cancel</button><p role="status"></p></div>';root.append(dialog);dialog.showModal();
      const dismiss=()=>{dialog.close();dialog.remove();};dialog.querySelector('[data-ai-delete-cancel]').addEventListener('click',dismiss);
      dialog.addEventListener('cancel',event=>{event.preventDefault();dismiss();});
      dialog.querySelector('[data-ai-delete-confirm]').addEventListener('click',async event=>{event.target.disabled=true;try{await client.image('delete',id);if(!await valid(revision)){dismiss();return;}rows=rows.map(row=>({...row,image_ids:row.image_ids?.filter(image=>image!==id)}));renderMessages();dismiss();tell('Image deleted. Chat text is preserved.');}catch{dialog.querySelector('[role=status]').textContent='Image deletion is not confirmed. Refresh history before trying again.';event.target.disabled=false;}});
    }
    if(button.dataset.aiView){const revision=epoch;button.disabled=true;try{const result=await client.image('view',button.dataset.aiView);if(!await valid(revision))return;const url=new URL(result.url);if(!['http:','https:'].includes(url.protocol))throw Error('Invalid image');const image=document.createElement('img');image.alt='Private chat attachment';image.src=url.href;image.addEventListener('error',()=>{image.remove();button.hidden=false;button.textContent='Image expired or deleted. Retry';});button.after(image);button.hidden=true;}catch{button.textContent='Image unavailable or deleted. Retry';}finally{button.disabled=false;}}
  });
  async function choosePets(article){
    if(!aiInterface.canGenerate()){tell('Current consent and an available mode are required to select a pet.');return;}
    if(busy||uncertain||activeRef()||files.length){tell('Finish the response or remove attachments before changing pets.');return;}
    const trigger=article?.querySelector('[data-ai-pets]');
    if(choosingPets||!trigger||!article.isConnected||service!=='nutritionist')return;
    const existing=article.querySelector('[data-ai-pet-choices]');
    if(existing){existing.remove();trigger.setAttribute('aria-expanded','false');return;}
    choosingPets=true;trigger.disabled=true;
    try{
      const revision=epoch;const {data,error}=await supabase.rpc('furgo_ai_my_pets');
      if(error)throw error;if(!await valid(revision)||!article.isConnected)return;
      const options=document.createElement('div');options.dataset.aiPetChoices='';options.className='furgo-ai-pet-choices';options.setAttribute('role','group');options.setAttribute('aria-label','Choose an owned pet');
      for(const item of data){
        const button=document.createElement('button');button.type='button';button.className='furgo-ai-text-button';button.textContent=item.name;
        button.addEventListener('click',async()=>{
          if(busy||uncertain||activeRef()||files.length||!aiInterface.canGenerate())return;
          for(const choice of options.querySelectorAll('button'))choice.disabled=true;
          try{
            // First-use selection needs no conversation. The normal request RPC
            // validates ownership and pins this pet when it creates the conversation.
            if(conversation){
              const result=await supabase.rpc('furgo_ai_confirm_nutrition_pet',{p_conversation:conversation,p_pet:item.id});
              if(result.error)throw result.error;
            }
            if(!await valid(revision))return;
            selectedPet=item.id;await discover();renderMessages();sync();
            tell(`Selected ${item.name} for new Nutritionist requests. Earlier requests keep their original pet.`);
          }catch{tell('Pet selection is unavailable. Refresh and try again.');for(const choice of options.querySelectorAll('button'))choice.disabled=false;}
        });options.append(button);
      }
      if(!options.childElementCount){tell('Add a pet profile before choosing a pet.');return;}
      const pinned=follow;
      article.querySelector('.pet-assistant-message-content').append(options);
      trigger.setAttribute('aria-expanded','true');scroll(pinned);
    }catch{tell('Owned pets are unavailable.');}
    finally{choosingPets=false;if(trigger.isConnected)trigger.disabled=false;}
  }
  async function stopResponse(){
    if(stopping||stopQueued||!waiting())return;
    stopQueued=true;sync();
    const ref=activeRef();
    if(!ref){tell('Stop requested. Waiting for the saved request identity…');return;}
    await dispatchStop(ref);
  }
  async function dispatchStop(ref){
    if(stopping)return;const revision=epoch;stopping=true;sync();
    try{const stopped=await client.stop(ref.request_id,conversation,ref.pet_id||undefined);if(!await valid(revision))return;tell(stopped?'Stop requested. Checking the authoritative outcome…':'Checking the authoritative outcome…');await recover(ref);}
    catch{if(active()&&revision===epoch){manualChecks.add(ref.request_id);tell('Could not confirm Stop. Check Response; no new request was submitted.');}}
    finally{if(active()&&revision===epoch){stopping=false;sync();renderRequests();renderMessages();}}
  }
  send.addEventListener('click',event=>{if(send.type==='button'){event.preventDefault();void stopResponse();}});
  function renderRequests(){
    requests.replaceChildren();
    if(uncertain&&manualChecks.has('delivery')){
      const card=document.createElement('div');card.className='furgo-ai-recovery-card';
      card.innerHTML='<p>Delivery is not confirmed. Automatic checking could not resolve it. Check Response before sending anything new.</p><button type="button" class="furgo-ai-text-button">Check Response</button>';
      card.querySelector('button').addEventListener('click',()=>void checkDelivery(true));requests.append(card);
    }
    for(const ref of pending){
      const paused=ref.state==='paused'||ref.outcome==='limit';
      if(!paused&&!manualChecks.has(ref.request_id))continue;
      const card=document.createElement('div');card.className='furgo-ai-recovery-card';card.dataset.aiRequestId=ref.request_id;
      const label=document.createElement('p');label.textContent=paused?(ref.state==='paused'?'Response paused: additional Energy is needed.':'Response reached its limit. Continue explicitly to request more.'):'Automatic checking could not confirm this response. Some Energy may remain reserved. Check Response; no new request will be sent automatically.';card.append(label);
      const inspect=document.createElement('button');inspect.type='button';inspect.className='furgo-ai-text-button';inspect.textContent='Check Response';inspect.addEventListener('click',()=>void recover(ref));card.append(inspect);
      if(paused){const resume=document.createElement('button');resume.type='button';resume.className='furgo-ai-text-button';resume.textContent='Continue Response';resume.disabled=busy||!aiInterface.canGenerate(ref.mode);resume.addEventListener('click',async()=>{if(busy)return;try{const state=await client.status(ref.request_id,conversation,ref.pet_id||undefined);if(ref.requires_fresh_images&&!files.length){tell('Select and prepare fresh images for this continuation. Historical images cannot be reused.');current={ref,state};input.value=state.message||'';mode.value=state.mode;input.dispatchEvent(new Event('input',{bubbles:true}));sync();return;}await submit({ref,state});}catch{tell('Continuation is unavailable. Check the saved response.');}});card.append(resume);}
      requests.append(card);
    }
  }
  async function checkDelivery(manual=false){
    if(!uncertain||recovering)return;const revision=epoch,body=uncertain;recovering=true;
    try{
      const {data,error}=await supabase.rpc('furgo_ai_chat_state',{p_service:service,p_pet:service==='pet_assistant'?body.petId:null,p_client_request_id:body.clientRequestId});
      if(error)throw error;if(!await valid(revision)||uncertain!==body)return;
      if(!data.lookup)throw Error('No authoritative request visible');
      const ref=data.lookup;conversation=data.conversation_id||conversation;if(optimistic)optimistic.requestId=ref.request_id;
      uncertain=null;manualChecks.delete('delivery');pending=terminal(ref.state)?[]:[ref];clearPrepared();
      recovering=false;await recover(ref);
    }catch{if(active()&&revision===epoch){const n=(recoveryAttempts.get('delivery')||0)+1;recoveryAttempts.set('delivery',n);if(manual||n>=3)manualChecks.add('delivery');tell(manualChecks.has('delivery')?'Delivery is not confirmed. Check Response; no new request was submitted.':'Checking delivery automatically. No new request will be sent.');}}
    finally{if(active()&&revision===epoch){recovering=false;sync();renderRequests();renderMessages();}}
  }
  function responseNotice(state){
    if(state?.state==='paused')return 'Response paused. Add or claim Energy, then choose Continue Response.';
    if(state?.state==='released')return 'The response ended without confirmed usage. Reserved Energy has been returned.';
    if(state?.state==='settled'&&(state.stop_requested||state.outcome==='cancelled'))return 'Response stopped. Energy usage has been settled.';
    if(state?.state==='unknown')return state.stop_requested?'Response stopped. Energy settlement is pending; some Energy remains reserved. Check Response for updates.':'The response outcome is not confirmed. Energy may remain reserved while it is checked. No new response will be sent automatically.';
    if(state?.state==='captured')return 'Response received. Energy settlement is pending. Check Response for updates.';
    if(state?.outcome==='limit')return 'Response reached its limit. Choose Continue Response if you want more.';
    if(state?.outcome==='failed')return 'Response failed. Check the saved response and Energy balance.';
    if(['settled','completed'].includes(state?.state))return '';
    return 'Your response is still being checked. No new response will be sent automatically.';
  }
  async function recover(ref){
    const revision=epoch;
    try{let state=await client.status(ref.request_id,conversation,ref.pet_id||undefined);if(!await valid(revision))return;
      current={ref,state};Object.assign(ref,{state:state.state,outcome:state.outcome});
      if(terminal(state.state)){manualChecks.delete(ref.request_id);recoveryAttempts.delete(ref.request_id);streamReply=null;stopQueued=false;clearPrepared();}
      else if(!busy&&['unknown','captured'].includes(state.state)){const n=(recoveryAttempts.get(ref.request_id)||0)+1;recoveryAttempts.set(ref.request_id,n);if(n>=3)manualChecks.add(ref.request_id);}
      await loadHistory();
      if(!await valid(revision))return;
      if(!terminal(state.state)&&!pending.some(r=>r.request_id===ref.request_id)){
        // History discovery may be newer than the first status response. Never
        // resurrect its stale in-flight state after completion on another device.
        state=await client.status(ref.request_id,conversation,ref.pet_id||undefined);if(!await valid(revision))return;
        current={ref,state};Object.assign(ref,{state:state.state,outcome:state.outcome});
        if(terminal(state.state)){manualChecks.delete(ref.request_id);recoveryAttempts.delete(ref.request_id);streamReply=null;stopQueued=false;clearPrepared();}
        else pending.push(ref);
      }
      if(['settled','released'].includes(state.state))await aiInterface.refresh();
      if(!await valid(revision))return;
      tell(state.additional_energy?'More Energy is needed. Claim eligible Energy or use Add Energy, then choose Continue Response.':terminal(state.state)||manualChecks.has(ref.request_id)?responseNotice(state):'');
      if(state.partial&&!state.response){localReply={id:'checkpoint',role:'assistant',content:state.partial};}
    }catch{if(active()&&revision===epoch){const n=(recoveryAttempts.get(ref.request_id)||0)+1;recoveryAttempts.set(ref.request_id,n);if(n>=3||stopQueued)manualChecks.add(ref.request_id);tell(manualChecks.has(ref.request_id)?'Saved response unavailable. Check Response; no new request was submitted.':'Checking the saved response automatically…');}}
    finally{if(active()&&revision===epoch){sync();renderRequests();renderMessages();}}
  }
  chooser.addEventListener('change',()=>{
    const selected=[...chooser.files];chooser.value='';
    if(files.length+selected.length>3){tell('Choose at most three images. No extra image was silently discarded.');return;}
    if(selected.some(file=>file.size>maximumBytes||!['image/jpeg','image/png'].includes(file.type))){tell('Use JPEG or PNG, at most 10 MiB per image. HEIC conversion is unavailable; convert to JPEG/PNG first.');return;}
    for(const file of selected)files.push({id:crypto.randomUUID(),file,preview:URL.createObjectURL(file),state:'selected',label:'Selected — prepare before sending'});sync();
  });
  async function prepareFiles(parent){
    if(!files.length||busy||!aiInterface.canGenerate(parent?.state.mode||aiInterface.getMode()))return;
    const revision=epoch;busy=true;sync();try{
      const message=parent?.state.message||input.value.trim(),petId=parent?(parent.ref.pet_id??undefined):pet();const identity=crypto.randomUUID();
      draft={message,petId,mode:parent?.state.mode||aiInterface.getMode(),clientRequestId:identity,parentId:parent?.ref.request_id,action:parent?.state.state==='paused'?'continue_paused':undefined};
      const receipt=await client.prepare(draft);if(!await valid(revision))return;
      if(!idPattern.test(receipt.id)||!idPattern.test(receipt.conversationId))throw Error('Invalid preparation');draft.receipt=receipt;conversation=receipt.conversationId;
      for(const file of files){if(file.state==='ready')continue;file.attempted=true;file.state='uploading';file.label='Uploading and processing privately…';sync();try{const result=await client.image('upload',file.id,file.file,receipt.id);if(result.id!==file.id)throw Error('Image identity mismatch');file.state='ready';file.label='Prepared — server processed to at most 1280 pixels';}catch(error){file.state='failed';file.label=error.message;throw error;}finally{if(active()&&revision===epoch)sync();}}
      tell('Images prepared. Upload and preview do not deduct Energy. Press Send or Continue Response explicitly.');
    }catch{if(active()&&revision===epoch)tell('Image preparation failed. Remove the affected images before trying again. No message was sent.');}
    finally{busy=false;sync();}
  }
  prepare.addEventListener('click',()=>void prepareFiles(current?.state&&(current.ref.requires_fresh_images)?current:null));
  attachments.addEventListener('click',async event=>{const button=event.target.closest('[data-ai-remove]');if(!button||busy)return;const file=files.find(f=>f.id===button.dataset.aiRemove);if(!file)return;const revision=epoch;file.state='removing';file.label='Removing…';sync();
    try{if(draft?.receipt&&file.attempted)await client.image('delete',file.id);if(!await valid(revision))return;URL.revokeObjectURL(file.preview);files=files.filter(f=>f!==file);if(!files.length)draft=null;sync();}
    catch{if(!await valid(revision))return;URL.revokeObjectURL(file.preview);files=files.filter(f=>f!==file);if(!files.length)draft=null;tell('Preview removed. Uploaded image removal could not be confirmed. No message was sent.');sync();}
  });
  async function submit(parent=null){
    if(busy||clearing||uncertain||activeRef())return;
    const revision=epoch,selectedMode=parent?.state.mode||aiInterface.getMode(),message=parent?.state.message||input.value.trim(),petId=parent?(parent.ref.pet_id??undefined):pet();
    if(!aiInterface.canGenerate(selectedMode)||!message||Array.from(message).length>1200||files.some(f=>f.state!=='ready'))return;
    if(parent?.ref.requires_fresh_images&&(!draft?.receipt||!files.length)){tell('Fresh prepared images are required.');return;}
    if(draft&&(draft.message!==message||draft.mode!==selectedMode||draft.petId!==petId||draft.parentId!==parent?.ref.request_id)){tell('The prepared request changed. Remove its images and prepare a new request.');return;}
    const timeZone=Intl.DateTimeFormat().resolvedOptions().timeZone||'Asia/Kuala_Lumpur';
    const body=draft?{...draft,preparedRequestId:draft.receipt.id,preparedConversationId:draft.receipt.conversationId,imageIds:files.map(f=>f.id)}:{petId,timeZone,mode:selectedMode,message,clientRequestId:crypto.randomUUID(),parentId:parent?.ref.request_id,action:parent?.state.state==='paused'?'continue_paused':undefined};
    const submission={originalInput:input.value,clearedRevision:0};
    busy=true;sending=true;current=null;localReply=null;streamReply=null;stopQueued=false;manualChecks.clear();recoveryAttempts.clear();
    if(!parent)optimistic={id:'sending-'+body.clientRequestId,message,requestId:null};
    if(!parent)clearComposer();submission.clearedRevision=inputRevision;sync();renderMessages();
    // Reuse only a location already chosen for Local Finder in this session.
    // Coordinates are sent to Furgo's bounded listing lookup,never to OpenAI.
    if(/near me|nearby|附近|berdekatan|dekat saya/i.test(message)){
      try{const loc=JSON.parse(sessionStorage.getItem('furgo-local-finder-location')||'null');if(Number.isFinite(loc?.latitude)&&Number.isFinite(loc?.longitude))body.location={latitude:loc.latitude,longitude:loc.longitude};}catch{/* Ask for an area if no authorized location is available. */}
    }
    let output='',metadata={},requestRef=null;
    try{
      tell('');
      const result=await client.send(body,async event=>{
        if(!await valid(revision))return;
        if(event.type==='request'){
          requestRef={request_id:event.id,pet_id:Object.hasOwn(event,'petId')?(idPattern.test(event.petId||'')?event.petId:undefined):petId,mode:selectedMode,state:'created'};conversation=event.conversationId||conversation;
          if(optimistic&&!parent)optimistic.requestId=event.id;pending=[requestRef];renderRequests();sync();
          if(stopQueued)void dispatchStop(requestRef);
        }
        if(event.type==='metadata')metadata=event.metadata||{};
        if(event.type==='text'){output+=event.text;streamReply={id:'streaming',request_id:requestRef?.request_id,role:'assistant',content:output,response_metadata:metadata,pet_id:requestRef?requestRef.pet_id:petId};renderMessages();}
        if(event.type==='state'&&event.state?.state){current={ref:requestRef,state:event.state};if(requestRef)Object.assign(requestRef,{state:event.state.state,outcome:event.state.outcome});sync();}
        if(event.type==='error')throw Error('Request unavailable');
      });
      if(!await valid(revision))return;
      uncertain=null;clearPrepared();
      if(result?.local&&!result.request_id){current={ref:null,state:{state:'completed'}};if(optimistic)rows.push({id:optimistic.id,role:'user',content:message});optimistic=null;streamReply=null;localReply={id:'local',role:'assistant',content:output,response_metadata:metadata};renderMessages();tell('');}
      else{
        await loadHistory();if(!rows.some(r=>r.role==='assistant'&&r.request_id===requestRef?.request_id)&&output){localReply={id:'delivered',role:'assistant',content:output,response_metadata:metadata,pet_id:requestRef?requestRef.pet_id:petId};}
        if(requestRef)await recover(requestRef);
      }
      await aiInterface.refresh();await discover();
    }catch(error){if(active()&&revision===epoch){
      if(error.submissionRejected===true&&!requestRef){optimistic=null;streamReply=null;stopQueued=false;restoreComposer(submission);tell('Message was not submitted. Your draft is available to edit and send.');}
      else{uncertain=body;streamReply=null;tell('Checking delivery automatically. No new request will be sent.');await checkDelivery();}
    }}finally{if(active()&&revision===epoch){busy=false;sending=false;sync();renderRequests();renderMessages();if(personality&&metadata.preferences?.review)void personality.open(message);}}
  }
  form.addEventListener('submit',event=>{event.preventDefault();if(!composing&&send.type==='submit')void submit();});
  async function clearHistory(){
    if(clearing)return;clearing=true;epoch++;busy=false;sending=false;uncertain=null;pending=[];current=null;optimistic=null;streamReply=null;stopQueued=false;manualChecks.clear();recoveryAttempts.clear();sync();
    try{if(conversation)await history.clear(conversation);rows=[];localReply=null;for(const f of files)URL.revokeObjectURL(f.preview);files=[];draft=null;input.value='';await client.forget(pet());renderMessages();await discover();tell('Chat history cleared.');}
    finally{clearing=false;sync();}
  }
  async function switchPet(){
    if(busy||uncertain||activeRef()||files.length){tell('Finish the response or remove attachments before switching pets.');return false;}
    epoch++;uncertain=null;current=null;pending=[];optimistic=null;streamReply=null;stopQueued=false;manualChecks.clear();recoveryAttempts.clear();rows=[];before=null;localReply=null;conversation=null;follow=true;renderMessages();await loadHistory();if(!rows.length&&!pending.length)void personality?.maybeOnboard();return true;
  }
  root.addEventListener('furgo-ai-availability',()=>{renderRequests();void personality?.reviewRoute();if(!rows.length&&!pending.length)void personality?.maybeOnboard();});
  async function start(){try{owner=await client.owner();if(!active())return;await loadHistory();await discover();for(const ref of pending.slice(0,1))await recover(ref);if(!rows.length&&!pending.length)void personality?.maybeOnboard();}catch{tell('Sign in again or refresh to load the private chat.');}finally{sync();}}
  authSubscription=supabase.auth.onAuthStateChange?.((_event,next)=>{if(owner&&next?.user?.id!==owner){disposed=true;epoch++;busy=false;files.forEach(f=>URL.revokeObjectURL(f.preview));files=[];rows=[];localReply=null;root.replaceChildren(Object.assign(document.createElement('p'),{textContent:'The sign-in session changed. Reload to view your private chat.'}));if(timer)clearInterval(timer);queueMicrotask(()=>authSubscription?.data?.subscription?.unsubscribe());}});
  renderMessages();sync();void start();
  // Read-only status polling never sends or continues a request.
  timer=setInterval(()=>{if(!active()){clearInterval(timer);files.forEach(f=>URL.revokeObjectURL(f.preview));authSubscription?.data?.subscription?.unsubscribe();return;}if(document.visibilityState==='visible'&&!recovering){if(uncertain&&!manualChecks.has('delivery'))void checkDelivery();else{const ref=activeRef();if(ref&&!manualChecks.has(ref.request_id))void recover(ref);}}},8000);
  return {clearHistory,switchPet,canSwitch:()=>!busy&&!uncertain&&!activeRef()&&!files.length,reload:()=>loadHistory()};
}
