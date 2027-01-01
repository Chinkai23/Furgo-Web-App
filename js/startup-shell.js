// Classic startup controller: runs before the application module graph and auth.
(() => {
  const shell = document.getElementById('furgo-startup-shell');
  const actions = document.getElementById('furgo-startup-actions');
  let started = false;
  let announced = false;
  let stylesLoaded = false;
  const recovery = new Map();
  const styles = [...document.querySelectorAll('[data-furgo-style]')];
  const stylesReady = Promise.all(styles.map(link => link.sheet ? Promise.resolve() : new Promise((resolve, reject) => {
    link.addEventListener('load', resolve, { once: true });
    link.addEventListener('error', reject, { once: true });
  })));
  stylesReady.then(() => { stylesLoaded = true; if (started) { clearTimeout(startupTimeout); renderRecovery(); } }).catch(() => fail('Furgo’s styles could not load. Reconnect and retry.'));
  function fail(message = 'Furgo could not start safely. Reconnect and retry. Your saved data stays on this device.') {
    if (started && stylesLoaded) return;
    shell.hidden = false;
    actions.hidden = false;
    actions.querySelector('[data-splash-message]').textContent = message;
  }
  const startupTimeout = setTimeout(() => fail('Furgo is taking longer to start. Check your connection and retry.'), 15000);
  window.furgoSplash = {
    ready() {
      started = true;
      if (stylesLoaded) { clearTimeout(startupTimeout); renderRecovery(); }
    },
    fail,
  };
  const retry = () => {
    if (!started || !stylesLoaded) { location.reload(); return; }
    window.dispatchEvent(new Event('furgo-recovery-retry'));
  };
  actions.querySelector('[data-startup-retry]').onclick = retry;
  actions.querySelector('[data-safe-browse]').onclick = () => {
    for (const value of recovery.values()) value.blocking = false;
    shell.hidden = true;
  };
  // Main and portal readers can recover together without one hiding the other.
  window.addEventListener('furgo-connection-recovery', event => {
    const { id, state, blocking } = event.detail;
    if (state === 'ready' || state === 'stopped') recovery.delete(id);
    else recovery.set(id, { state, blocking });
    renderRecovery();
  });
  function renderRecovery() {
    if (!started) return;
    if (stylesLoaded && !announced) {
      announced = true;
      window.dispatchEvent(new Event('furgo-first-page-ready'));
    }
    const values = [...recovery.values()];
    const delayed = values.some(value => value.state === 'failed');
    const necessary = values.some(value => value.blocking);
    const banner = document.getElementById('furgo-connection-status');
    banner.hidden = !delayed;
    banner.querySelector('span').textContent = 'Live updates are paused. You can browse this page; confirm the connection before making changes.';
    banner.querySelector('[data-connection-retry]').onclick = retry;
    if (necessary && !window.exerciseInProgress) {
      shell.hidden = false; actions.hidden = !delayed;
      actions.querySelector('[data-splash-message]').textContent = 'Furgo could not confirm the latest data. Retry or continue browsing the current page.';
      actions.querySelector('[data-safe-browse]').hidden = false;
    } else if (stylesLoaded) { shell.hidden = true; actions.hidden = true; }
  }
  // Keep useful failure controls even if the module entry script cannot load.
  window.addEventListener('error', event => {
    if (!started && event.target?.tagName === 'SCRIPT') fail();
  }, true);
})();
