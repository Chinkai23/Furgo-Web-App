const STORAGE_KEY = 'furgo-install-reminders-v1';
const COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;
let dialog = null;
let inFlight = false;
let registrationPromptShownAt = 0;
let registrationPromptAttempted = false;

const readPreferences = () => {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {}; }
  catch { return {}; }
};
const writePreferences = (value) => {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(value)); }
  catch { /* Installation remains available when storage is disabled. */ }
};

export function getInstallEnvironment() {
  const ua = navigator.userAgent || '';
  const iPadOS = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  const ios = /iPhone|iPad|iPod/i.test(ua) || iPadOS;
  const android = /Android/i.test(ua);
  const device = ios ? 'ios' : android ? 'android' : 'desktop';
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches === true ||
    window.matchMedia?.('(display-mode: window-controls-overlay)').matches === true ||
    navigator.standalone === true;
  const browser = ios ? (/CriOS/i.test(ua) ? 'ios-chrome' : /FxiOS/i.test(ua) ? 'ios-firefox' : /EdgiOS/i.test(ua) ? 'ios-edge' : 'safari')
    : android ? (/EdgA?/i.test(ua) ? 'edge' : /Firefox/i.test(ua) ? 'firefox' : /SamsungBrowser/i.test(ua) ? 'samsung' : 'chrome')
      : (/Edg/i.test(ua) ? 'edge' : /Firefox/i.test(ua) ? 'firefox' : /Chrome|Chromium/i.test(ua) ? 'chrome' : /Safari/i.test(ua) ? 'safari' : 'other');
  return { device, browser, standalone, canPrompt: false };
}

const glyphs = {
  share: '<path d="M12 16V3m-4 4 4-4 4 4M7 10H4v11h16V10h-3"/>',
  home: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8m-4-4h8"/>',
  menu: '<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>',
  desktop: '<rect x="3" y="3" width="18" height="13" rx="2"/><path d="M12 16v5m-5 0h10m-5-15v7m-3-3 3 3 3-3"/>',
  add: '<path d="m5 12 4 4L19 6"/>',
};
function tutorialSteps() {
  const { device, browser } = getInstallEnvironment();
  const ios = [
    ['share', 'Tap Share', browser === 'ios-chrome' ? 'Beside the address bar in Chrome.' : 'In Safari, open the Page Menu, then Share, or tap Share in the toolbar.'],
    ['home', 'Add to Home Screen', 'Scroll down the share sheet and select this option.'],
    ['add', 'Tap Add', 'If shown, keep Open as Web App turned on, then tap Add.', true],
  ];
  if (device === 'ios') return ['safari', 'ios-chrome'].includes(browser) ? ios : [
    ['share', 'Open this page in Safari', 'Use Safari for the full Home Screen web app flow.'], ...ios,
  ];
  if (device === 'android') {
    if (browser === 'samsung') return [['menu','Open Samsung Internet menu','Tap the menu (☰) in the toolbar.'],['home','Add page to','Choose Home screen, or use the install icon if offered.'],['add','Confirm Add','Follow the browser and Home screen confirmation.']];
    if (browser === 'firefox') return [['menu','Open Firefox menu','Tap the three-dot menu.'],['home','Tap Install','If Install is unavailable, choose Add to Home screen for a shortcut.'],['add','Confirm the prompt','Tap Add or Install when asked.']];
    if (browser === 'edge') return [['menu','Open Edge menu','Tap the menu in the bottom toolbar.'],['home','Find Add to phone','Use Add to phone or Add to Home screen if offered. If absent, open this page in Chrome.'],['add','Confirm the prompt','Follow the browser confirmation to add Furgo.']];
    return [['menu','Open Chrome menu','Tap the three dots beside the address bar.'],['home','Add to Home screen','Choose Install if offered. Create shortcut adds a browser shortcut instead.'],['add','Confirm Install or Add','Follow the confirmation shown by Chrome.']];
  }
  if (browser === 'safari') return [['desktop','Open the File menu','In Safari on macOS Sonoma or later.'],['home','Choose Add to Dock','Review the Furgo name and icon.'],['add','Click Add','Open Furgo from your Dock.']];
  if (browser === 'edge') return [['menu','Open Edge menu (•••)','At the right of the address bar.'],['desktop','Apps → Install this site as an app','Menu placement can vary by Edge version.'],['add','Click Install','Confirm the browser installation dialog.']];
  if (browser === 'chrome') return [['menu','Open Chrome menu (⋮)','At the right of the address bar.'],['desktop','Cast, save, and share','Choose Install page as app… if offered, or use the install icon in the address bar.'],['add','Click Install','Confirm the browser installation dialog.']];
  return [['desktop','Open Furgo in Chrome or Edge','Use a desktop browser with web app installation support.'],['home','Use its installation menu','Chrome: Cast, save, and share. Edge: Apps.'],['add','Confirm Install','If unavailable, bookmark Furgo for quick access.']];
}
function ensureDialog() {
  if (dialog?.isConnected) return dialog;
  dialog = document.createElement('dialog');
  dialog.className = 'furgo-install-dialog';
  dialog.setAttribute('aria-labelledby', 'furgo-install-title');
  dialog.innerHTML = `<button type="button" class="furgo-install-close" aria-label="Close">×</button>
    <img class="furgo-install-logo" src="Image/Icon/Logo.png" alt="Furgo" />
    <h2 id="furgo-install-title">Add Furgo to Your Home Screen</h2>
    <p>Keep Furgo just one tap away.</p>
    <ol class="furgo-install-tutorial" aria-label="How to add Furgo"></ol>
    <div class="furgo-install-actions"><button type="button" class="button button-primary" data-install-now>Got It</button>
      <button type="button" class="button button-secondary" data-install-later>Skip</button></div>`;
  document.body.append(dialog);
  const close = () => dismissForWeek();
  dialog.querySelector('.furgo-install-close').addEventListener('click', close);
  dialog.querySelector('[data-install-later]').addEventListener('click', close);
  dialog.querySelector('[data-install-now]').addEventListener('click', async () => {
    dismissForWeek();
  });
  dialog.addEventListener('cancel', (event) => { event.preventDefault(); dismissForWeek(); });
  dialog.addEventListener('close', () => { inFlight = false; });
  return dialog;
}

function dismissForWeek() {
  writePreferences({ ...readPreferences(), remindAfter: Date.now() + COOLDOWN_MS });
  dialog?.close();
}

function renderTutorial() {
  if (!dialog) return;
  dialog.dataset.variant = 'manual';
  const tutorial = dialog.querySelector('.furgo-install-tutorial');
  tutorial.hidden = false;
  tutorial.innerHTML = tutorialSteps().map(([icon, title, detail, toggle], index) => `<li><span class="furgo-step-number">${index + 1}</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">${glyphs[icon]}</svg><div><strong>${title}</strong><small>${detail}</small>${toggle ? '<span class="furgo-webapp-example" aria-label="Illustration: Open as Web App enabled">Open as Web App <span class="furgo-toggle-example"></span><b>Add</b></span>' : ''}</div></li>`).join('');
  dialog.querySelector('[data-install-now]').textContent = 'Got It';
}

export function showInstallPrompt(source) {
  const environment = getInstallEnvironment();
  if (source === 'registration' && registrationPromptAttempted) return false;
  if (source === 'registration') registrationPromptAttempted = true;
  if (environment.standalone || inFlight || !['registration', 'login'].includes(source)) return false;
  const preferences = readPreferences();
  if (preferences.acknowledgedInstalled || Number(preferences.remindAfter || 0) > Date.now()) return false;
  if (source === 'login' && registrationPromptShownAt && Date.now() - registrationPromptShownAt < 60000) return false;
  const modal = ensureDialog();
  if (modal.open) return false;
  inFlight = true;
  if (source === 'registration') registrationPromptShownAt = Date.now();
  renderTutorial();
  modal.showModal();
  return true;
}

window.addEventListener('appinstalled', () => {
  writePreferences({ ...readPreferences(), acknowledgedInstalled: true });
  dialog?.close();
});


window.addEventListener('hashchange', () => { if (dialog?.open) dismissForWeek(); });
const displayMode = window.matchMedia?.('(display-mode: standalone)');
displayMode?.addEventListener?.('change', () => { if (getInstallEnvironment().standalone) dialog?.close(); });
