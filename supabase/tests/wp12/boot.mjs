import{sdk,q}from'../wp11/mock.mjs';import{petAssistantPage,setupPetAssistant}from'/js/pages/pet-assistant.js';
const lang=new URLSearchParams(location.search).get('lang')||'en';
q.messages.push({id:'wp12-language-fixture',role:'user',content:lang==='zh'?'你好，请用中文聊天。':lang==='ms'?'Boleh berbual dalam Bahasa Melayu?':'Hello! Please speak English.',sequence:'1'});
document.querySelector('#fixture-root').innerHTML=petAssistantPage();
localStorage.setItem(`wp11-fixture-prefs:${q.owner}:11000000-0000-4000-8000-000000000001`,JSON.stringify({revision:1,status:'skipped',document:{traits:[],favourite_activities:[],likes:[],dislikes:[],owner_title:'',tone:'',custom_preferences:''}}));
setupPetAssistant(sdk);
// Isolated rendering and UI assertions only;no production data or network calls.
const params=new URLSearchParams(location.search),preview=params.get('preview')||'header';
const ui=await import('/js/furgo-ai-personality-copy.js');
const originalRpc=sdk.rpc.bind(sdk),mutations=[];sdk.rpc=async(name,args)=>{if(name==='furgo_ai_set_pet_preferences')mutations.push({...args});return originalRpc(name,args);};
const wait=async predicate=>{for(let n=0;n<150;n++){if(predicate())return;await new Promise(resolve=>setTimeout(resolve,20));}throw Error('UI readiness timeout');};
try{
 await wait(()=>document.querySelector('.furgo-ai-personality-trigger')&&document.querySelector('[data-ai-message-list]')?.textContent.includes(q.messages[0].content));
 const trigger=document.querySelector('.furgo-ai-personality-trigger'),selector=document.querySelector('[data-pet-assistant-toggle]');
 const box=e=>{const b=e.getBoundingClientRect();return{x:b.x,y:b.y,width:b.width,height:b.height};};
 const checks={sameHeight:Math.abs(box(trigger).height-box(selector).height)<1,sameVerticalCenter:Math.abs((box(trigger).y+box(trigger).height/2)-(box(selector).y+box(selector).height/2))<1,sameRow:box(trigger).x>=box(selector).x+box(selector).width,noHorizontalOverflow:document.documentElement.scrollWidth<=innerWidth,outlineColor:getComputedStyle(trigger).borderTopColor==='rgb(254, 120, 1)',transparent:getComputedStyle(trigger).backgroundColor==='rgba(0, 0, 0, 0)',orangeText:getComputedStyle(trigger).color==='rgb(254, 120, 1)'};
 if(preview!=='header'){
  // A skipped revision is a supported state with both Skip and preference deletion available.
  trigger.click();await wait(()=>document.querySelector('[data-personality-form]'));
  const form=document.querySelector('[data-personality-form]'),dialog=form.closest('dialog'),copy=ui.personalityUiText(lang),del=form.querySelector('[data-personality-reset]'),skip=form.querySelector('[data-personality-skip]');
  Object.assign(checks,{backgroundMatchesChat:getComputedStyle(dialog).backgroundColor===getComputedStyle(document.querySelector('.pet-assistant-chat')).backgroundColor,exactIntro:dialog.querySelector('[data-personality-notice]').textContent===copy.intro,localizedSave:form.querySelector('[type=submit]').textContent===copy.save,localizedSkip:skip.textContent===copy.skip,localizedDelete:del.textContent===copy.delete,localizedClose:dialog.querySelector('.furgo-ai-dialog-close').getAttribute('aria-label')===copy.close,privacyRetained:dialog.querySelector('details p').textContent.includes('OpenAI'),privacyCollapsed:!dialog.querySelector('details').open,redDelete:getComputedStyle(del).backgroundColor==='rgb(220, 38, 38)',whiteDeleteText:getComputedStyle(del).color==='rgb(255, 255, 255)',skipOutline:getComputedStyle(skip).borderTopColor==='rgb(254, 120, 1)'&&getComputedStyle(skip).backgroundColor==='rgba(0, 0, 0, 0)',noDialogHorizontalOverflow:dialog.scrollWidth<=dialog.clientWidth});
  if(preview==='checks'){
   del.click();await new Promise(resolve=>setTimeout(resolve,30));checks.unconfirmedDeletionDenied=mutations.length===0&&form.querySelector('[data-personality-status]').textContent===copy.confirmDelete;
   form.querySelector('[data-personality-confirm]').checked=true;del.click();await wait(()=>mutations.length===1&&form.querySelector('[data-personality-status]').textContent===copy.deleted);
   checks.confirmedDeleteUsesExistingReset=mutations[0].p_action==='reset'&&mutations[0].p_confirmed===true&&mutations[0].p_expected===1;
   checks.onlyPreferenceRpcMutated=mutations.length===1;checks.chatAndWalletPreserved=q.messages.length===1&&q.energy===100;checks.petUnchanged=document.querySelector('[data-selected-pet]').dataset.selectedPet==='11000000-0000-4000-8000-000000000001';
  }
  if(preview==='popup')form.querySelector('[name=traits]').checked=true; // Visual-only selection;never saved.
  if(preview==='actions')del.scrollIntoView({block:'end'});
 }
 const result={viewport:{width:innerWidth,height:innerHeight},language:lang,preview,petButton:box(selector),personalityButton:box(trigger),checks,passed:Object.values(checks).every(Boolean),providerCalls:q.sends};
 const output=document.createElement('pre');output.id='wp12-results';output.hidden=true;output.textContent=JSON.stringify(result);document.body.append(output);document.documentElement.dataset.wp12Result=result.passed?'pass':'fail';
}catch(error){const output=document.createElement('pre');output.id='wp12-results';output.textContent=JSON.stringify({error:error.message});document.body.append(output);}
