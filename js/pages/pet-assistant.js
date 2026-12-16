import { createAiClient, attachAiLifecycle } from '../furgo-ai-client.js';
import { captureCloudSession } from '../app-data-sync.js';
import { createAiHistoryClient } from '../furgo-ai-history.js';
import { escapeHTML } from '../shared.js';
import { defaultPetAvatarPath, loadPetProfiles, petAvatarUrl, saveSelectedPetAssistantId, selectedPetAssistantId } from './home.js';
import { applyFurgoCoinBalance, cachedFurgoCoinBalance, readFurgoCoinEnergyBalance } from '../coin-wallet.js';


function petAssistantPetPhoto(pet) {
  return petAvatarUrl(pet);
}

function petAssistantMessageMarkup(message, pet) {
  const text = escapeHTML(message.text);
  if (message.role === 'user') return `<article class="pet-assistant-message is-user"><p>${text}</p></article>`;
  return `<article class="pet-assistant-message is-assistant"><img class="pet-assistant-message-avatar" src="${escapeHTML(petAssistantPetPhoto(pet))}" alt="" /><div class="pet-assistant-message-content"><span class="pet-assistant-message-name">${escapeHTML(pet?.name || 'Pet Assistant')}</span><div class="pet-assistant-message-bubble"><p>${text}</p></div></div></article>`;
}

export function petAssistantPage(selectedPetId = '') {
  const pets = loadPetProfiles();
  const selectedPet = pets.find((pet) => String(pet.id) === String(selectedPetId))
    || pets.find((pet) => String(pet.id) === String(selectedPetAssistantId()))
    || pets[0];
  const messages = [];
  const messageMarkup = messages.map((message) => petAssistantMessageMarkup(message, selectedPet)).join('');
  const petMenu = pets.map((pet) => `<button class="pet-assistant-pet-menu-option ${selectedPet?.id === pet.id ? 'is-selected' : ''}" type="button" data-pet-assistant-option="${escapeHTML(pet.id)}" role="option" aria-selected="${selectedPet?.id === pet.id}"><img src="${escapeHTML(petAssistantPetPhoto(pet))}" alt="" /><span>${escapeHTML(pet.name)}</span></button>`).join('');
  const petProfileLinkMarkup = selectedPet ? `<a class="pet-assistant-profile-link" href="#pet-profile?id=${encodeURIComponent(selectedPet.id)}&amp;from=home" aria-label="Open ${escapeHTML(selectedPet.name)}’s profile"><img src="Image/Icon/Icon-19.png" alt="" /></a>` : '';
  const petSwitcherMarkup = selectedPet ? `<div class="pet-assistant-pet-switcher"><button class="pet-assistant-pet-switcher-button" type="button" data-pet-assistant-toggle aria-expanded="false" aria-haspopup="listbox"><img src="${escapeHTML(petAssistantPetPhoto(selectedPet))}" alt="" /><span>${escapeHTML(selectedPet.name)}</span><span class="pet-assistant-pet-switcher-chevron" aria-hidden="true"></span></button><div class="pet-assistant-pet-menu" data-pet-assistant-menu role="listbox" aria-label="Choose a pet" hidden>${petMenu}</div></div>` : '';
  return `<main class="pet-assistant-page" data-pet-assistant data-selected-pet="${escapeHTML(selectedPet?.id || '')}">
    <header class="pet-assistant-header"><a href="${selectedPet ? `#pet-profile?id=${encodeURIComponent(selectedPet.id)}` : '#pet-profile?mode=add'}" aria-label="Back to Pet Profile">‹</a><div class="pet-assistant-title"><span>Furgo AI</span><h1>Pet Assistant</h1></div>${selectedPet ? `<div class="pet-assistant-header-actions">${petProfileLinkMarkup}</div>` : '<span class="pet-assistant-header-spacer" aria-hidden="true"></span>'}</header>
    ${pets.length ? `<div class="pet-assistant-energy-layout"><section class="pet-assistant-energy-banner" data-pet-assistant-energy aria-label="Pet Assistant Energy"><div class="pet-assistant-energy-right-content"><h2 class="pet-assistant-energy-title">Pet Assistant’s Energy</h2><div class="pet-assistant-energy-main"><button class="button button-primary pet-assistant-energy-feed" type="button" data-pet-assistant-energy-topup>Add 100 Energy</button><p class="pet-assistant-energy-rate">1 Furgo Coin = 100 Energy</p><div class="pet-assistant-energy-coins"><img src="Image/Other%20Image/Pet%20Token-1.png" alt="" /><span><strong data-pet-assistant-coins>${cachedFurgoCoinBalance().toLocaleString()}</strong> Furgo Coins Left</span></div><span class="pet-assistant-energy-status" data-pet-assistant-energy-status role="status" aria-live="polite"></span></div></div><div class="pet-assistant-energy-meter" role="progressbar" aria-label="Energy remaining" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><svg viewBox="0 0 120 120" aria-hidden="true"><defs><filter id="pet-assistant-ring-inner-shadow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur in="SourceAlpha" stdDeviation="1.1" result="ring-blur"/><feOffset in="ring-blur" dy="1" result="ring-offset"/><feComposite in="SourceAlpha" in2="ring-offset" operator="out" result="ring-inner-edge"/><feFlood flood-color="#713c1f" flood-opacity=".24" result="ring-shadow-color"/><feComposite in="ring-shadow-color" in2="ring-inner-edge" operator="in" result="ring-inner-shadow"/><feComposite in="ring-inner-shadow" in2="SourceGraphic" operator="over"/></filter></defs><circle class="pet-assistant-energy-ring-track" cx="60" cy="60" r="52"></circle><circle class="pet-assistant-energy-ring-progress" cx="60" cy="60" r="52" data-pet-assistant-energy-fill></circle></svg><div class="pet-assistant-energy-meter-copy"><strong data-pet-assistant-energy-value>0</strong><span>Energy Left</span></div></div></section></div><section class="pet-assistant-chat" aria-label="Pet Assistant chat"><div class="pet-assistant-chat-header"><div class="pet-assistant-chat-header-copy"><strong>AI CHAT SYSTEM</strong><span>AI can make mistakes. Check important info.</span></div>${petSwitcherMarkup}</div><div class="pet-assistant-messages" data-pet-assistant-messages role="log" aria-live="polite">${messageMarkup || petAssistantMessageMarkup({ role: 'assistant', text: `Hi! Ask me about ${selectedPet.name}, their saved profile, or how to use Furgo.` }, selectedPet)}<p class="pet-assistant-status" data-pet-assistant-status role="status" aria-live="polite"></p></div><form class="pet-assistant-composer" data-pet-assistant-form><textarea id="pet-assistant-message" name="message" aria-label="Write a message" rows="1" maxlength="1200" placeholder="Write a message…" required></textarea><button type="submit" aria-label="Send message">➤</button></form></section>` : `<section class="pet-assistant-no-pets"><img src="${defaultPetAvatarPath}" alt="" /><h2>Add a pet to get started</h2><p>Pet Assistant uses a pet’s saved profile to personalize the chat.</p><a class="button button-primary" href="#pet-profile?mode=add&amp;from=home">Add Pet Profile</a></section>`}
  </main>`;
}

export function setupPetAssistant(supabase) {
  const pageCurrent = captureCloudSession();
  const root = document.querySelector('[data-pet-assistant]');
  if (!root) return;
  const petToggle = root.querySelector('[data-pet-assistant-toggle]');
  const petMenu = root.querySelector('[data-pet-assistant-menu]');
  const messagesElement = root.querySelector('[data-pet-assistant-messages]');
  const form = root.querySelector('[data-pet-assistant-form]');
  const input = form?.elements.message;
  const energyBanner = root.querySelector('[data-pet-assistant-energy]');
  const energyValue = root.querySelector('[data-pet-assistant-energy-value]');
  const energyFill = root.querySelector('[data-pet-assistant-energy-fill]');
  const energyMeter = root.querySelector('.pet-assistant-energy-meter');
  const coinValue = root.querySelector('[data-pet-assistant-coins]');
  const energyStatus = root.querySelector('[data-pet-assistant-energy-status]');
  const energyTopup = root.querySelector('[data-pet-assistant-energy-topup]');
  let energyBalance = 0;
  let coinBalance = cachedFurgoCoinBalance();
  let energyBusy = false;
  let exchangeOperation = null;
  let energyLoaded = false;
  const renderEnergy = () => {
    if (energyValue) energyValue.textContent = energyBalance.toLocaleString(undefined, { maximumFractionDigits: 2 });
    const percentage = Math.max(0, Math.min(100, energyBalance));
    if (energyFill) energyFill.style.strokeDashoffset = String(326.73 * (1 - percentage / 100));
    if (energyMeter) energyMeter.setAttribute('aria-valuenow', String(percentage));
    if (coinValue) coinValue.textContent = coinBalance.toLocaleString();
    if (energyTopup) energyTopup.disabled = energyBusy || coinBalance < 1;
  };
  const refreshEnergy = async () => {
    if (!energyBanner || !supabase?.rpc || !pageCurrent()) return;
    try {
      const {data:wallet,error}=await supabase.rpc('furgo_ai_wallet',{p_service:'pet_assistant'});
      if (error) throw error;
      if (!pageCurrent()) return;
      energyBalance = Number(wallet.energy);
      const coins=await readFurgoCoinEnergyBalance(supabase);
      if (!pageCurrent()) return;
      coinBalance=coins.coinBalance;
      applyFurgoCoinBalance(coinBalance);
      energyLoaded = true;
      if (energyStatus) energyStatus.textContent = '';
    } catch (error) {
      energyLoaded = true;
      if (energyStatus) energyStatus.textContent = 'Energy balance is unavailable right now.';
      console.info('Pet Assistant Energy could not be loaded:', error?.message || error);
    }
    renderEnergy();
  };
  renderEnergy();
  void refreshEnergy();
  energyTopup?.addEventListener('click', async () => {
    if (energyBusy || coinBalance < 1) return;
    energyBusy = true;
    if (energyStatus) energyStatus.textContent = 'Adding 100 Energy…';
    renderEnergy();
    try {
      exchangeOperation ||= crypto.randomUUID();
      const { data, error } = await supabase.rpc('furgo_ai_exchange', {
        p_service: 'pet_assistant', p_coins: 1, p_operation: exchangeOperation,
      });
      if (error) throw error;
      exchangeOperation = null;
      if (!pageCurrent()) return;
      energyBalance = Math.max(0, Number(data?.energy) || 0);
      coinBalance = Math.max(0, Number(data?.coins) || 0);
      applyFurgoCoinBalance(coinBalance);
      if (energyStatus) energyStatus.textContent = '100 Energy added.';
    } catch (error) {
      if (energyStatus) energyStatus.textContent = 'Could not add Energy. Please try again.';
    } finally {
      energyBusy = false;
      renderEnergy();
    }
  });
  let selectedPetId = root.dataset.selectedPet;
  let messages = [];

  const getSelectedPet = () => loadPetProfiles().find((pet) => String(pet.id) === String(selectedPetId));
  const closePetMenu = () => {
    if (!petMenu || !petToggle) return;
    petMenu.hidden = true;
    petToggle.setAttribute('aria-expanded', 'false');
  };

  const renderMessages = () => {
    if (!messagesElement) return;
    const pet = getSelectedPet();
    const greeting = messages.length ? '' : petAssistantMessageMarkup({ role: 'assistant', text: `Hi! Ask me about ${pet?.name || 'your pet'}, their saved profile, or how to use Furgo.` }, pet);
    messagesElement.innerHTML = `${greeting}${messages.map((message) => petAssistantMessageMarkup(message, pet)).join('')}<p class="pet-assistant-status" data-pet-assistant-status role="status" aria-live="polite"></p>`;
    messagesElement.scrollTop = messagesElement.scrollHeight;
  };

  const historyClient = supabase?.rpc ? createAiHistoryClient(supabase) : null;
  let historyLoad = 0;
  const loadServerHistory = async () => {
    const petId = selectedPetId;
    const load = ++historyLoad;
    messages = [];
    renderMessages();
    if (!historyClient || !petId) return;
    try {
      const conversations = await historyClient.conversations('pet_assistant');
      const conversation = conversations.find(item => item.pet_id === petId);
      const rows = conversation ? await historyClient.page(conversation.id) : [];
      if (!pageCurrent() || load !== historyLoad || selectedPetId !== petId) return;
      messages = rows.map(row => ({ role: row.role === 'legacy_user' ? 'user' :
        row.role === 'legacy_assistant' ? 'assistant' : row.role, text: row.content }));
      renderMessages();
    } catch {
      if (pageCurrent() && load === historyLoad) {
        const status = root.querySelector('[data-pet-assistant-status]');
        if (status) status.textContent = 'Chat history is unavailable right now.';
      }
    }
  };
  void loadServerHistory();

  petToggle?.addEventListener('click', () => {
    const isOpen = petToggle.getAttribute('aria-expanded') === 'true';
    petToggle.setAttribute('aria-expanded', String(!isOpen));
    if (petMenu) petMenu.hidden = isOpen;
  });

  root.querySelectorAll('[data-pet-assistant-option]').forEach((option) => option.addEventListener('click', async () => {
    if (!pageCurrent()) { window.alert('The sign-in session changed. Reload before saving.'); return; }
    const nextId = option.dataset.petAssistantOption;
    option.disabled = true;
    let preferenceSaved=true;
    try { await saveSelectedPetAssistantId(nextId); }
    catch { preferenceSaved=false; }
    finally { option.disabled = false; }
    if (!pageCurrent()) return;
    // A failed preference save must not prevent selecting an owned pet for this chat.
    selectedPetId = nextId;
    root.dataset.selectedPet = selectedPetId;
    const pet = getSelectedPet();
    if (pet && petToggle) {
      petToggle.querySelector('img').src = petAssistantPetPhoto(pet);
      petToggle.querySelector('span').textContent = pet.name;
      petToggle.setAttribute('aria-label', `Choose a pet. Current pet: ${pet.name}`);
      const profileLink = root.querySelector('.pet-assistant-profile-link');
      if (profileLink) profileLink.href = `#pet-profile?id=${encodeURIComponent(pet.id)}&from=home`;
    }
    root.querySelectorAll('[data-pet-assistant-option]').forEach((item) => {
      const isSelected = item === option;
      item.classList.toggle('is-selected', isSelected);
      item.setAttribute('aria-selected', String(isSelected));
    });
    closePetMenu();
    await loadServerHistory();
    if (!preferenceSaved && pageCurrent() && selectedPetId===nextId) {
      const status=root.querySelector('[data-pet-assistant-status]');
      if (status) status.textContent='Pet selected for this chat. The preference could not be saved.';
    }
  }));

  root.addEventListener('click', (event) => {
    if (!event.target.closest('.pet-assistant-pet-switcher')) closePetMenu();
  });
  petMenu?.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { closePetMenu(); petToggle?.focus(); }
  });


  const syncComposerButton = () => form?.classList.toggle('has-message', Boolean(String(input?.value || '').trim()));
  input?.addEventListener('input', syncComposerButton);
  syncComposerButton();

  const ai = supabase?.functions ? createAiClient(supabase, 'pet_assistant') : null;
  let sending=false;
  const mode=document.createElement('select');
  mode.setAttribute('aria-label','AI mode');
  for (const value of ['instant','think']) { const opt=document.createElement('option'); opt.value=value; opt.textContent=value==='instant'?'Instant':'Think'; mode.append(opt); }
  form?.prepend(mode);
  const lifecycle=ai && attachAiLifecycle({form,client:ai,getPet:()=>selectedPetId,getMode:()=>mode.value,onComplete:refreshEnergy,
    onText:(text,replace)=>{ if (!messages.length || messages.at(-1).role!=='assistant') messages.push({role:'assistant',text:''});
      messages.at(-1).text=replace?text:messages.at(-1).text+text; renderMessages(); },
    onStatus:text=>{const el=root.querySelector('[data-pet-assistant-status]'); if(el) el.textContent=text;}});
  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const text=String(input?.value || '').trim(), petId=selectedPetId;
    if (!ai || !text || !petId || sending || !pageCurrent()) return;
    sending=true;
    try {
      const result=await ai.send({petId,mode:mode.value,message:text}, event => {
        if (!pageCurrent() || selectedPetId!==petId) return;
        if (event.type==='request') form.dispatchEvent(new CustomEvent('furgo-ai-request',{detail:{requestId:event.id,conversationId:event.conversationId}}));
        if (event.type==='metadata') form.dispatchEvent(new CustomEvent('furgo-ai-metadata',{detail:event.metadata}));
        if (event.type==='text') {
          if (!messages.length || messages.at(-1).role!=='assistant') messages.push({role:'assistant',text:''});
          messages.at(-1).text+=event.text; renderMessages();
        }
      });
      if (pageCurrent() && selectedPetId===petId) {
        if (!(result?.local && !result?.request_id)) await loadServerHistory();
        await refreshEnergy();
        if (lifecycle) await lifecycle.inspect(await ai.saved(petId));
        if (pageCurrent() && selectedPetId===petId) input.value='';
      }
    } catch {
      const status=root.querySelector('[data-pet-assistant-status]');
      if (status && pageCurrent()) status.textContent='AI service is unavailable right now.';
    } finally { sending=false; syncComposerButton(); }
  });

  renderMessages();
}
