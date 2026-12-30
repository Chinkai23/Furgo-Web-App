import { aiConsentCheckboxLabel } from './legal/ai-text-v1.js';
import { captureCloudSession } from './app-data-sync.js';
import { applyFurgoCoinBalance } from './coin-wallet.js';
import { escapeHTML } from './shared.js';

// Decimal strings remain intact. Never round a financial balance through Number.
export function energyFloor(value) {
  if (typeof value === 'number' && (!Number.isSafeInteger(value) || value < 0)) throw new Error('Unsafe wallet balance');
  const match = /^(\d+)(?:\.\d+)?$/.exec(String(value));
  if (!match) throw new Error('Invalid wallet balance');
  return BigInt(match[1]);
}
const whole = value => energyFloor(value).toLocaleString();

export function setupAiInterface({ root, supabase, service, prefix, clearHistory }) {
  const sessionCurrent = captureCloudSession();
  const current = () => sessionCurrent() && root.isConnected;
  const find = suffix => root.querySelector(`[data-${prefix}-${suffix}]`);
  const status = find('energy-status');
  const value = find('energy-value');
  const meter = root.querySelector('.pet-assistant-energy-meter');
  const fill = find('energy-fill');
  const topup = find('energy-topup');
  const coins = find('coins');
  const form = root.querySelector('form');
  const title = service === 'pet_assistant' ? 'Pet Assistant' : 'Nutritionist';
  let balance = null, coinBalance = null, consent = null, busy = false;
  let claimOperation = null, inlineCoins = 1n;
  let customer = null, exchangeState = null, welcomePrompted = false, loading = true;
  let modal = null, modalOpener = null;
  const say = text => { if (current() && status) status.textContent = text; };
  const rpc = async (name, args = {}) => {
    if (!current()) throw new Error('Session changed');
    const { data, error } = await supabase.rpc(name, args);
    if (!current()) throw new Error('Session changed');
    if (error) throw error;
    return data;
  };
  const reward = document.createElement('button'); reward.type='button'; reward.className='furgo-ai-reward';
  const actions=document.createElement('div');actions.className='furgo-ai-energy-actions';topup?.before(actions);
  const inline=document.createElement('div');inline.className='furgo-ai-inline-energy';
  const minus=document.createElement('button'),plus=document.createElement('button');minus.type=plus.type='button';minus.textContent='−';plus.textContent='+';minus.setAttribute('aria-label','Decrease Coins');plus.setAttribute('aria-label','Increase Coins');
  inline.append(minus);if(topup)inline.append(topup);inline.append(plus);actions.append(reward,inline);
  const recovery=document.createElement('button');recovery.type='button';recovery.className='furgo-ai-recovery';recovery.textContent='Check Energy Exchange';root.querySelector('.pet-assistant-energy-coins')?.after(recovery);
  const settings=root.querySelector('[data-ai-settings]');
  const mode=document.createElement('select');mode.setAttribute('aria-label','AI mode state');mode.hidden=true;mode.disabled=true;
  mode.innerHTML='<option value="">Modes unavailable</option>';
  const modeChoice=document.createElement('span');modeChoice.className='furgo-ai-mode-choice';
  const modeTrigger=document.createElement('button');modeTrigger.type='button';modeTrigger.className='furgo-ai-mode-trigger';modeTrigger.setAttribute('aria-label','Choose AI model');modeTrigger.setAttribute('aria-haspopup','listbox');modeTrigger.setAttribute('aria-expanded','false');
  modeChoice.append(mode,modeTrigger);form?.insertBefore(modeChoice,form.querySelector('[type=submit]'));
  let references=null;
  const estimateLabel=(id=mode.value)=>{const images=Boolean(root.querySelector('[data-ai-file]'));const ref=references?.groups?.find(x=>x.mode===id&&x.image_assisted===images);return ref?.available&&ref.display_energy!=null?'Est. '+ref.display_energy+' Energy / response':'Energy estimate unavailable';};
  let modePopover=null;
  function closeModes(focus=false){const pop=modePopover;modePopover=null;if(pop){pop.remove();modeTrigger.setAttribute('aria-expanded','false');modeTrigger.removeAttribute('aria-controls');if(focus&&current())modeTrigger.focus({preventScroll:true});}}
  function syncModel(){
    const item=customer?.modes?.find(m=>m.mode===mode.value);modeTrigger.textContent=item?.display_name||({instant:'Instant',think:'Think'}[mode.value])||'Choose model';modeTrigger.disabled=mode.disabled||busy||loading;
    modeTrigger.title=item&&!item.available?'This model is currently unavailable.':modeTrigger.textContent;
    if(modeTrigger.disabled)closeModes();
  }
  function positionModes(){
    if(!modePopover)return;const r=modeTrigger.getBoundingClientRect(),v=window.visualViewport;
    const left=v?.offsetLeft||0,top=v?.offsetTop||0,width=v?.width||innerWidth;
    modePopover.style.maxWidth=Math.max(180,width-24)+'px';modePopover.style.maxHeight=Math.max(80,r.top-top-12)+'px';
    const box=modePopover.getBoundingClientRect();modePopover.style.left=Math.max(left+12,Math.min(r.right-box.width,left+width-box.width-12))+'px';modePopover.style.top=Math.max(top+8,r.top-box.height-6)+'px';
  }
  modeTrigger.addEventListener('click',()=>{
    if(modePopover){closeModes(true);return;}if(!current()||modeTrigger.disabled)return;
    const pop=document.createElement('div');modePopover=pop;pop.className='furgo-ai-model-popover';pop.id='furgo-model-'+crypto.randomUUID();modeTrigger.setAttribute('aria-controls',pop.id);modeTrigger.setAttribute('aria-expanded','true');
    const list=document.createElement('div');list.setAttribute('role','listbox');list.setAttribute('aria-label','AI capabilities');pop.append(list);
    for(const item of customer?.modes||[]){if(!['instant','think'].includes(item.mode))continue;const option=document.createElement('button');option.type='button';option.setAttribute('role','option');option.setAttribute('aria-selected',String(item.mode===mode.value));option.disabled=!item.available;option.dataset.mode=item.mode;
      const label=document.createElement('strong');label.textContent=item.display_name;option.append(label);const description={instant:'Fast responses for everyday questions',think:'More reasoning for complex questions'}[item.mode];if(description){const desc=document.createElement('small');desc.textContent=description;option.append(desc);}{const estimate=document.createElement('small');estimate.textContent=estimateLabel(item.mode);option.append(estimate);}if(!item.available){const note=document.createElement('small');note.textContent='Currently unavailable';option.append(note);}
      option.addEventListener('click',()=>{if(option.disabled)return;mode.value=item.mode;mode.dispatchEvent(new Event('change',{bubbles:true}));closeModes(true);});list.append(option);}
    const save=document.createElement('button');save.type='button';save.className='furgo-ai-popover-default';save.textContent='Set As Default';save.disabled=!customer?.modes?.some(m=>m.mode===mode.value&&m.available);save.addEventListener('click',async()=>{if(busy||save.disabled)return;const selected=mode.value;busy=true;render();try{await rpc('furgo_ai_set_mode_preference',{p_service:service,p_mode:selected,p_config_version:customer.config_version});await refresh();say('Default saved for this AI.');}catch{say('Default could not be saved. Check availability in Settings.');}finally{busy=false;closeModes(true);render();}});pop.append(save);
    const note=document.createElement('p');note.textContent='Energy estimates are for reference only. Actual usage may vary depending on the conversation.';pop.append(note);document.body.append(pop);positionModes();
    (pop.querySelector('[role=option][aria-selected=true]:not(:disabled)')||pop.querySelector('[role=option]:not(:disabled)'))?.focus();
    pop.addEventListener('keydown',e=>{const options=[...pop.querySelectorAll('[role=option]:not(:disabled)')],index=options.indexOf(document.activeElement);if(e.key==='Escape'){e.preventDefault();closeModes(true);}if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();const n=e.key==='Home'?0:e.key==='End'?options.length-1:(index+(e.key==='ArrowDown'?1:-1)+options.length)%options.length;options[n]?.focus();}});
    pop.addEventListener('keydown',e=>{if(e.key==='Tab')setTimeout(()=>{if(modePopover===pop&&!pop.contains(document.activeElement)&&document.activeElement!==modeTrigger)closeModes();},0);});
  });
  modeTrigger.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown'].includes(e.key)&&!modePopover){e.preventDefault();modeTrigger.click();}});
  document.addEventListener('pointerdown',e=>{if(modePopover&&!modePopover.contains(e.target)&&!modeChoice.contains(e.target))closeModes();});
  window.addEventListener('resize',positionModes);window.visualViewport?.addEventListener('resize',positionModes);window.visualViewport?.addEventListener('scroll',positionModes);window.addEventListener('scroll',positionModes,true);
  const modeCleanup=new MutationObserver(()=>{if(!current()){closeModes();modeCleanup.disconnect();}});modeCleanup.observe(document.body,{childList:true,subtree:true});
  supabase.auth.onAuthStateChange?.(()=>closeModes());
  const canGenerate = () => Boolean(hasPet && !loading && customer?.can_generate && consent?.valid && customer.modes?.some(m => m.mode === mode.value && m.available));
  mode.addEventListener('change', () => {render();syncModel();});
  const updateModes = () => {
    const selection = mode.value || customer?.default_mode || (customer?.modes?.some(m => m.mode === 'instant') ? 'instant' : '');
    mode.replaceChildren();
    const placeholder = new Option(customer?.modes?.some(m => m.available) ? 'Choose a mode' : 'Modes unavailable', '');
    mode.add(placeholder);
    for (const item of customer?.modes || []) {
      const option = new Option(item.display_name + (item.available ? '' : ' — unavailable'), item.mode);
      option.disabled = !item.available; mode.add(option);
    }
    mode.value = selection;
    if (!mode.value && selection) { const unavailable = new Option('Saved default unavailable', selection); unavailable.disabled = true; mode.add(unavailable); mode.value = selection; }
    mode.disabled = !customer?.modes?.some(m => m.available);
  };
  const fitRing = () => {
    if (!current() || !meter || !value) return;
    const diameter = Math.min(meter.clientWidth, meter.clientHeight);
    if (!diameter) return;
    const copy = meter.querySelector('.pet-assistant-energy-meter-copy'), label = copy.querySelector('span');
    const width = diameter * .62, height = diameter * .50;
    const fit = (element, maximum, availableHeight) => {
      let lo = .1, hi = maximum;
      for (let i=0;i<16;i++) {const size=(lo+hi)/2;element.style.fontSize=size+'px';
        if(element.getBoundingClientRect().width<=width && element.getBoundingClientRect().height<=availableHeight)lo=size;else hi=size;}
      element.style.fontSize=lo+'px';
    };
    fit(label, Math.min(14,diameter*.105), height*.3);
    fit(value, Math.min(48,diameter*.31), height-label.getBoundingClientRect().height-3);
  };
  const ringResize = new ResizeObserver(() => {if(current())fitRing();else ringResize.disconnect();});
  if (meter) ringResize.observe(meter);
  document.fonts?.ready.then(fitRing);
  const render = (animate = false) => {
    if (!current()) return;
    if (value) value.textContent = balance === null ? '—' : whole(balance);
    fitRing();
    if (coins) coins.textContent = coinBalance === null ? '—' : coinBalance.toLocaleString();
    const percentage = balance === null ? 0 : Number(energyFloor(balance) > 100n ? 100n : energyFloor(balance));
    meter?.setAttribute('aria-valuenow', String(percentage));
    meter?.setAttribute('aria-valuetext', balance === null ? 'Energy unavailable' : `${whole(balance)} Energy`);
    if (fill) fill.style.strokeDashoffset = String(326.73 * (1 - percentage / 100));
    settings.disabled = busy || loading;
    const unresolved = !exchangeState || exchangeState.state !== 'none';
    const eligibility=customer?.reward,showReward=Boolean(eligibility?.claim_eligible||eligibility?.welcome_eligible);
    reward.hidden=!showReward;inline.hidden=showReward;
    reward.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 9h18v4H3zm2 4v8h14v-8M12 9v12M12 9C6 9 5 7 6 5c2-3 6 1 6 4Zm0 0c6 0 7-2 6-4-2-3-6 1-6 4Z"/></svg> Add '+(eligibility?.amount?whole(eligibility.amount):'—')+' Free Energy';
    reward.disabled=busy||loading||!showReward;
    if(topup){topup.textContent='Add '+(inlineCoins*100n).toLocaleString()+' Energy';topup.disabled=busy||loading||balance===null||coinBalance===null||inlineCoins>coinBalance||!customer?.can_exchange||!consent?.valid||unresolved;}
    minus.disabled=busy||loading||inlineCoins<=1n||!customer?.can_exchange||!consent?.valid||unresolved;plus.disabled=busy||loading||coinBalance===null||inlineCoins>=coinBalance||!customer?.can_exchange||!consent?.valid||unresolved;
    const rate=root.querySelector('.pet-assistant-energy-rate');if(rate)rate.textContent=showReward?('Free reward · '+((eligibility?.claim_interval||1)===1?'Once a day':'Every '+eligibility.claim_interval+' calendar days')):'Spend '+inlineCoins.toLocaleString()+' '+(inlineCoins===1n?'Coin':'Coins')+' → Get '+(inlineCoins*100n).toLocaleString()+' Energy';
    syncModel();
    recovery.hidden = exchangeState?.state === 'none'; recovery.disabled = busy;
    const submit = form?.querySelector('[type="submit"]');
    if (submit) { submit.dataset.aiAvailable = String(!busy && !loading && canGenerate()); if (!form?.hasAttribute('data-ai-chat-managed')) submit.disabled = busy || loading || !canGenerate(); }
    root.dispatchEvent(new CustomEvent('furgo-ai-availability'));
    if (animate && value && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      value.animate([{ opacity: .55, transform: 'scale(.96)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 320 });
    }
  };
  const petEmpty=document.createElement('section');petEmpty.className='pet-assistant-no-pets';petEmpty.hidden=true;
  petEmpty.innerHTML='<h2>Add Your Pet</h2><p>Add a pet profile to start using Furgo AI.</p><a class="button button-primary" href="#pet-profile?mode=add&amp;from=home">Add Pet Profile</a>';
  root.append(petEmpty);let hasPet=false;
  const refresh = async () => {
    loading = true; render(); say('Loading Energy…');
    try {
      const results = await Promise.allSettled([
        rpc('furgo_ai_customer_status', { p_service: service }),
        rpc('furgo_ai_exchange_status', { p_service: service }),
        rpc('furgo_ai_energy_references', { p_service: service }),
        rpc('furgo_ai_pet_eligibility', {}),
      ]);
      if (!current()) return;
      const [snapshot, operation, reference, eligibility] = results;
      hasPet=eligibility.status==='fulfilled' && eligibility.value===true;
      petEmpty.hidden=hasPet;
      const composer=root.querySelector('form');if(composer)composer.hidden=!hasPet;
      const energy=root.querySelector('.pet-assistant-energy-layout');if(energy)energy.hidden=!hasPet;
      references = reference.status === 'fulfilled' ? reference.value : null;
      const previousDay = customer?.reward?.day;
      customer = snapshot.status === 'fulfilled' ? snapshot.value : null;
      if (customer?.reward?.claimed || (previousDay && customer?.reward?.day !== previousDay)) claimOperation = null;
      exchangeState = operation.status === 'fulfilled' ? operation.value : null;
      balance = customer ? String(customer.energy) : null;
      if (balance !== null) energyFloor(balance);
      coinBalance = customer ? energyFloor(customer.coins) : null;
      consent = customer?.consent || null;
      updateModes();
      if (coinBalance !== null && coinBalance <= BigInt(Number.MAX_SAFE_INTEGER)) applyFurgoCoinBalance(Number(coinBalance));
      say(!customer ? 'Energy balance is unavailable. Retry in AI Settings.' : !exchangeState ? 'Exchange recovery is unavailable. New exchanges are disabled.' :
        exchangeState.state !== 'none' ? 'Review your previous Energy exchange before starting another.' :
        !consent?.version ? 'AI consent is unavailable. Claims and exchange are disabled.' :
        !consent.valid ? 'Consent required. Manage consent in AI Settings.' :
        !customer.modes?.some(m => m.available) ? 'AI modes are currently unavailable.' : '');
    } catch { balance = null; customer = null; references = null; exchangeState = null; say('Energy balance is unavailable. Retry in AI Settings.'); }
    loading = false; render();
    if (hasPet && !welcomePrompted && !busy && !modal && customer?.reward?.welcome_eligible && exchangeState?.state === 'none') {
      welcomePrompted = true; reward.click();
    }
  };
  const close = () => { if (!busy && modal) { const opener = modalOpener; modal.close(); modal.remove(); modal = null; modalOpener = null; if (opener?.isConnected) opener.focus({ preventScroll: true }); } };
  function open(heading, content, opener = document.activeElement) {
    close();
    if (modal || !current()) return null;
    modalOpener = opener;
    const dialog = document.createElement('dialog'); modal = dialog;
    const headingId = `furgo-ai-heading-${crypto.randomUUID()}`;
    dialog.setAttribute('aria-labelledby', headingId);
    dialog.className = `furgo-ai-dialog ${service === 'nutritionist' ? 'is-nutritionist' : ''}`;
    dialog.innerHTML = `<div class="furgo-ai-dialog-body"><button type="button" class="furgo-ai-dialog-close" aria-label="Close popup">×</button><span class="furgo-ai-eyebrow">FURGO AI</span><h2 id="${headingId}">${heading}</h2>${content}<p class="furgo-ai-dialog-status" role="status" aria-live="polite"></p></div>`;
    root.append(dialog);
    dialog.querySelector('.furgo-ai-dialog-close').addEventListener('click', close);
    dialog.addEventListener('cancel', e => { e.preventDefault(); close(); });
    dialog.addEventListener('click', e => { if (e.target === dialog) close(); });
    dialog.showModal();
    return dialog;
  }
  const notice = (dialog, text) => { if (current() && dialog.isConnected) dialog.querySelector('[role="status"]').textContent = text; };
  const disclosure = () => consent?.version && consent?.disclosure ? `<p class="furgo-ai-disclosure">${escapeHTML(consent.disclosure)}</p><p>Consent version: ${escapeHTML(consent.version)}</p><p><a href="#privacy" target="_blank" rel="noopener">Privacy Policy</a> · <a href="#terms" target="_blank" rel="noopener">Terms of Service</a></p>` : '<p>Current AI consent information is unavailable.</p>';
  reward.addEventListener('click', () => {
    reward.focus({ preventScroll: true });
    if (busy || !(customer?.reward?.welcome_eligible || customer?.reward?.claim_eligible)) return;
    const needsConsent = !consent?.valid;
    const version = consent?.version;
    const dialog = open(!customer.reward.first_claim ? `${whole(customer.reward.amount)} Free ${title} Energy` : 'Free Energy', `${needsConsent ? disclosure() + '<label class="furgo-ai-consent"><input type="checkbox" data-ai-consent> ' + escapeHTML(aiConsentCheckboxLabel(consent?.version)) + '</label>' : ''}<p>One manual reward per AI every ${customer.reward.claim_interval||1} MYT calendar day(s). Welcome and interval rewards are the same claim. Current reward: ${whole(customer.reward.amount)} Energy. Next eligible date: ${customer.reward.next_eligible_day||'After the first claim'}. Eligibility uses the server’s Malaysian reward day.</p><button type="button" class="button button-primary" data-ai-claim ${needsConsent ? 'disabled' : ''}>${needsConsent ? 'Agree & Claim' : 'Claim Free Energy'}</button>`);
    if (!dialog) return;
    const button = dialog.querySelector('[data-ai-claim]');
    dialog.querySelector('[data-ai-consent]')?.addEventListener('change', e => { button.disabled = !e.target.checked; });
    button.addEventListener('click', async () => {
      if (busy || (needsConsent && !dialog.querySelector('[data-ai-consent]').checked)) return;
      busy = true; button.disabled = true; render(); notice(dialog, 'Confirming reward…');
      try {
        if (needsConsent) {
          consent = { ...consent, ...await rpc('furgo_ai_set_consent', { p_service: service, p_version: version, p_grant: true, p_explicit: true }) };
          if (!consent.valid) throw new Error('Consent unavailable');
        }
        claimOperation ||= crypto.randomUUID();
        const result = await rpc('furgo_ai_claim', { p_service: service, p_operation: claimOperation });
        energyFloor(result.energy); balance = result.energy; claimOperation = null;
        customer.reward = { ...customer.reward, claimed: true, claim_eligible: false, welcome_eligible: false };
        render(true);
        busy = false; close(); await refresh(); say('Free Energy claimed.'); render(true);
      } catch (error) {
        if (String(error.message).includes('Daily reward already claimed')) {
          claimOperation = null; notice(dialog, 'Today’s reward has already been claimed.');
        } else notice(dialog, 'Reward unavailable or not confirmed. Retry safely, or close and refresh in AI Settings.');
        // A version may have changed. Never silently consent to its replacement.
        await refresh();
      } finally { busy = false; button.disabled = !customer?.reward?.claim_eligible && !customer?.reward?.welcome_eligible || (needsConsent && !dialog.querySelector('[data-ai-consent]').checked); render(); }
    });
  });
  async function readExchange() {
    exchangeState = await rpc('furgo_ai_exchange_status', { p_service: service });
    await refresh();
    return exchangeState;
  }
  function showExchange() {
    const state = exchangeState;
    if (state?.state === 'none') { open('Energy Exchange', '<p>No pending exchange was found. This status check did not submit an exchange.</p>'); return; }
    const settled = state?.state === 'settled', rejected = state?.state === 'rejected';
    const dialog = open('Energy Exchange', settled ? `<p>${whole(state.coins_requested)} Coins exchanged for ${(energyFloor(state.coins_requested) * 100n).toLocaleString()} Energy.</p><p>Exchange completed.</p><button type="button" class="button button-primary" data-ai-ack-exchange>Done</button>` :
      rejected ? `<p>${state.reason === 'insufficient_coins' ? 'Insufficient Furgo Coins. No exchange was completed.' : 'Exchange denied. No exchange was completed.'}</p><button type="button" class="button" data-ai-ack-exchange>Dismiss Result</button>` :
      `${state?.state === 'pending' ? `<p>Pending exchange: ${whole(state.coins_requested)} Coins for ${(energyFloor(state.coins_requested) * 100n).toLocaleString()} Energy.</p>` : ''}<p>${state?.state === 'pending' ? 'This exchange has no confirmed result. Check its status or explicitly retry the same operation.' : 'Exchange status is unavailable. Check again before starting a new exchange.'}</p><button type="button" class="button" data-ai-check-exchange>Check Status</button>${state?.state === 'pending' ? `<button type="button" class="button button-primary" data-ai-retry-exchange ${!customer?.can_exchange ? 'disabled' : ''}>Retry Same Exchange</button>` : ''}`);
    if (!dialog) return;const reference=document.createElement('p');reference.className='furgo-ai-fine';reference.textContent=estimateLabel()+' Energy estimates are for reference only. Actual usage may vary depending on the conversation.';dialog.append(reference);
    dialog.querySelector('[data-ai-ack-exchange]')?.addEventListener('click', async e => {
      if (busy) return;
      busy = true; e.target.disabled = true;
      try {
        await rpc('furgo_ai_ack_exchange', { p_service: service, p_operation: state.operation });
        inlineCoins = 1n; busy = false; close(); await refresh();
      } catch { notice(dialog, 'Could not confirm acknowledgement. Check exchange status again.'); }
      finally { busy = false; render(); }
    });
    dialog.querySelector('[data-ai-check-exchange]')?.addEventListener('click', async e => {
      if (busy) return;
      busy = true; e.target.disabled = true;
      try { await readExchange(); busy = false; close(); if (exchangeState?.state !== 'none') showExchange(); }
      catch { notice(dialog, 'Exchange status is unavailable. No new exchange was submitted.'); }
      finally { busy = false; e.target.disabled = false; render(); }
    });
    dialog.querySelector('[data-ai-retry-exchange]')?.addEventListener('click', async e => {
      if (busy) return;
      busy = true; e.target.disabled = true;
      try {
        exchangeState = await rpc('furgo_ai_submit_exchange', { p_service: service, p_operation: state.operation });
        await refresh(); busy = false; close(); showExchange();
      } catch { notice(dialog, 'Exchange not confirmed. Check status; a fresh exchange will not be submitted.'); }
      finally { busy = false; e.target.disabled = false; render(); }
    });
  }
  recovery.addEventListener('click', async () => {
    if (busy) return;
    busy = true; render();
    try { await readExchange(); busy = false; if (exchangeState?.state !== 'none') showExchange(); }
    catch { busy = false; showExchange(); }
    finally { busy = false; render(); }
  });
  minus.addEventListener('click',()=>{if(!minus.disabled){inlineCoins--;render();}});
  plus.addEventListener('click',()=>{if(!plus.disabled){inlineCoins++;render();}});
  topup?.addEventListener('click',async()=>{
    if(busy||topup.disabled||!consent?.valid||!customer?.can_exchange||exchangeState?.state!=='none')return;
    busy=true;render();say('Confirming Energy exchange…');
    try{
      exchangeState=await rpc('furgo_ai_prepare_exchange',{p_service:service,p_coins:inlineCoins.toString()});
      if(exchangeState.created)exchangeState=await rpc('furgo_ai_submit_exchange',{p_service:service,p_operation:exchangeState.operation});
      await refresh();busy=false;showExchange();render(true);
    }catch{
      exchangeState||={state:'unavailable'};if(exchangeState.state==='none')exchangeState=null;
      say('Exchange not confirmed. Check Energy Exchange to recover its server result. No fresh exchange will be submitted.');
    }finally{busy=false;render();}
  });
  settings.addEventListener('click', () => {
    settings.focus({ preventScroll: true });
    closeModes();
    const currentDefault=customer?.modes?.find(m=>m.mode===customer?.default_mode)?.display_name||({instant:'Instant',think:'Think'}[customer?.default_mode])||'Not set';
    const actualService=service==='pet_assistant'?'Pet Assistant':'AI Nutritionist';
    const icon=(path)=>'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="'+path+'"/></svg>';
    const brain=icon('M9 5a3 3 0 0 0-5 3 3 3 0 0 0-1 5 3 3 0 0 0 4 5 3 3 0 0 0 4 2V4a3 3 0 0 0-2 1m6 0a3 3 0 0 1 5 3 3 3 0 0 1 1 5 3 3 0 0 1-4 5 3 3 0 0 1-4 2V4a3 3 0 0 1 2 1');
    const shield=icon('M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6Zm-4 9 3 3 5-6');
    const trash=icon('M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7');
    const dialog=open('AI Settings',`<button type="button" class="furgo-ai-setting-row" data-ai-model-section aria-expanded="false">${brain}<span><strong>Default Model</strong><small>${escapeHTML(currentDefault)}</small></span><span aria-hidden="true">›</span></button><div class="furgo-ai-default-panel" data-ai-model-panel hidden><label>Default capability<select aria-label="Preferred AI capability"></select></label><button type="button" class="button" data-ai-save-mode>Set As Default</button><p data-ai-mode-status></p><p class="furgo-ai-fine" data-ai-preferred-estimate>${escapeHTML(estimateLabel())}. Energy estimates are for reference only. Actual usage may vary depending on the conversation.</p></div><section class="furgo-ai-privacy-section"><div class="furgo-ai-setting-heading">${shield}<span><strong>AI Privacy &amp; Consent</strong><small class="${consent?.valid?'is-granted':'is-unavailable'}">${consent?.valid?'Consent Granted':'Consent Required'}</small></span></div><div class="furgo-ai-consent-panel"><dl><div><dt>Consent Version</dt><dd>${escapeHTML(consent?.version||'Unavailable')}</dd></div><div><dt>Applies to</dt><dd>${actualService}</dd></div></dl><p class="furgo-ai-disclosure">${escapeHTML(consent?.disclosure||'Current consent information is unavailable.')}</p><p><a href="#privacy" target="_blank" rel="noopener">Privacy Policy</a> · <a href="#terms" target="_blank" rel="noopener">Terms of Service</a></p><p>You can withdraw consent at any time. Your Energy balance is preserved. Withdrawal disables generation, rewards and Coin exchange. Authorized history viewing and deletion remain available.</p>${!consent?.valid&&consent?.version?'<label class="furgo-ai-consent"><input type="checkbox" data-ai-settings-consent> ' + escapeHTML(aiConsentCheckboxLabel(consent?.version)) + '</label><button type="button" class="button" data-ai-grant disabled>Give Consent</button>':''}<button type="button" class="button furgo-ai-withdraw" data-ai-withdraw ${!consent?.valid?'disabled':''}>Withdraw AI Consent</button></div></section><button type="button" class="furgo-ai-setting-row furgo-ai-clear-row" data-ai-clear>${trash}<span><strong>Clear Chat History</strong><small>Delete this conversation’s history.</small></span><span aria-hidden="true">›</span></button><button type="button" class="furgo-ai-settings-refresh" data-ai-refresh>Refresh status</button>`);
    if(!dialog)return;dialog.classList.add('furgo-ai-settings-dialog');
    dialog.querySelector('h2').insertAdjacentHTML('afterbegin','<span class="furgo-ai-settings-icon" aria-hidden="true">⚙</span> ');
    const modelRow=dialog.querySelector('[data-ai-model-section]'),modelPanel=dialog.querySelector('[data-ai-model-panel]');modelRow.addEventListener('click',()=>{modelPanel.hidden=!modelPanel.hidden;modelRow.setAttribute('aria-expanded',String(!modelPanel.hidden));if(!modelPanel.hidden)modelPanel.querySelector('select').focus();});
    const preferred = dialog.querySelector('[aria-label="Preferred AI capability"]');
    for (const option of mode.options) preferred.add(option.cloneNode(true));
    preferred.value = customer?.default_mode || mode.value;
    preferred.disabled = mode.disabled;
    const saveMode = dialog.querySelector('[data-ai-save-mode]');
    const syncSave = () => { saveMode.disabled = busy || !customer?.modes?.some(m => m.mode === preferred.value && m.available); dialog.querySelector('[data-ai-preferred-estimate]').textContent=estimateLabel(preferred.value)+'. Energy estimates are for reference only. Actual usage may vary depending on the conversation.'; };
    preferred.addEventListener('change', syncSave); syncSave();
    dialog.querySelector('[data-ai-mode-status]').textContent = customer?.default_mode ? 'Saved default is retained independently for this AI.' : 'Choose Instant or Think to save a default for this AI.';
    saveMode.addEventListener('click', async () => {
      if (busy || saveMode.disabled) return;
      const selected = preferred.value;
      busy = true; preferred.disabled = true; syncSave();
      try {
        await rpc('furgo_ai_set_mode_preference', { p_service: service, p_mode: selected, p_config_version: customer.config_version });
        mode.value = selected; await refresh();dialog.querySelector('[data-ai-model-section] small').textContent=customer?.modes?.find(m=>m.mode===selected)?.display_name||selected;notice(dialog, 'Default saved for this AI.');
      } catch { notice(dialog, 'Default could not be saved. Refresh to check model availability.'); }
      finally { busy = false; preferred.disabled = mode.disabled; syncSave(); render(); }
    });
    const grant = dialog.querySelector('[data-ai-grant]');
    const version = consent?.version;
    dialog.querySelector('[data-ai-settings-consent]')?.addEventListener('change', e => { grant.disabled = !e.target.checked; });
    grant?.addEventListener('click', async () => {
      if (busy || !dialog.querySelector('[data-ai-settings-consent]').checked) return;
      busy = true; grant.disabled = true;
      try {
        consent = { ...consent, ...await rpc('furgo_ai_set_consent', { p_service: service, p_version: version, p_grant: true, p_explicit: true }) };
        busy = false; close(); await refresh();
      } catch { notice(dialog, 'Consent could not be confirmed. Refresh to review the current version.'); }
      finally { busy = false; render(); }
    });
    dialog.querySelector('[data-ai-withdraw]').addEventListener('click', async e => {
      if (busy) return;
      busy = true; e.target.disabled = true; render();
      try {
        await rpc('furgo_ai_set_consent', { p_service: service, p_version: consent.version, p_grant: false, p_explicit: true });
        consent = { ...consent, valid: false };
        if (customer?.reward) customer.reward = { ...customer.reward, claim_eligible: false, welcome_eligible: false };
        render(); await refresh();
        busy = false; close(); render(); settings.click();
        if (modal) notice(modal, 'Consent withdrawn for this service.');
      } catch { notice(dialog, 'Could not confirm withdrawal. Refresh and try again.'); e.target.disabled = false; }
      finally { busy = false; render(); }
    });
    dialog.querySelector('[data-ai-clear]').addEventListener('click', () => {
      close();
      const confirmation = open('Clear Chat?', '<p>Delete the active chat history for this conversation. Energy and Coin balances are preserved. Financial records and applicable secured backups are retained separately.</p><button type="button" class="button button-primary" data-ai-confirm-clear>Delete Chat History</button>');
      confirmation?.querySelector('[data-ai-confirm-clear]').addEventListener('click', async e => {
        if (busy || !clearHistory) return;
        busy = true; e.target.disabled = true;
        try { await clearHistory(); notice(confirmation, 'Chat history cleared.'); }
        catch { notice(confirmation, 'Could not clear chat history. Please try again.'); e.target.disabled = false; }
        finally { busy = false; render(); }
      });
    });
    dialog.querySelector('[data-ai-refresh]').addEventListener('click', async () => { close(); await refresh(); });
  });
  form?.addEventListener('submit', event => { if (!form?.hasAttribute('data-ai-chat-managed') && !canGenerate()) { event.preventDefault(); event.stopImmediatePropagation(); say('Choose an available AI mode and give current consent in AI Settings.'); } }, true);
  form?.addEventListener('click', event => {
    if (!form?.hasAttribute('data-ai-chat-managed') && !canGenerate() && event.target.closest('button')?.textContent === 'Continue Response') { event.preventDefault(); event.stopImmediatePropagation(); say('AI modes are currently unavailable.'); }
  }, true);
  window.addEventListener('hashchange', () => { if (!root.isConnected) { modal?.close(); modal?.remove(); } }, { once: true });
  document.addEventListener('visibilitychange', () => { if (current() && document.visibilityState === 'visible' && !busy && !modal) void refresh(); });
  render(); void refresh();
  return { refresh, syncModel, openPopup: open, closePopup: close, getMode: () => mode.value, canGenerate: (selected = mode.value) => Boolean(hasPet && !loading && customer?.can_generate && consent?.valid && customer.modes?.some(m => m.mode === selected && m.available)), getSnapshot: () => customer };
}
