import{boot,q,wait,settle}from'/mock.mjs';
const results=[],out=document.querySelector('#test-results');
const check=(name,ok)=>{results.push({name,pass:Boolean(ok)});out.textContent=JSON.stringify({status:ok?'RUNNING':'FAIL',checks:results},null,2);if(!ok)throw Error(name);};
const input=()=>document.querySelector('textarea'),form=()=>document.querySelector('form'),button=()=>document.querySelector('.furgo-ai-send'),users=()=>document.querySelectorAll('[data-ai-message-list] .is-user').length;
const type=text=>{input().value=text;input().dispatchEvent(new Event('input',{bubbles:true}));};
const fire=()=>form().dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
try{
for(const service of ['pet_assistant','nutritionist']){
 const c=(n,ok)=>check(service+': '+n,ok);
 await boot(service);type('Synthetic question');fire();
 c('immediate clear and original placeholder',input().value===''&&input().placeholder==='Write a message…');
 c('immediate one optimistic message and Thinking',users()===1&&document.querySelector('[data-chat-message=thinking]')?.textContent.includes('Thinking...'));
 c('same-position button is Stop without form validation',button().type==='button'&&button().getAttribute('aria-label')==='Stop response');
 fire();fire();await wait(()=>q.sends===1);await settle();c('duplicate submit ignored; normal waiting has no panel',q.sends===1&&users()===1&&!document.querySelector('.furgo-ai-recovery-card'));
 type('A newly typed draft');q.finish();await wait(()=>button().dataset.aiState==='send'&&form().getAttribute('aria-busy')==='false');
 c('terminal restores Send and preserves newer draft',input().value==='A newly typed draft'&&button().getAttribute('aria-label')==='Send message');
 c('history merge has one user and one assistant response',users()===1&&document.querySelectorAll('[data-ai-message-list] .is-assistant').length===1);
 c('terminal removes Thinking and recovery panel',!document.querySelector('[data-chat-message=thinking]')&&!document.querySelector('.furgo-ai-recovery-card'));
 await boot(service);document.querySelector('[aria-label="AI mode state"]').value='think';document.querySelector('[aria-label="AI mode state"]').dispatchEvent(new Event('change',{bubbles:true}));type('Think-mode synthetic question');fire();await wait(()=>q.sends===1);await settle();c('Think mode uses same clear/waiting flow and immutable mode',q.body.mode==='think'&&input().value===''&&button().dataset.aiState==='stop');q.finish();await wait(()=>button().dataset.aiState==='send');
 await boot(service);q.local=true;type('Synthetic local safety message');fire();await wait(()=>form().getAttribute('aria-busy')==='false');c('free local response retains one user/reply and restores Send',users()===1&&document.querySelectorAll('[data-ai-message-list] .is-assistant').length===1&&button().dataset.aiState==='send'&&!document.querySelector('[data-chat-message=thinking]'));
 await boot(service);type('Original paused question');fire();await wait(()=>q.sends===1);await settle();q.pause();await wait(()=>form().getAttribute('aria-busy')==='false');type('Preserve my next draft');const resume=[...document.querySelectorAll('.furgo-ai-recovery-card button')].find(b=>b.textContent==='Continue Response');if(!resume)throw Error('Missing explicit continuation');resume.click();await wait(()=>q.sends===2);await settle();q.finish();await wait(()=>form().getAttribute('aria-busy')==='false');c('explicit continuation preserves parent identity, one user message and next draft',q.body.parentId==='dddddddd-dddd-4ddd-8ddd-dddddddddddd'&&q.body.action==='continue_paused'&&users()===1&&input().value==='Preserve my next draft');
 await boot(service);q.reject=true;type('  Original rejected draft  ');fire();await wait(()=>form().getAttribute('aria-busy')==='false');
 c('confirmed pre-admission failure restores exact original',input().value==='  Original rejected draft  '&&users()===0&&button().dataset.aiState==='send');
 await boot(service);q.reject=true;q.deferReject=true;type('Rejected draft');fire();await wait(()=>q.rejectNow);type('Newer draft wins');q.rejectNow();await wait(()=>form().getAttribute('aria-busy')==='false');
 c('late confirmed rejection does not overwrite new typing',input().value==='Newer draft wins');
 await boot(service);q.ambiguous=true;type('Uncertain synthetic question');fire();await wait(()=>form().getAttribute('aria-busy')==='false');await q.tick();await q.tick();await q.tick();
 c('ambiguous failure never restores or automatically resubmits',input().value===''&&q.sends===1&&users()===1);
 c('manual Check Response only after bounded recovery failure',document.querySelector('.furgo-ai-recovery-card')?.textContent.includes('Check Response')&&!document.querySelector('.furgo-ai-recovery-card')?.textContent.includes('Retry Same Request'));
 await boot(service);q.delayReceipt=true;type('Stop before receipt');fire();await wait(()=>q.sends===1);button().click();await settle();
 c('Stop queues safely before request identity',q.stops===0&&q.sends===1&&button().disabled);
 q.receipt();await wait(()=>q.stops===1);c('queued Stop uses original request identity once',q.stopId==='dddddddd-dddd-4ddd-8ddd-dddddddddddd'&&q.sends===1);button().click();await settle();c('duplicate Stop does not duplicate server operation',q.stops===1);q.finish();await wait(()=>button().dataset.aiState==='send');
 await boot(service);type('Interrupt after receipt');fire();await wait(()=>q.sends===1);await settle();q.statusError=true;q.interrupt();await wait(()=>form().getAttribute('aria-busy')==='false');await q.tick();await q.tick();await q.tick();
 c('interruption exposes manual recovery without retransmission',q.sends===1&&users()===1&&document.querySelector('.furgo-ai-recovery-card')?.textContent.includes('Check Response'));
 type('Next draft during recovery');q.statusError=false;q.finish();document.querySelector('.furgo-ai-recovery-card button').click();await wait(()=>button().dataset.aiState==='send');
 c('manual recovery merges persisted reply and preserves next draft',users()===1&&input().value==='Next draft during recovery'&&q.sends===1);
 await boot(service,'after','recovered');await settle();
 c('cross-device pending hydrates Thinking and Stop with no new send',q.sends===0&&button().dataset.aiState==='stop'&&document.querySelector('[data-chat-message=thinking]'));
 button().click();await wait(()=>q.stops===1);c('cross-device Stop keeps original request/pet scope',q.stopId==='dddddddd-dddd-4ddd-8ddd-dddddddddddd'&&q.sends===0);q.finish();await q.tick();await wait(()=>button().dataset.aiState==='send');
 c('cross-device completion restores Send with one stored user',button().dataset.aiState==='send'&&users()===1);
 await boot(service);type('IME draft');input().dispatchEvent(new CompositionEvent('compositionstart'));fire();await settle();c('IME composition cannot submit',q.sends===0);input().dispatchEvent(new CompositionEvent('compositionend'));type('x'.repeat(1201));fire();await settle();c('over-limit submission blocked',q.sends===0);
 await boot(service);type('Do not show after logout');fire();await wait(()=>q.sends===1);q.authChange('SIGNED_OUT',{user:{id:'99999999-9999-4999-8999-999999999999'}});q.finish();await settle();
 c('auth boundary discards late response and private draft',document.querySelector('#app').textContent.includes('sign-in session changed')&&!document.querySelector('#app').textContent.includes('Do not show after logout'));
}
out.textContent=JSON.stringify({status:'PASS',count:results.length,checks:results,providerCalls:0,hostedOperations:0},null,2);
}catch(error){out.textContent=JSON.stringify({status:'FAIL',error:error.message,checks:results},null,2);}
