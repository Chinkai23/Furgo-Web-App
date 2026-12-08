const flowSpeed = 12 / 1000;
const resumeDelay = 2500;
const momentumDecay = 220;
const cycleOffset = (position, length) => ((position % length) + length) % length;
let userPaused = false;

export function mountPetFeatureCarousel(carousel) {
  const viewport = carousel.querySelector('[data-pet-feature-viewport]');
  const track = viewport.querySelector('[data-pet-feature-track]');
  const manualOnly = carousel.dataset.petFeatureCarousel === 'manual';
  const cards = [...track.children].map((slot) => ({
    slot, element: slot.querySelector('.pet-feature-card'), image: slot.querySelector('img'), shift: 0, scale: 1,
  }));
  const indicators = [...carousel.querySelectorAll('[data-pet-feature-position]')];
  const toggle = carousel.querySelector('[data-pet-feature-motion]');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const events = new AbortController();
  const { signal } = events;
  const route = window.location.hash;
  let width = 0;
  let pitch = 0;
  let length = 0;
  let viewWidth = 0;
  let end = 0;
  let position = 0;
  let focused = manualOnly ? 0 : -1;
  let pendingPop = false;
  let frame = 0;
  let lastFrame = 0;
  let resumeTimer = 0;
  let resumeAt = 0;
  let visible = false;
  let hovered = false;
  let deckPaused = false;
  let suppressClick = false;
  let pointer;
  let glide = 0;
  let move;

  const canRender = () => !signal.aborted && visible && !deckPaused && !document.hidden;
  const normalize = (offset) => manualOnly ? Math.max(0, Math.min(end, offset)) : cycleOffset(offset, length);
  const canAutoPlay = () => !manualOnly && !motion.matches && !userPaused && !hovered && !pointer && !carousel.contains(document.activeElement);
  const stopFrame = () => {
    cancelAnimationFrame(frame);
    clearTimeout(resumeTimer);
    frame = resumeTimer = lastFrame = 0;
  };
  const stopPops = () => cards.forEach((card) => card.pop?.cancel());

  function popFocusedCard() {
    if (!pendingPop || pointer?.dragging || glide || !canRender()) return;
    pendingPop = false;
    const card = cards[focused];
    card.pop?.cancel();
    card.pop = card.image.animate?.([
      { transform: 'scale(1)', easing: 'ease-in-out' },
      { transform: 'scale(1.2)', easing: 'ease-in-out' },
      { transform: 'scale(1)' },
    ], { duration: 550 });
  }

  function paint(animateFocus = true) {
    if (!length) return;
    track.style.transform = `translate3d(${-position}px, 0, 0)`;
    let nearest = 0;
    if (manualOnly) {
      nearest = end ? Math.round(position / end * (cards.length - 1)) : 0;
    } else {
      const wrapMargin = width + 20;
      let closest = Infinity;
      let previousDistance = Infinity;
      cards.forEach((card, index) => {
        const base = index * pitch;
        // Recycle the same link once it is outside the visible strip.
        const shift = Math.floor((base - position + wrapMargin) / length) * -length;
        if (shift !== card.shift) {
          card.shift = shift;
          card.slot.style.transform = `translateX(${shift}px)`;
        }
        const distance = Math.abs(base + shift + width / 2 - position - viewWidth / 2);
        if (distance < closest) { closest = distance; nearest = index; }
        if (index === focused) previousDistance = distance;
        const scale = motion.matches ? 1 : 1 + .085 * Math.max(0, 1 - distance / (pitch * .9));
        const roundedScale = Math.round(scale * 1000) / 1000;
        if (card.scale !== roundedScale) {
          card.scale = roundedScale;
          card.element.style.setProperty('--pet-feature-scale', roundedScale);
        }
      });
      if (previousDistance <= closest + pitch * .085) nearest = focused;
    }
    if (focused !== nearest) {
      cards[focused]?.element.classList.remove('is-feature-focused');
      indicators[Math.max(0, focused)].removeAttribute('aria-current');
      focused = nearest;
      indicators[focused].setAttribute('aria-current', 'true');
      if (!manualOnly) cards[focused].element.classList.add('is-feature-focused');
      pendingPop = animateFocus && !manualOnly && !motion.matches;
    }
    popFocusedCard();
  }

  function tick(time) {
    frame = 0;
    if (!carousel.isConnected) { dispose(); return; }
    if (!canRender()) { stopFrame(); return; }
    const elapsed = lastFrame ? Math.min(34, time - lastFrame) : 0;
    lastFrame = time;
    if (move) {
      const progress = Math.max(0, Math.min((time - move.start) / 320, 1));
      position = normalize(move.origin + move.distance * (1 - (1 - progress) ** 3));
      if (progress === 1) move = null;
    } else if (glide) {
      const decay = Math.exp(-elapsed / momentumDecay);
      position = normalize(position + glide * momentumDecay * (1 - decay));
      const atEnd = manualOnly && (position === 0 || position === end);
      glide = !atEnd && Math.abs(glide * decay) >= .025 ? glide * decay : 0;
    } else if (canAutoPlay() && time >= resumeAt) {
      position = normalize(position + flowSpeed * elapsed);
    }
    paint();
    schedule();
  }

  function schedule() {
    clearTimeout(resumeTimer);
    resumeTimer = 0;
    const auto = canAutoPlay();
    if (!canRender() || !length || (!auto && !move && !glide)) { stopFrame(); return; }
    if (auto && !move && !glide && resumeAt > performance.now()) {
      stopFrame();
      resumeTimer = setTimeout(schedule, Math.max(0, resumeAt - performance.now()));
      return;
    }
    if (!frame) frame = requestAnimationFrame(tick);
  }

  const showAfterInteraction = () => { resumeAt = performance.now() + resumeDelay; };
  const stopMovement = () => { move = null; glide = 0; };
  const syncToggle = () => {
    if (!toggle) return;
    toggle.hidden = motion.matches;
    toggle.querySelector('[data-pet-feature-pause-icon]').toggleAttribute('hidden', userPaused);
    toggle.querySelector('[data-pet-feature-play-icon]').toggleAttribute('hidden', !userPaused);
    toggle.setAttribute('aria-label', userPaused ? 'Resume automatic feature scrolling' : 'Pause automatic feature scrolling');
  };
  function centerOn(index, immediate = false) {
    if (!length || deckPaused) return;
    const target = manualOnly ? index / (cards.length - 1) * end : index * pitch + (width - viewWidth) / 2;
    const distance = manualOnly ? target - position : cycleOffset(target - position + length / 2, length) - length / 2;
    glide = 0;
    showAfterInteraction();
    if (immediate || motion.matches || !canRender()) {
      move = null;
      position = normalize(target);
      paint(!immediate);
    } else {
      move = { origin: position, distance, start: performance.now() };
    }
    schedule();
  }

  const resize = new ResizeObserver(() => {
    if (signal.aborted) return;
    const phase = pitch ? (position + (viewWidth - width) / 2) / pitch : null;
    width = cards[0].slot.getBoundingClientRect().width;
    viewWidth = viewport.clientWidth;
    if (!width || !viewWidth) return;
    const gap = parseFloat(getComputedStyle(track).columnGap);
    pitch = width + gap;
    length = pitch * cards.length;
    end = Math.max(0, length - gap - viewWidth);
    stopMovement();
    position = phase === null ? 0 : normalize(phase * pitch + (width - viewWidth) / 2);
    paint(false);
    schedule();
  });
  resize.observe(viewport);
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible) { stopMovement(); stopPops(); }
    schedule();
  });
  intersection.observe(viewport);

  viewport.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0 || !length || deckPaused) return;
    suppressClick = false;
    stopMovement();
    pointer = {
      id: event.pointerId, x: event.clientX, y: event.clientY, lastX: event.clientX,
      time: performance.now(), velocity: 0, dragging: false, initialFocus: document.activeElement,
    };
    schedule();
  }, { signal });
  viewport.addEventListener('pointermove', (event) => {
    if (!pointer || event.pointerId !== pointer.id) return;
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    if (!pointer.dragging) {
      if (Math.abs(dy) > 8 && Math.abs(dy) >= Math.abs(dx)) { pointer = null; showAfterInteraction(); schedule(); return; }
      if (Math.abs(dx) < 8 || Math.abs(dx) <= Math.abs(dy) * 1.2) return;
      pointer.dragging = true;
      const focusedElement = document.activeElement;
      if (focusedElement !== pointer.initialFocus && viewport.contains(focusedElement)) focusedElement.blur();
      stopPops();
      viewport.setPointerCapture(event.pointerId);
      viewport.classList.add('is-dragging');
    }
    if (event.cancelable) event.preventDefault();
    const time = performance.now();
    const delta = pointer.lastX - event.clientX;
    const velocity = delta / Math.max(6, time - pointer.time);
    pointer.velocity = pointer.velocity * .35 + velocity * .65;
    pointer.lastX = event.clientX;
    pointer.time = time;
    position = normalize(position + delta);
    paint();
  }, { signal });
  const finishPointer = (event) => {
    if (!pointer || event.pointerId !== pointer.id) return;
    const finished = pointer;
    pointer = null;
    viewport.classList.remove('is-dragging');
    if (finished.dragging) {
      suppressClick = true;
      if (event.type === 'pointerup' && !motion.matches && performance.now() - finished.time < 110) {
        glide = Math.max(-1.6, Math.min(1.6, finished.velocity));
      }
    }
    showAfterInteraction();
    if (!glide) popFocusedCard();
    schedule();
  };
  window.addEventListener('pointerup', finishPointer, { signal });
  window.addEventListener('pointercancel', finishPointer, { signal });
  viewport.addEventListener('lostpointercapture', (event) => {
    // Touch first captures on the touched child. Its capture-loss event bubbles when the viewport takes ownership.
    if (event.target === viewport) finishPointer(event);
  }, { signal });
  viewport.addEventListener('dragstart', (event) => event.preventDefault(), { signal });
  viewport.addEventListener('click', (event) => {
    if (!suppressClick || event.detail === 0) return;
    event.preventDefault();
    event.stopPropagation();
    suppressClick = false;
  }, { capture: true, signal });
  viewport.addEventListener('wheel', (event) => {
    if (!length || deckPaused || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
    event.preventDefault();
    stopMovement();
    position = normalize(position + event.deltaX * (event.deltaMode === 1 ? 16 : 1));
    showAfterInteraction();
    paint();
    schedule();
  }, { passive: false, signal });

  carousel.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse') { hovered = true; schedule(); } }, { signal });
  carousel.addEventListener('pointerleave', (event) => { if (event.pointerType === 'mouse') { hovered = false; schedule(); } }, { signal });
  carousel.addEventListener('focusin', (event) => {
    const index = cards.findIndex(({ element }) => element === event.target);
    if (index >= 0 && !pointer) centerOn(index, true);
    schedule();
  }, { signal });
  carousel.addEventListener('focusout', () => queueMicrotask(() => { if (!signal.aborted) schedule(); }), { signal });
  viewport.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? cards.length - 1
      : cycleOffset(focused + (event.key === 'ArrowRight' ? 1 : -1), cards.length);
    if (event.target === viewport) centerOn(index);
    else cards[index].element.focus({ preventScroll: true });
  }, { signal });
  indicators.forEach((button, index) => button.addEventListener('click', () => centerOn(index), { signal }));
  toggle?.addEventListener('click', () => { userPaused = !userPaused; syncToggle(); schedule(); }, { signal });
  motion.addEventListener('change', () => {
    stopMovement();
    stopPops();
    pendingPop = false;
    syncToggle();
    paint(false);
    schedule();
  }, { signal });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { stopMovement(); stopPops(); pendingPop = false; }
    schedule();
  }, { signal });
  window.addEventListener('hashchange', () => { if (window.location.hash !== route) dispose(); }, { signal });

  function dispose() {
    events.abort();
    stopFrame();
    stopPops();
    resize.disconnect();
    intersection.disconnect();
  }

  syncToggle();
  return {
    dispose,
    pause(paused) {
      if (paused === deckPaused) return;
      deckPaused = paused;
      if (paused) { stopMovement(); stopPops(); pendingPop = false; }
      schedule();
    },
  };
}
