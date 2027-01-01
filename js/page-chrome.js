// Paint launch chrome before module/auth startup; later follow the visible page.
(() => {
  const theme = document.querySelector('meta[name="theme-color"]');
  const shell = document.getElementById('furgo-startup-shell');
  const app = document.getElementById('app');
  const opaque = value => value && value !== 'transparent' && !/^rgba\([^)]*,\s*0\s*\)$/.test(value);
  const paint = color => {
    document.documentElement.style.backgroundColor = color;
    document.body.style.backgroundColor = color;
    theme?.setAttribute('content', color);
  };
  const update = () => {
    if (shell && !shell.hidden) { paint('#fe7801'); return; }
    const page = app?.firstElementChild;
    if (page?.matches('.mobile-home')) { paint('#fe7801'); return; }
    const header = page?.querySelector(':scope > header');
    const headerColor = header && getComputedStyle(header).backgroundColor;
    const pageColor = page && getComputedStyle(page).backgroundColor;
    paint(opaque(headerColor) ? headerColor : opaque(pageColor) ? pageColor : '#fffbf8');
  };
  let frame;
  const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(update); };
  paint('#fe7801');
  if (app) new MutationObserver(schedule).observe(app, { childList: true });
  if (shell) new MutationObserver(schedule).observe(shell, { attributes: true, attributeFilter: ['hidden'] });
  window.addEventListener('furgo-first-page-ready', schedule);
  window.addEventListener('load', schedule, { once: true });
})();
