import { captureCloudSession } from '../app-data-sync.js';
import { escapeHTML } from '../shared.js';
import { loadPetProfiles, petProfilePictureUrl } from './home.js';

const nameOf = (pet) => escapeHTML(pet.name || 'Unnamed Pet');
export const emptyPetProfileRoute = '#pet-profile?mode=add-card';
const petEntries = (pets) => [
  ...pets.map((pet) => ({ pet, route: `#pet-profile?id=${encodeURIComponent(pet.id)}`, label: nameOf(pet) })),
  { pet: null, route: emptyPetProfileRoute, label: 'Add New Profile' },
];
const visitLabel = (entry) => entry.pet ? `View ${entry.label}’s profile` : entry.label;
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const deckEasing = 'cubic-bezier(.2,.76,.25,1)';
const deckDuration = 400;
const foreground = { x: 0, y: 0, scale: 1, opacity: 1, z: 2 };
const shadowAt = (strength) => `inset 0 0 0 1px #ffffffd1, inset 0 2px 4px white, inset 0 -5px 12px #a0674411, inset 0 8px 14px rgba(255, 255, 255, ${(.72 * strength).toFixed(3)}), inset 0 -12px 22px rgba(141, 90, 57, ${(.15 * strength).toFixed(3)}), inset -7px 0 16px rgba(117, 76, 48, ${(.125 * strength).toFixed(3)}), 0 ${Math.round(8 + 4 * strength)}px ${Math.round(18 + 9 * strength)}px rgba(65, 39, 22, ${(.35 * strength).toFixed(3)}), 0 4px 10px rgba(45, 29, 18, ${(.1575 * strength).toFixed(3)})`;
const mix = (start, end, progress) => start + (end - start) * progress;
const transform = ({ x, y, scale }) => `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
const motionFrame = (pose) => ({ transform: transform(pose), opacity: pose.opacity, zIndex: pose.z });
const showPose = (element, pose) => {
  element.style.transform = transform(pose);
  element.style.opacity = pose.opacity;
  element.style.zIndex = pose.z;
};
const clearPose = (element) => {
  element.style.removeProperty('transform');
  element.style.removeProperty('opacity');
  element.style.removeProperty('z-index');
};
const swipeExclusions = '[data-pet-feature-carousel], dialog, [contenteditable]';
let focusAfterSwitch = '';
let cleanupDeck;

export function disposePetProfileDeck() {
  cleanupDeck?.();
  cleanupDeck = null;
}

export const petSwitchTrigger = `<button class="pet-switch-trigger" type="button" data-open-pet-switch aria-haspopup="dialog" aria-expanded="false" aria-controls="pet-switch-menu">
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h15m-4-4 4 4-4 4M20 16H5m4-4-4 4 4 4"/></svg>
  <span>Switch Pet</span>
</button>`;

function petChoice(entry, current, content, className, label = '') {
  return `<a class="${className}" href="${entry.route}" data-pet-deck-target="${entry.route}"${current ? ' aria-current="true"' : ''}${label ? ` aria-label="${label}"` : ''}>${content}</a>`;
}

function petSwitchMenu(entries, currentIndex) {
  return `<dialog class="pet-switch-menu" id="pet-switch-menu" data-pet-switch-menu aria-label="Switch Pet">
    ${entries.map((entry, index) => {
      const pet = entry.pet;
      const photo = pet
        ? `<img data-pet-switch-photo="${escapeHTML(petProfilePictureUrl(pet))}" alt="" loading="lazy" />`
        : '<span class="pet-switch-add-icon" aria-hidden="true">+</span>';
      return petChoice(entry, index === currentIndex, `
        ${photo}
        <span class="pet-switch-menu-name"><strong>${entry.label}</strong>${pet?.breed ? `<small>${escapeHTML(pet.breed)}</small>` : ''}</span>
        ${index === currentIndex ? '<span class="pet-switch-check" aria-hidden="true">✓</span>' : ''}
      `, 'pet-switch-option');
    }).join('')}
  </dialog>`;
}

export function petProfileDeck(pets, petId, renderCard) {
  const entries = petEntries(pets);
  const currentIndex = petId ? entries.findIndex(({ pet }) => pet && String(pet.id) === String(petId)) : entries.length - 1;
  const current = entries[currentIndex];
  if (!current) return '';
  const multiple = entries.length > 1;
  const neighbors = [['left', entries[currentIndex - 1]], ['right', entries[currentIndex + 1]]].filter(([, entry]) => entry);
  return `<div class="pet-profile-deck${multiple ? ' has-neighbors' : ''}" data-pet-profile-deck="${escapeHTML(current.pet?.id || '')}" data-pet-deck-route="${current.route}">
    <div class="pet-deck-stage" data-pet-deck-stage>
      <div class="pet-deck-active" data-pet-deck-active>
        ${renderCard(current.pet, multiple)}
      </div>
      ${neighbors.map(([side, entry]) => `<div class="pet-deck-preview is-${side}" data-pet-deck-preview="${entry.route}" aria-hidden="true" inert>${renderCard(entry.pet, multiple, true)}</div>
      ${petChoice(entry, false, '', `pet-deck-edge is-${side}`, visitLabel(entry))}`).join('')}
    </div>
    ${multiple ? `<nav class="pet-deck-pagination" data-pet-deck-pagination aria-label="Pet profiles">
      ${entries.map((entry, index) => petChoice(entry, index === currentIndex, '', 'pet-deck-dot', visitLabel(entry))).join('')}
    </nav>
    ${petSwitchMenu(entries, currentIndex)}` : ''}
  </div>`;
}

function setupPetSwitchMenu(menu, trigger, pauseFeatures, signal) {
  const options = [...menu.querySelectorAll('[data-pet-deck-target]')];
  let resizeListener;
  const position = () => {
    const bounds = trigger.getBoundingClientRect();
    const height = window.innerHeight;
    const below = height - bounds.bottom - 16;
    const above = bounds.top - 16;
    const placeAbove = below < 180 && above > below;
    menu.style.maxHeight = `${Math.max(72, placeAbove ? above : below)}px`;
    menu.style.left = `${Math.max(12, Math.min(bounds.right - menu.offsetWidth, window.innerWidth - menu.offsetWidth - 12))}px`;
    menu.style.top = `${placeAbove ? Math.max(12, bounds.top - menu.offsetHeight - 4) : Math.min(bounds.bottom + 4, height - menu.offsetHeight - 12)}px`;
  };
  trigger.addEventListener('click', () => {
    menu.showModal();
    pauseFeatures(true);
    menu.querySelectorAll('[data-pet-switch-photo]').forEach((photo) => {
      photo.src = photo.dataset.petSwitchPhoto;
      photo.removeAttribute('data-pet-switch-photo');
    });
    trigger.setAttribute('aria-expanded', 'true');
    position();
    const selected = menu.querySelector('[aria-current="true"]');
    selected?.focus();
    selected?.scrollIntoView({ block: 'nearest' });
    resizeListener = new AbortController();
    window.addEventListener('resize', position, { signal: resizeListener.signal });
  }, { signal });
  signal.addEventListener('abort', () => resizeListener?.abort(), { once: true });
  menu.addEventListener('close', () => {
    resizeListener?.abort();
    pauseFeatures(false);
    trigger.setAttribute('aria-expanded', 'false');
  }, { signal });
  menu.addEventListener('click', (event) => {
    if (event.target !== menu) return;
    const box = menu.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) menu.close();
  }, { signal });
  menu.addEventListener('keydown', (event) => {
    const index = options.indexOf(document.activeElement);
    if (index < 0 || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'Home') options[0].focus();
    else if (event.key === 'End') options.at(-1).focus();
    else options[Math.max(0, Math.min(options.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1)))].focus();
  }, { signal });
}

export function setupPetProfileDeck(renderCard, pauseFeatures) {
  const deck = document.querySelector('[data-pet-profile-deck]');
  const menu = deck?.querySelector('[data-pet-switch-menu]');
  if (!menu) return;
  const stage = deck.querySelector('[data-pet-deck-stage]');
  const active = stage.querySelector('[data-pet-deck-active]');
  const trigger = active.querySelector('[data-open-pet-switch]');
  const currentRoute = deck.dataset.petDeckRoute;
  const origin = window.location.hash;
  const sessionCurrent = captureCloudSession();
  const events = new AbortController();
  const { signal } = events;
  let switching = false;
  let gesture;
  let recovery;
  let positionFrame = 0;
  let suppressClick = false;
  const animations = [];
  const directions = [-1, 1].map((direction) => {
    const side = direction < 0 ? 'left' : 'right';
    return {
      direction,
      preview: stage.querySelector(`.pet-deck-preview.is-${side}`),
      route: stage.querySelector(`.pet-deck-edge.is-${side}`)?.dataset.petDeckTarget,
    };
  });
  const neighbor = (direction) => directions.find((entry) => entry.direction === direction && entry.preview);
  const stillOnDeck = () => !signal.aborted && deck.isConnected && sessionCurrent() && window.location.hash === origin;
  const canAnimate = () => !reducedMotion() && typeof active.animate === 'function';
  const parkedPose = ({ direction, preview }) => {
    const bounds = stage.getBoundingClientRect();
    const available = Math.min(bounds.left, window.innerWidth - bounds.right);
    const peek = Math.max(12, Math.min(115, available - 12));
    const halfHeight = preview.offsetHeight * .15;
    const viewportCenter = window.innerHeight / 2;
    const center = Math.max(bounds.top + halfHeight, Math.min(viewportCenter, bounds.bottom - halfHeight));
    return { x: direction * (active.offsetWidth * .65 - peek), y: center - bounds.top - preview.offsetHeight / 2, scale: .3, opacity: .2, z: 1 };
  };
  const positionPreviews = () => directions.forEach((side) => {
    if (!side.preview) return;
    const parked = parkedPose(side);
    side.preview.style.setProperty('--pet-deck-x', `${parked.x}px`);
    side.preview.style.setProperty('--pet-deck-y', `${parked.y}px`);
    stage.querySelector(`.pet-deck-edge.is-${side.direction < 0 ? 'left' : 'right'}`)?.style.setProperty('--pet-deck-peek', `${Math.max(12, active.offsetWidth * .65 - Math.abs(parked.x))}px`);
  });
  positionPreviews();
  const previewResize = new ResizeObserver(() => { if (!switching && !gesture?.locked) positionPreviews(); });
  previewResize.observe(active);
  directions.forEach(({ preview }) => { if (preview) previewResize.observe(preview); });
  window.addEventListener('resize', positionPreviews, { signal });
  window.addEventListener('scroll', () => {
    if (positionFrame || switching || gesture?.locked) return;
    positionFrame = requestAnimationFrame(() => {
      positionFrame = 0;
      if (stillOnDeck() && !switching && !gesture?.locked) positionPreviews();
    });
  }, { passive: true, signal });

  cleanupDeck = () => {
    events.abort();
    cancelAnimationFrame(positionFrame);
    previewResize.disconnect();
    recovery?.animations.forEach((animation) => animation.cancel());
    animations.forEach((animation) => animation.cancel());
  };
  window.addEventListener('hashchange', () => { if (window.location.hash !== origin) disposePetProfileDeck(); }, { signal });
  setupPetSwitchMenu(menu, trigger, (paused) => { if (!switching && !gesture?.locked) pauseFeatures?.(paused); }, signal);
  if (focusAfterSwitch === origin) {
    focusAfterSwitch = '';
    trigger.focus({ preventScroll: true });
  }

  const stopRecovery = () => {
    if (!recovery) return;
    recovery.animations.forEach((animation) => animation.cancel());
    recovery = null;
  };

  const shell = (surface) => surface.querySelector(':scope > .pet-dashboard-shell');
  const paintShadow = (surface, strength) => { shell(surface).style.boxShadow = shadowAt(strength); };
  const clearShadow = (surface) => { shell(surface)?.style.removeProperty('box-shadow'); };

  const switchTo = async (destination, restoreFocus = false, drag) => {
    if (switching || !stillOnDeck()) return false;
    const entries = petEntries(loadPetProfiles());
    const currentIndex = entries.findIndex(({ route }) => route === currentRoute);
    const nextIndex = entries.findIndex(({ route }) => route === destination);
    if (currentIndex < 0 || nextIndex < 0 || nextIndex === currentIndex) return false;
    switching = true;
    pauseFeatures?.(true);
    stopRecovery();
    const side = neighbor(Math.sign(nextIndex - currentIndex));
    if (canAnimate() && side) {
      const parked = drag?.parked || parkedPose(side);
      const outgoingStart = drag?.outgoing || foreground;
      const incomingStart = drag?.incoming || parked;
      const outgoingEnd = { ...parked, x: -parked.x };
      const incomingEnd = { ...foreground, z: 3 };
      const initialHeight = active.offsetHeight;
      const incoming = side.preview;
      if (side.route !== destination) {
        incoming.innerHTML = renderCard(entries[nextIndex].pet, true, true);
        incoming.dataset.petDeckPreview = destination;
      }
      deck.classList.add('is-switching');
      active.inert = true;
      deck.querySelector('[data-pet-deck-pagination]').inert = true;
      const motion = { duration: deckDuration, easing: deckEasing, fill: 'both' };
      animations.push(active.animate([motionFrame(outgoingStart), motionFrame(outgoingEnd)], motion));
      const entry = incoming.animate([motionFrame(incomingStart), motionFrame(incomingEnd)], motion);
      animations.push(entry);
      animations.push(shell(active).animate([{ boxShadow: shadowAt(1 - (drag?.progress || 0)) }, { boxShadow: shadowAt(0) }], motion));
      animations.push(shell(incoming).animate([{ boxShadow: shadowAt(drag?.progress || 0) }, { boxShadow: shadowAt(1) }], motion));
      if (Math.abs(incoming.offsetHeight - initialHeight) > 1) {
        animations.push(stage.animate([{ height: `${initialHeight}px` }, { height: `${incoming.offsetHeight}px` }], motion));
      }
      await entry.finished.catch(() => {});
    }
    if (!stillOnDeck()) return true;
    if (!petEntries(loadPetProfiles()).some(({ route }) => route === destination)) {
      // The authorized list can change during a transition. Refresh the originating route.
      window.dispatchEvent(new Event('hashchange'));
      return true;
    }
    if (restoreFocus) focusAfterSwitch = destination;
    window.location.hash = destination;
    return true;
  };

  deck.addEventListener('pointerdown', (event) => { if (event.isPrimary) suppressClick = false; }, { capture: true, signal });
  deck.addEventListener('click', (event) => {
    if (!suppressClick || event.detail === 0) return;
    event.preventDefault();
    event.stopPropagation();
    suppressClick = false;
  }, { capture: true, signal });
  deck.addEventListener('click', (event) => {
    const option = event.target.closest('[data-pet-deck-target]');
    if (!option || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    if (gesture?.locked) return;
    if (menu.open) menu.close();
    void switchTo(option.dataset.petDeckTarget, event.detail === 0);
  }, { signal });

  const returnDrag = (drag) => {
    clearPose(active);
    clearShadow(active);
    if (drag.side) clearPose(drag.side.preview);
    if (drag.side) clearShadow(drag.side.preview);
    if (!drag.outgoing || !canAnimate()) {
      pauseFeatures?.(false);
      return;
    }
    const motion = { duration: deckDuration, easing: deckEasing };
    const returnAnimations = [
      active.animate([motionFrame(drag.outgoing), motionFrame(foreground)], motion),
    ];
    if (drag.side) returnAnimations.push(drag.side.preview.animate([motionFrame(drag.incoming), motionFrame(drag.parked)], motion));
    returnAnimations.push(shell(active).animate([{ boxShadow: shadowAt(1 - drag.progress) }, { boxShadow: shadowAt(1) }], motion));
    if (drag.side) returnAnimations.push(shell(drag.side.preview).animate([{ boxShadow: shadowAt(drag.progress) }, { boxShadow: shadowAt(0) }], motion));
    recovery = { animations: returnAnimations };
    void Promise.allSettled(returnAnimations.map((animation) => animation.finished)).then(() => {
      if (recovery?.animations !== returnAnimations) return;
      recovery = null;
      pauseFeatures?.(false);
    });
  };

  const paintDrag = (drag, distance) => {
    const side = neighbor(-Math.sign(distance));
    if (drag.side && drag.side !== side) { clearPose(drag.side.preview); clearShadow(drag.side.preview); }
    drag.side = side;
    if (!side || !canAnimate()) {
      clearPose(active);
      drag.outgoing = null;
      return;
    }
    const parked = drag.poses.get(side);
    const progress = Math.min(1, Math.abs(distance) / (drag.width * .48));
    drag.parked = parked;
    drag.progress = progress;
    // Keep the foreground attached to the pointer while its neighbor grows into place.
    drag.outgoing = { ...foreground, x: distance, y: mix(0, parked.y, progress), scale: mix(1, .3, progress), opacity: mix(1, .2, progress) };
    drag.incoming = {
      ...parked, x: mix(parked.x, 0, progress), y: mix(parked.y, 0, progress),
      scale: mix(parked.scale, 1, progress), opacity: mix(.2, 1, progress),
    };
    showPose(active, drag.outgoing);
    showPose(side.preview, drag.incoming);
    paintShadow(active, 1 - progress);
    paintShadow(side.preview, progress);
  };

  active.addEventListener('pointerdown', (event) => {
    if (switching || !event.isPrimary || event.button !== 0 || event.target.closest(swipeExclusions)) return;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, lastX: event.clientX, time: performance.now(), velocity: 0, locked: false };
  }, { signal });
  active.addEventListener('dragstart', (event) => event.preventDefault(), { signal });
  active.addEventListener('pointermove', (event) => {
    if (!gesture || switching || event.pointerId !== gesture.id) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (!gesture.locked) {
      if (Math.abs(dy) > 8 && Math.abs(dy) >= Math.abs(dx)) { gesture = null; return; }
      if (Math.abs(dx) < 8 || Math.abs(dx) <= Math.abs(dy) * 1.25 || !neighbor(-Math.sign(dx))) return;
      gesture.locked = true;
      gesture.recoverX = recovery ? new DOMMatrixReadOnly(getComputedStyle(active).transform).m41 : 0;
      stopRecovery();
      gesture.width = active.offsetWidth;
      gesture.poses = new Map(directions.filter(({ preview }) => preview).map((entry) => [entry, parkedPose(entry)]));
      pauseFeatures?.(true);
      active.setPointerCapture(event.pointerId);
      active.classList.add('is-dragging');
    }
    if (event.cancelable) event.preventDefault();
    const time = performance.now();
    const velocity = (event.clientX - gesture.lastX) / Math.max(6, time - gesture.time);
    gesture.velocity = gesture.velocity * .35 + velocity * .65;
    gesture.lastX = event.clientX;
    gesture.time = time;
    paintDrag(gesture, gesture.recoverX + dx);
  }, { signal });
  const finishDrag = (event) => {
    const drag = gesture;
    if (!drag || event.pointerId !== drag.id) return;
    gesture = null;
    if (!drag.locked || switching) return;
    active.classList.remove('is-dragging');
    suppressClick = true;
    const dx = event.clientX - drag.x;
    const side = neighbor(-Math.sign(dx));
    const fast = Math.abs(dx) >= 34 && performance.now() - drag.time < 100
      && drag.velocity * Math.sign(dx) > .55;
    if (event.type === 'pointerup' && side && (Math.abs(dx) >= drag.width * .22 || fast)) {
      if (side !== drag.side && drag.side) clearPose(drag.side.preview);
      const snapshot = drag.outgoing && side === drag.side ? drag : undefined;
      void switchTo(side.route, false, snapshot).then((started) => { if (!started && !signal.aborted) returnDrag(drag); });
    } else {
      returnDrag(drag);
    }
  };
  window.addEventListener('pointerup', finishDrag, { signal });
  window.addEventListener('pointercancel', finishDrag, { signal });
  active.addEventListener('lostpointercapture', (event) => { if (event.target === active) finishDrag(event); }, { signal });
}
