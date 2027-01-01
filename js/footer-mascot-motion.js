// One motion controller per app root. All movement is composited CSS transforms.
const controllers = new WeakMap();
export function createFooterMascotMotion(root) {
  if (controllers.has(root)) return controllers.get(root);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let image, timer, lastIdentity, effect;
  let nextIdle = Math.random() < .5 ? 'tilt' : 'bounce';
  const allowed = () => !document.hidden && !reduced.matches && image?.isConnected && !image.hidden;
  const cancel = () => {
    clearTimeout(timer); timer = undefined;
    image?.removeAttribute('data-footer-motion'); effect = undefined;
  };
  const arm = () => {
    clearTimeout(timer); timer = undefined;
    if (!allowed() || effect) return;
    timer = setTimeout(() => {
      timer = undefined;
      if (!allowed()) return;
      const next = nextIdle;
      nextIdle = next === 'tilt' ? 'bounce' : 'tilt';
      play(next);
    }, 10000);
  };
  const finish = () => { cancel(); arm(); };
  function play(name) {
    if (!allowed() || effect) return false;
    clearTimeout(timer);
    effect = name;
    image.setAttribute('data-footer-motion', name);
    // Animationend normally completes this. The bound also covers stylesheet
    // failure or an animation cancelled by an external browser/device setting.
    timer = setTimeout(finish, ({ pop: 400, tilt: 600, bounce: 500 })[name] + 80);
    return true;
  }
  root.addEventListener('animationend', event => {
    if (event.target === image && effect && event.animationName === `furgo-footer-${effect}`) finish();
  });
  root.addEventListener('pointerdown', event => {
    if (event.target.closest?.('.customer-pet-chat')) cancel();
  }, { passive: true });
  for (const name of ['pointerup', 'pointercancel', 'keyup']) root.addEventListener(name, event => {
    if (event.target.closest?.('.customer-pet-chat')) arm();
  }, { passive: true });
  root.addEventListener('keydown', event => {
    if (['Enter', ' '].includes(event.key) && event.target.closest?.('.customer-pet-chat')) cancel();
  });
  const visibility = () => { cancel(); if (allowed()) arm(); };
  document.addEventListener('visibilitychange', visibility);
  reduced.addEventListener('change', visibility);
  const controller = {
    clear() { cancel(); image = undefined; },
    show(nextImage, identity) {
      if (image === nextImage && lastIdentity === identity) return;
      cancel(); image = nextImage;
      const changed = lastIdentity !== identity;
      lastIdentity = identity;
      if (!changed || !play('pop')) arm();
    },

  };
  controllers.set(root, controller);
  return controller;
}
