/* NOOL's persistent, quiet brand motion and keyboard accessibility.
 * React owns application state. This layer only manages DOM presentation/focus.
 */
(() => {
  'use strict';

  window.NoolExperience?.dispose?.();

  const FOCUSABLE = 'a[href],button,input:not([type="hidden"]),select,textarea,[tabindex],[contenteditable="true"]';
  const MODAL = '[data-modal-layer] [role="dialog"][aria-modal="true"]';
  const managed = new Map();
  const fallbackStops = new Map();
  let refs = null;
  let listeners = [];
  let resizeObserver = null;
  let reduced = null;
  let nativeInert = true;
  let frame = 0;
  let focusFrame = 0;
  let focusGeneration = 0;
  let lifetime = 0;
  let lastTime = 0;
  let phase = 0;
  let energy = 0;
  let dirty = true;
  let geometry = null;
  let interaction = 0;
  let lastTrigger = null;
  let current = null;
  let boundary = null;
  let boundaryOrigin = null;
  let pendingRouteFocus = false;
  let redirectingFocus = false;
  let lastScroll = 0;

  function listen(target, type, fn, options) {
    target.addEventListener(type, fn, options);
    listeners.push(() => target.removeEventListener(type, fn, options));
  }

  function attribute(element, name, value) {
    if (!element) return;
    const next = value === null ? null : String(value);
    if (element.getAttribute(name) === next) return;
    if (!managed.has(element)) managed.set(element, new Map());
    const original = managed.get(element);
    if (!original.has(name)) original.set(name, element.getAttribute(name));
    if (next === null) element.removeAttribute(name);
    else element.setAttribute(name, next);
  }

  function inert(element, value) {
    attribute(element, 'inert', value ? '' : null);
    attribute(element, 'aria-hidden', value ? 'true' : null);
  }

  function visible(element) {
    if (!element?.isConnected || element.hidden || element.closest('[hidden]')) return false;
    const style = getComputedStyle(element);
    return style.display !== 'none' && style.visibility !== 'hidden' && element.getClientRects().length > 0;
  }

  function usable(element) {
    return visible(element) && !element.disabled && element.getAttribute('aria-disabled') !== 'true' && !element.closest('[inert],[aria-hidden="true"]');
  }

  function activeScreen() {
    return refs?.main.querySelector('.scr[data-active="true"]') || null;
  }

  function safeFocus(element) {
    if (!element || !usable(element)) return false;
    try { element.focus({ preventScroll: true }); }
    catch { element.focus(); }
    return document.activeElement === element;
  }

  function heading() {
    const screen = activeScreen();
    if (!screen) return refs?.main || null;
    return screen.querySelector('[data-route-heading],h1,[role="heading"][aria-level="1"],h2') || screen;
  }

  function focusHeading(scrollToTop = false) {
    const screen = activeScreen();
    if (scrollToTop && screen) screen.scrollTo({ top: 0, behavior: 'instant' });
    const target = heading();
    if (!target) return;
    if (!target.hasAttribute('tabindex')) attribute(target, 'tabindex', '-1');
    attribute(target, 'data-experience-focus', '');
    safeFocus(target);
  }

  function cancelFocus() {
    focusGeneration += 1;
    if (focusFrame) cancelAnimationFrame(focusFrame);
    focusFrame = 0;
  }

  function scheduleFocus(task, respectInteraction = true) {
    cancelFocus();
    const generation = focusGeneration;
    const gesture = interaction;
    const routeKey = current?.routeKey;
    focusFrame = requestAnimationFrame(() => {
      focusFrame = 0;
      if (!refs || generation !== focusGeneration || routeKey !== current?.routeKey || document.hidden) return;
      if (respectInteraction && gesture !== interaction) return;
      task();
    });
  }

  function describe(element) {
    if (!element || !refs?.app.contains(element)) return null;
    const screen = element.closest('.scr');
    return {
      id: element.id || '',
      screenKey: screen?.dataset.screenKey || '',
      tag: element.tagName,
      label: element.getAttribute('aria-label') || '',
      name: element.getAttribute('name') || '',
      text: (element.textContent || '').trim().slice(0, 120)
    };
  }

  function resolveTrigger(origin) {
    if (usable(origin?.element)) return origin.element;
    const description = origin?.description;
    if (!description) return null;
    if (description.id) {
      const byId = document.getElementById(description.id);
      if (refs.app.contains(byId) && usable(byId)) return byId;
    }
    const scope = description.screenKey
      ? Array.from(refs.main.querySelectorAll('.scr')).find(screen => screen.dataset.screenKey === description.screenKey)
      : refs.app;
    return Array.from(scope?.querySelectorAll(FOCUSABLE) || []).find(element =>
      usable(element) && element.tagName === description.tag &&
      (description.label ? element.getAttribute('aria-label') === description.label
        : description.name ? element.getAttribute('name') === description.name
          : description.text && (element.textContent || '').trim().slice(0, 120) === description.text)
    ) || null;
  }

  function rememberTrigger(element) {
    if (!element || !refs?.app.contains(element)) return;
    const control = element.closest(FOCUSABLE);
    if (control && !control.closest('[data-modal-layer],.splash')) {
      lastTrigger = { element: control, description: describe(control), routeKey: current?.routeKey, time: performance.now() };
    }
  }

  function topBoundary() {
    // The launch screen is a single dismiss button, not an application dialog.
    const splash = refs.app.querySelector('button.splash');
    if (visible(splash)) return { node: splash, layer: splash, kind: 'splash' };
    const dialogs = Array.from(refs.app.querySelectorAll(MODAL)).filter(visible);
    const node = dialogs[dialogs.length - 1];
    return node ? { node, layer: node.closest('[data-modal-layer]'), kind: 'dialog' } : null;
  }

  function boundaryFocusables() {
    if (!boundary) return [];
    if (boundary.kind === 'splash') return usable(boundary.node) ? [boundary.node] : [];
    return Array.from(boundary.node.querySelectorAll(FOCUSABLE))
      .filter(element => usable(element) && element.tabIndex >= 0)
      .sort((a, b) => {
        const aOrder = a.tabIndex > 0 ? a.tabIndex : Infinity;
        const bOrder = b.tabIndex > 0 ? b.tabIndex : Infinity;
        return aOrder === bOrder ? 0 : aOrder - bOrder;
      });
  }

  function focusBoundary() {
    if (!boundary?.node.isConnected) return;
    safeFocus(boundary.node);
  }

  function syncFallbackStops() {
    if (nativeInert) return;
    fallbackStops.forEach((value, element) => {
      if (!element.isConnected) fallbackStops.delete(element);
      else if (!element.closest('[inert]')) {
        if (value === null) element.removeAttribute('tabindex');
        else element.setAttribute('tabindex', value);
        fallbackStops.delete(element);
      }
    });
    refs.app.querySelectorAll(FOCUSABLE).forEach(element => {
      if (!element.closest('[inert]')) return;
      if (!fallbackStops.has(element)) fallbackStops.set(element, element.getAttribute('tabindex'));
      element.setAttribute('tabindex', '-1');
    });
  }

  function radiosIn(group, onlyUsable = false) {
    return Array.from(group.querySelectorAll('[role="radio"]')).filter(element =>
      element.closest('[role="radiogroup"]') === group && !element.disabled && element.getAttribute('aria-disabled') !== 'true' && (!onlyUsable || usable(element))
    );
  }

  function syncRadios() {
    refs.app.querySelectorAll('[role="radiogroup"]').forEach(group => {
      const radios = radiosIn(group);
      const selected = radios.find(radio => radio.getAttribute('aria-checked') === 'true') || radios[0];
      radios.forEach(radio => attribute(radio, 'tabindex', radio === selected ? '0' : '-1'));
    });
  }

  function syncAccessibility(routeChanged) {
    const previousBoundary = boundary;
    const nextBoundary = topBoundary();
    const opening = !previousBoundary && !!nextBoundary;
    const closing = !!previousBoundary && !nextBoundary;
    const changingDialog = previousBoundary && nextBoundary && previousBoundary.node !== nextBoundary.node;
    if (opening) {
      const focused = document.activeElement;
      // Touch activation does not consistently focus buttons, especially in Safari.
      const recentTrigger = lastTrigger?.routeKey === current.routeKey && performance.now() - lastTrigger.time < 1500
        ? lastTrigger : null;
      const candidate = recentTrigger || (focused && focused !== document.body && refs.app.contains(focused) && !nextBoundary.layer.contains(focused)
        ? { element: focused, description: describe(focused), routeKey: current.routeKey }
        : lastTrigger);
      boundaryOrigin = candidate ? { ...candidate } : { routeKey: current.routeKey };
    }
    boundary = nextBoundary;
    const blocked = !!boundary || current.hasModal;
    inert(refs.header, blocked);
    inert(refs.main, blocked);
    inert(refs.nav, blocked || current.navHidden || refs.nav.dataset.hidden === 'true');
    refs.main.querySelectorAll('.scr').forEach(screen => inert(screen, screen.dataset.active !== 'true'));
    refs.app.querySelectorAll('[data-modal-layer]').forEach(layer => inert(layer, !!boundary && layer !== boundary.layer));
    refs.app.querySelectorAll('[data-skip-link],.toast').forEach(element => inert(element, blocked));
    syncRadios();
    syncFallbackStops();

    if (routeChanged) pendingRouteFocus = true;
    if (boundary) {
      if (opening || changingDialog) scheduleFocus(() => {
        if (boundary?.node.contains(document.activeElement)) return;
        focusBoundary();
      }, false);
      return;
    }
    if (current.hasModal) return; // A modal commit may be arriving; never focus its background.
    if (closing) {
      const origin = boundaryOrigin;
      boundaryOrigin = null;
      const canRestore = !pendingRouteFocus && origin?.routeKey === current.routeKey;
      pendingRouteFocus = false;
      scheduleFocus(() => {
        if (boundary || current.hasModal) return;
        if (canRestore && safeFocus(resolveTrigger(origin))) return;
        focusHeading();
      });
    } else if (pendingRouteFocus) {
      pendingRouteFocus = false;
      scheduleFocus(() => {
        if (boundary || current.hasModal) return;
        const focused = document.activeElement;
        if (activeScreen()?.contains(focused) && focused.matches('input,textarea,select,[contenteditable="true"]')) return;
        focusHeading();
      });
    }
  }

  function measureThread() {
    if (!refs) return false;
    const header = refs.header.getBoundingClientRect();
    const dot = refs.dot.getBoundingClientRect();
    if (!header.width || !header.height || !dot.width) return false;
    const note = refs.header.querySelector('.brand-note');
    const actions = refs.header.querySelector('.brand-actions');
    const stop = visible(note) ? note.getBoundingClientRect().left : visible(actions) ? actions.getBoundingClientRect().left : header.right - 12;
    const x = dot.right - header.left - .4;
    const y = dot.bottom - header.top - .5;
    const room = Math.max(0, stop - header.left - x - 9);
    geometry = { width: header.width, height: header.height, x, y, span: Math.min(51, room), visible: room >= 24 };
    refs.svg.setAttribute('viewBox', `0 0 ${header.width} ${header.height}`);
    refs.svg.setAttribute('preserveAspectRatio', 'none');
    refs.svg.setAttribute('aria-hidden', 'true');
    refs.svg.setAttribute('focusable', 'false');
    dirty = false;
    return true;
  }

  function paintThread() {
    if (!geometry || !refs) return;
    if (!geometry.visible) { refs.path.setAttribute('d', ''); return; }
    const { x, y, span } = geometry;
    const scale = span / 51;
    const moving = !reduced.matches;
    const angle = phase * Math.PI * 2 / 7.5;
    const breath = moving ? Math.sin(angle) * (1.35 + energy * .18) : 0;
    const sway = moving ? Math.sin(angle + 1.15) * (1.05 + energy * .16) : 0;
    const point = (px, py) => `${(x + px * scale).toFixed(2)},${(y + py).toFixed(2)}`;
    // One loose, small knot. Only its control points move; the logo anchor never does.
    const d = `M${point(0, 0)} C${point(5, 5)} ${point(12, 6 + breath)} ${point(17, 3)} C${point(26 + sway, -2)} ${point(29, -9 + breath)} ${point(21, -8)} C${point(13 - sway, -7)} ${point(15, 4 + breath)} ${point(24, 8)} C${point(34, 12 + sway)} ${point(44, 8 + breath)} ${point(41, 1)} C${point(38 + sway, -6)} ${point(26, -5 - breath)} ${point(26, 2)} C${point(26, 9 + breath)} ${point(39 - sway, 12)} ${point(50, 6 + sway)}`;
    refs.path.setAttribute('d', d);
  }

  function tick(now) {
    frame = 0;
    if (!refs || document.hidden) { lastTime = 0; return; }
    const elapsed = lastTime ? now - lastTime : 34;
    if (dirty || elapsed >= 32) {
      const dt = Math.min(elapsed / 1000, .08);
      if (dirty) measureThread();
      if (!reduced.matches) {
        phase += dt;
        energy *= Math.exp(-4.5 * dt);
      }
      paintThread();
      lastTime = now;
    }
    if (!reduced.matches) frame = requestAnimationFrame(tick);
  }

  function scheduleMotion(remeasure = false) {
    dirty = dirty || remeasure;
    if (refs && !frame && !document.hidden) frame = requestAnimationFrame(tick);
  }

  function pulse(amount) {
    if (!refs || reduced.matches) return;
    energy = Math.min(1.5, energy + amount);
    scheduleMotion();
  }

  function motionPreferenceChanged() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    lastTime = 0;
    energy = 0;
    if (reduced.matches) { if (dirty) measureThread(); paintThread(); }
    scheduleMotion();
  }

  function onPointer(event) {
    if (!refs?.app.contains(event.target)) return;
    interaction += 1;
    rememberTrigger(event.target);
  }

  function onClick(event) {
    const target = event.target instanceof Element ? event.target : event.target.parentElement;
    if (!target || !refs?.app.contains(target)) return;
    if (target.closest('[data-skip-link]')) {
      event.preventDefault();
      event.stopPropagation();
      cancelFocus();
      if (boundary) focusBoundary();
      else focusHeading(true);
      return;
    }
    if (target.closest('button,a[href],[role="button"],[role="radio"]')) {
      interaction += 1;
      rememberTrigger(target);
      pulse(.55);
    }
  }

  function onKey(event) {
    if (!refs || event.isComposing) return;
    const target = event.target;
    if (refs.app.contains(target)) {
      interaction += 1;
      rememberTrigger(target);
    }
    if (boundary?.node.isConnected) {
      if (event.key === 'Escape') {
        const close = boundary.kind === 'splash' ? boundary.node : boundary.node.querySelector('[data-modal-close]');
        if (close && !close.disabled) {
          event.preventDefault();
          event.stopPropagation();
          close.click();
        }
        return;
      }
      if (event.key === 'Tab') {
        const stops = boundaryFocusables();
        const at = stops.indexOf(document.activeElement);
        if (!stops.length) { event.preventDefault(); focusBoundary(); return; }
        if (at < 0 || (event.shiftKey && at === 0) || (!event.shiftKey && at === stops.length - 1)) {
          event.preventDefault();
          safeFocus(event.shiftKey ? stops[stops.length - 1] : stops[0]);
        }
        return;
      }
    }
    if (event.altKey || event.ctrlKey || event.metaKey || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
    const radio = target instanceof Element ? target.closest('[role="radio"]') : null;
    const group = radio?.closest('[role="radiogroup"]');
    if (!group || !refs.app.contains(group) || !usable(radio)) return;
    const radios = radiosIn(group, true);
    if (!radios.length) return;
    let index = radios.indexOf(radio);
    if (event.key === 'Home') index = 0;
    else if (event.key === 'End') index = radios.length - 1;
    else {
      const rtl = getComputedStyle(group).direction === 'rtl';
      const backwards = event.key === 'ArrowUp' || event.key === (rtl ? 'ArrowRight' : 'ArrowLeft');
      index = (index + (backwards ? -1 : 1) + radios.length) % radios.length;
    }
    event.preventDefault();
    event.stopPropagation();
    radios.forEach((item, i) => attribute(item, 'tabindex', i === index ? '0' : '-1'));
    safeFocus(radios[index]);
    radios[index].click(); // React remains authoritative for the selected option.
  }

  function onFocus(event) {
    if (!refs || redirectingFocus) return;
    if (boundary?.node.isConnected && !boundary.node.contains(event.target)) {
      redirectingFocus = true;
      focusBoundary();
      redirectingFocus = false;
    }
  }

  function onScroll(event) {
    if (event.target !== activeScreen()) return;
    const next = event.target.scrollTop;
    const distance = Math.abs(next - lastScroll);
    lastScroll = next;
    if (distance > 1) pulse(Math.min(.18, distance * .002));
  }

  function onVisibility() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    lastTime = 0;
    if (document.hidden) cancelFocus();
    else scheduleMotion(true);
  }

  function install() {
    const app = document.getElementById('nool-app');
    const header = document.getElementById('brand-header');
    const main = document.getElementById('nool-main');
    const nav = document.getElementById('primary-nav');
    const svg = document.getElementById('brand-thread');
    const path = svg?.querySelector('path');
    const dot = header?.querySelector('.brand-dot');
    if (!app || !header || !main || !nav || !svg || !path || !dot) return false;
    if (refs?.app === app) return true;
    if (refs) dispose();
    refs = { app, header, main, nav, svg, path, dot };
    const ownLifetime = ++lifetime;
    nativeInert = 'inert' in HTMLElement.prototype;
    reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    attribute(app, 'data-experience-ready', 'true');
    listen(document, 'pointerdown', onPointer, true);
    listen(document, 'click', onClick, true);
    listen(document, 'keydown', onKey, true);
    listen(document, 'focusin', onFocus, true);
    listen(document, 'scroll', onScroll, { capture: true, passive: true });
    listen(document, 'visibilitychange', onVisibility);
    listen(window, 'resize', () => scheduleMotion(true), { passive: true });
    if (window.visualViewport) listen(window.visualViewport, 'resize', () => scheduleMotion(true), { passive: true });
    if (typeof reduced.addEventListener === 'function') listen(reduced, 'change', motionPreferenceChanged);
    else { reduced.addListener(motionPreferenceChanged); listeners.push(() => reduced.removeListener(motionPreferenceChanged)); }
    if (typeof ResizeObserver === 'function') {
      resizeObserver = new ResizeObserver(() => scheduleMotion(true));
      resizeObserver.observe(header);
      resizeObserver.observe(dot);
      const logo = header.querySelector('.brand-logo');
      if (logo) resizeObserver.observe(logo);
      const actions = header.querySelector('.brand-actions');
      if (actions) resizeObserver.observe(actions);
    }
    document.fonts?.ready.then(() => { if (refs && ownLifetime === lifetime) scheduleMotion(true); });
    measureThread();
    paintThread();
    scheduleMotion();
    return true;
  }

  function sync(value = {}) {
    if (!install()) return;
    const next = {
      routeKey: String(value.routeKey ?? `${value.tab || ''}:${value.route || ''}`),
      route: String(value.route || ''), tab: String(value.tab || ''),
      seq: value.seq, hasModal: value.hasModal === true, navHidden: value.navHidden === true
    };
    const changed = current !== null && current.routeKey !== next.routeKey;
    if (changed) { cancelFocus(); pulse(.3); lastScroll = activeScreen()?.scrollTop || 0; }
    current = next;
    syncAccessibility(changed);
    managed.forEach((_, element) => { if (!element.isConnected) managed.delete(element); });
    scheduleMotion(changed);
  }

  function dispose() {
    lifetime += 1;
    listeners.forEach(remove => remove());
    listeners = [];
    resizeObserver?.disconnect();
    resizeObserver = null;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    cancelFocus();
    fallbackStops.forEach((value, element) => {
      if (value === null) element.removeAttribute('tabindex');
      else element.setAttribute('tabindex', value);
    });
    fallbackStops.clear();
    managed.forEach((attributes, element) => attributes.forEach((value, name) => {
      if (value === null) element.removeAttribute(name);
      else element.setAttribute(name, value);
    }));
    managed.clear();
    refs = null;
    current = null;
    boundary = null;
    boundaryOrigin = null;
    lastTrigger = null;
    pendingRouteFocus = false;
    geometry = null;
    reduced = null;
    lastTime = 0;
    phase = 0;
    energy = 0;
    dirty = true;
    lastScroll = 0;
    interaction = 0;
  }

  window.NoolExperience = Object.freeze({ sync, dispose });
})();
