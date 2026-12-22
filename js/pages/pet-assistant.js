import { setupAiChat } from '../furgo-ai-chat.js';
import { captureCloudSession } from '../app-data-sync.js';
import { escapeHTML } from '../shared.js';
import { defaultPetAvatarPath, loadPetProfiles, petAvatarUrl, saveSelectedPetAssistantId, selectedPetAssistantId } from './home.js';
import { cachedFurgoCoinBalance } from '../coin-wallet.js';
import { setupAiInterface } from '../furgo-ai-interface.js';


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
  const petProfileLinkMarkup = '<button class="pet-assistant-profile-link furgo-ai-settings" data-ai-settings type="button" aria-label="AI Settings"><img src="Image/Icon/Icon-19.png" alt="" /></button>';
  const petSwitcherMarkup = selectedPet ? `<div class="pet-assistant-pet-switcher"><button class="pet-assistant-pet-switcher-button" type="button" data-pet-assistant-toggle aria-expanded="false" aria-haspopup="listbox"><img src="${escapeHTML(petAssistantPetPhoto(selectedPet))}" alt="" /><span>${escapeHTML(selectedPet.name)}</span><span class="pet-assistant-pet-switcher-chevron" aria-hidden="true"></span></button><div class="pet-assistant-pet-menu" data-pet-assistant-menu role="listbox" aria-label="Choose a pet" hidden>${petMenu}</div></div>` : '';
  return `<main class="pet-assistant-page" data-pet-assistant data-selected-pet="${escapeHTML(selectedPet?.id || '')}">
    <header class="pet-assistant-header"><a href="${selectedPet ? `#pet-profile?id=${encodeURIComponent(selectedPet.id)}` : '#pet-profile?mode=add'}" aria-label="Back to Pet Profile">‹</a><div class="pet-assistant-title"><span>Furgo AI</span><h1>Pet Assistant</h1></div><div class="pet-assistant-header-actions">${petProfileLinkMarkup}</div></header>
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
  let selectedPetId = root.dataset.selectedPet;
  const getSelectedPet = () => loadPetProfiles().find(p => String(p.id) === String(selectedPetId));
  let chat;
  const aiInterface = setupAiInterface({root,supabase,service:'pet_assistant',prefix:'pet-assistant',clearHistory:()=>chat.clearHistory()});
  chat = setupAiChat({root,supabase,service:'pet_assistant',aiInterface,getPet:()=>selectedPetId,
    getAvatar:()=>petAssistantPetPhoto(getSelectedPet()),getName:()=>getSelectedPet()?.name || 'Pet Assistant'});
  const closePetMenu = () => {if(petMenu)petMenu.hidden=true;petToggle?.setAttribute('aria-expanded','false');};
  petToggle?.addEventListener('click', () => {
    const isOpen = petToggle.getAttribute('aria-expanded') === 'true';
    petToggle.setAttribute('aria-expanded', String(!isOpen));
    if (petMenu) petMenu.hidden = isOpen;
  });

  root.querySelectorAll('[data-pet-assistant-option]').forEach((option) => option.addEventListener('click', async () => {
    if (!pageCurrent()) { window.alert('The sign-in session changed. Reload before saving.'); return; }
    if (!chat?.canSwitch()) return;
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
      const profileLink = root.querySelector('.pet-assistant-header > a');
      if (profileLink) profileLink.href = `#pet-profile?id=${encodeURIComponent(pet.id)}&from=home`;
    }
    root.querySelectorAll('[data-pet-assistant-option]').forEach((item) => {
      const isSelected = item === option;
      item.classList.toggle('is-selected', isSelected);
      item.setAttribute('aria-selected', String(isSelected));
    });
    closePetMenu();
    await chat.switchPet();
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


}
