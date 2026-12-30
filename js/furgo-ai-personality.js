import {languageText,traitLabel} from './furgo-ai-language.js';
import {personalityTraits,proposePreferenceChange} from './furgo-ai-preference-policy.js';
import {captureCloudSession} from './app-data-sync.js';
import {escapeHTML} from './shared.js';
export const personalityNotice='Optional. Furgo saves only the preferences you confirm for this pet and uses relevant preferences with Pet Assistant through OpenAI. Saved preferences remain until you edit or reset them,or delete the pet. Clearing chat does not reset preferences. Do not enter credentials,human medical information or private information about other people. Skip to chat without saved preferences.';
const fields={favourite_activities:'Favourite activities',likes:'Likes',dislikes:'Dislikes',owner_title:'Preferred name/title for you',tone:'Conversation tone/style',custom_preferences:'Custom preferences'};
const traits=personalityTraits;
export function setupPetPersonality({root,supabase,aiInterface,getPet,getLanguage=()=>'en',isIdle}){
 const session=captureCloudSession(),prompted=new Set();let loading=false,routeReviewed=false;
 const button=document.createElement('button');button.type='button';button.className='furgo-ai-text-button';button.textContent='Personality';button.setAttribute('aria-label','Review saved pet personality');root.querySelector('.pet-assistant-chat-header')?.append(button);
 const active=id=>session()&&root.isConnected&&getPet()===id;
 async function load(id){const{data,error}=await supabase.rpc('furgo_ai_pet_preferences',{p_pet:id});if(error)throw Error('Saved preferences are unavailable.');return data;}
 async function open(command=''){
  const id=getPet();if(!id||loading||!isIdle())return;loading=true;const language=getLanguage(command),t=(key)=>languageText(key,language);
  try{const user=(await supabase.auth.getUser()).data.user?.id,h=await load(id);if(!user||!active(id))return;
   const proposal=proposePreferenceChange(h.document,command);const d=proposal.document;const consent=aiInterface.getSnapshot()?.consent?.valid;const dialog=aiInterface.openPopup(t('personalityTitle'),`<p data-personality-notice>${escapeHTML(t('personalityNotice'))}</p>${command?`<p>${escapeHTML(t('proposal'))}</p><blockquote>${escapeHTML(command)}</blockquote>`:''}<form data-personality-form><fieldset><legend>${escapeHTML(t('traits'))}</legend>${traits.map(x=>`<label><input type="checkbox" name="traits" value="${x}" ${d.traits.includes(x)?'checked':''}>${escapeHTML(traitLabel(x,language))}</label>`).join('')}</fieldset>${Object.entries(fields).map(([key,label])=>`<label>${escapeHTML(t(({favourite_activities:'activities',likes:'likes',dislikes:'dislikes',owner_title:'owner',tone:'tone',custom_preferences:'custom'})[key]))}${key==='custom_preferences'?`<textarea name="${key}" maxlength="500" rows="3">${escapeHTML(d[key])}</textarea>`:`<input name="${key}" maxlength="${['favourite_activities','likes','dislikes'].includes(key)?'480':'80'}" value="${escapeHTML(Array.isArray(d[key])?d[key].join(', '):d[key])}">`}</label>`).join('')}<p>${escapeHTML(t('fieldsNotice'))}</p><label><input type="checkbox" data-personality-confirm>${escapeHTML(t('confirm'))}</label><button type="submit" class="button button-primary" ${!consent?'disabled':''}>Save confirmed preferences</button><button type="button" data-personality-skip class="button button-light" ${h.status==='active'||!consent?'hidden':''}>Skip</button><button type="button" data-personality-reset class="button button-light" ${h.revision===0?'hidden':''}>Reset saved preferences</button><p role="status" aria-live="polite" data-personality-status></p></form>`,button);
   if(!dialog)return;const form=dialog.querySelector('form'),status=form.querySelector('[data-personality-status]');
   if(!consent)status.textContent=t('consent');
   const valid=async()=>dialog.isConnected&&active(id)&&(await supabase.auth.getSession()).data.session?.user?.id===user;
   const change=async(action,document)=>{if(!await valid())return;const controls=[...form.querySelectorAll('button,input,textarea')];controls.forEach(x=>x.disabled=true);
    try{const{data,error}=await supabase.rpc('furgo_ai_set_pet_preferences',{p_pet:id,p_expected:h.revision,p_action:action,p_document:document,p_confirmed:action==='save'||action==='reset'});if(error)throw error;if(!await valid())return;status.textContent=action==='save'?t('saved'):action==='reset'?t('reset'):t('skipped');h.revision=data.revision;h.status=data.status;h.document=data.document;prompted.add(id);if(action==='reset'){for(const x of form.querySelectorAll('input,textarea')){if(x.type==='checkbox')x.checked=false;else x.value='';}}if(action!=='reset')setTimeout(()=>{if(dialog.isConnected&&active(id))aiInterface.closePopup();},600);
    }catch(e){if(await valid())status.textContent=e.code==='40001'?t('stale'):t('saveFailed');}
    finally{if(await valid()){controls.forEach(x=>x.disabled=false);if(!consent)form.querySelector('[type=submit]').disabled=true;}}
   };
   form.addEventListener('submit',event=>{event.preventDefault();if(!form.querySelector('[data-personality-confirm]').checked){status.textContent=t('confirmSave');return;}const split=name=>form.elements[name].value.split(',').map(x=>x.trim()).filter(Boolean);const doc={traits:[...form.querySelectorAll('[name=traits]:checked')].map(x=>x.value),favourite_activities:split('favourite_activities'),likes:split('likes'),dislikes:split('dislikes'),owner_title:form.elements.owner_title.value.trim(),tone:form.elements.tone.value.trim(),custom_preferences:form.elements.custom_preferences.value.trim()};void change('save',doc);});
   form.querySelector('[data-personality-skip]').addEventListener('click',()=>void change('skip',null));
   form.querySelector('[data-personality-reset]').addEventListener('click',()=>{if(!form.querySelector('[data-personality-confirm]').checked){status.textContent=t('confirmReset');return;}void change('reset',null);});
  }catch{if(active(id))button.title=t('unavailable');}finally{loading=false;}
 }
 button.addEventListener('click',()=>void open());
 async function maybeOnboard(){const id=getPet();if(!id||loading||prompted.has(id)||!isIdle()||!aiInterface.getSnapshot()?.consent?.valid)return;prompted.add(id);try{const h=await load(id);if(active(id)&&h.status==='unset'&&isIdle())await open();}catch{/* Optional onboarding must not block chat. */}}
 async function reviewRoute(){if(routeReviewed||!aiInterface.getSnapshot())return;const params=new URLSearchParams(location.hash.split('?')[1]||'');if(params.get('preferences')==='1'&&params.get('pet')===getPet()){routeReviewed=true;await open();}}
 return{open,maybeOnboard,reviewRoute};
}
