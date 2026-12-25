/* global Element */
// Lightweight custom tooltip in the Origin UI style.
// Hover and keyboard focus both work; it never traps focus or changes key
// handling. Static `title` attributes on controls become `data-tip` so the
// browser does not draw a second, native tooltip. Dynamic content is picked up
// by event delegation.

const TIP_ID = 'ui-tooltip';
const INTERACTIVE = [
  'a[href]',
  'button',
  '[role="button"]',
  'input',
  'select',
  'textarea',
  'summary',
  '[tabindex]:not([tabindex="-1"])'
].join(', ');

let tipEl = null;
let activeEl = null;
let activePrevDesc = null;
let showTimer = 0;
let showFrame = 0;
let started = false;

function ensureTip () {
  if (tipEl) return tipEl;
  tipEl = document.createElement('div');
  tipEl.id = TIP_ID;
  tipEl.setAttribute('role', 'tooltip');
  tipEl.hidden = true;
  document.body.appendChild(tipEl);
  return tipEl;
}

function visibleText (el) {
  let out = '';
  const walk = (node) => {
    if (node.nodeType === 3) { out += node.textContent; return; }
    if (node.nodeType !== 1) return;
    if (node.matches('kbd, svg, .kbd-hint, [aria-hidden="true"]')) return;
    for (const child of node.childNodes) walk(child);
  };
  for (const child of el.childNodes) walk(child);
  return out.replace(/\s+/g, ' ').trim();
}

function isInteractive (el) {
  return el instanceof Element && el.matches(INTERACTIVE);
}

function textFor (el) {
  if (!isInteractive(el)) return '';
  if (el.classList.contains('navbar-toggler') || el.classList.contains('skip-link')) return '';
  if (el.id === 'buzz') return '';

  const explicit = el.getAttribute('data-tip');
  if (explicit && explicit.trim()) return explicit.trim();

  if (el.matches('[data-bs-toggle="tooltip"]')) return '';

  const title = el.getAttribute('title');
  if (title && title.trim()) {
    const value = title.trim();
    el.removeAttribute('title');
    el.setAttribute('data-tip', value);
    if (!el.getAttribute('aria-label') && !visibleText(el)) {
      el.setAttribute('aria-label', value);
    }
    return value;
  }

  // Icon-only controls (close buttons, symbol-only toggles) use their label.
  const label = el.getAttribute('aria-label');
  if (label && label.trim() && visibleText(el).length <= 2) return label.trim();
  return '';
}

function targetFrom (node) {
  if (!(node instanceof Element)) return null;
  const el = node.closest(INTERACTIVE);
  if (!el) return null;
  if (!el.matches('[data-tip], [title], [aria-label]')) return null;
  return el;
}

function restoreDescribedBy () {
  if (!activeEl) return;
  if (activePrevDesc === null) activeEl.removeAttribute('aria-describedby');
  else activeEl.setAttribute('aria-describedby', activePrevDesc);
}

function hideTooltip () {
  window.clearTimeout(showTimer);
  showTimer = 0;
  if (showFrame) {
    window.cancelAnimationFrame(showFrame);
    showFrame = 0;
  }
  restoreDescribedBy();
  activeEl = null;
  activePrevDesc = null;
  if (!tipEl) return;
  tipEl.classList.remove('is-visible');
  tipEl.hidden = true;
}

function showTooltip (el) {
  const text = textFor(el);
  if (!text) return;

  window.clearTimeout(showTimer);
  showTimer = 0;
  if (showFrame) {
    window.cancelAnimationFrame(showFrame);
    showFrame = 0;
  }
  if (activeEl && activeEl !== el) restoreDescribedBy();
  activeEl = el;
  activePrevDesc = el.getAttribute('aria-describedby');
  const ids = (activePrevDesc || '').split(/\s+/).filter(Boolean);
  if (!ids.includes(TIP_ID)) ids.push(TIP_ID);
  el.setAttribute('aria-describedby', ids.join(' '));

  const tip = ensureTip();
  tip.textContent = text;
  tip.classList.remove('is-visible');
  tip.hidden = false;

  const anchor = el.getBoundingClientRect();
  const box = tip.getBoundingClientRect();
  let side = 'top';
  let top = anchor.top - box.height - 9;
  if (top < 8) {
    side = 'bottom';
    top = anchor.bottom + 9;
  }
  if (top + box.height > window.innerHeight - 8) {
    top = Math.max(8, window.innerHeight - box.height - 8);
  }
  let left = anchor.left + anchor.width / 2 - box.width / 2;
  left = Math.max(8, Math.min(left, window.innerWidth - box.width - 8));

  tip.dataset.side = side;
  tip.style.left = `${Math.round(left)}px`;
  tip.style.top = `${Math.round(top)}px`;

  showFrame = window.requestAnimationFrame(() => {
    showFrame = 0;
    if (activeEl === el) tip.classList.add('is-visible');
  });
}

function scheduleShow (el, delay) {
  if (!textFor(el)) return;
  window.clearTimeout(showTimer);
  if (activeEl && activeEl !== el) hideTooltip();
  if (delay <= 0) {
    showTooltip(el);
    return;
  }
  showTimer = window.setTimeout(() => showTooltip(el), delay);
}

function absorbTitles (root = document) {
  root.querySelectorAll('a[href][title], button[title], [role="button"][title], summary[title]').forEach((el) => {
    if (el.matches('[data-bs-toggle="tooltip"]')) return;
    if (!el.hasAttribute('data-tip')) {
      const value = el.getAttribute('title');
      if (!value || !value.trim()) return;
      el.setAttribute('data-tip', value.trim());
      if (!el.getAttribute('aria-label') && !visibleText(el)) el.setAttribute('aria-label', value.trim());
    }
    el.removeAttribute('title');
  });
}

function onPointerOver (event) {
  if (event.pointerType === 'touch') return;
  const el = targetFrom(event.target);
  if (!el) {
    if (!activeEl) window.clearTimeout(showTimer);
    return;
  }
  if (el === activeEl) return;
  if (event.relatedTarget instanceof Element && el.contains(event.relatedTarget)) return;
  scheduleShow(el, 320);
}

function onPointerOut (event) {
  if (event.pointerType === 'touch') return;
  const el = targetFrom(event.target);
  if (!el) return;
  if (event.relatedTarget instanceof Element && el.contains(event.relatedTarget)) return;
  if (el === activeEl || showTimer) hideTooltip();
}

function onFocusIn (event) {
  const el = targetFrom(event.target);
  if (!el) return;
  let keyboard = false;
  try { keyboard = el.matches(':focus-visible'); } catch { keyboard = true; }
  if (!keyboard) return;
  scheduleShow(el, 0);
}

function onFocusOut (event) {
  const el = targetFrom(event.target);
  if (!el) return;
  if (el === activeEl || showTimer) hideTooltip();
}

function initTooltips () {
  if (started) return;
  started = true;
  absorbTitles();
  document.addEventListener('pointerover', onPointerOver);
  document.addEventListener('pointerout', onPointerOut);
  document.addEventListener('focusin', onFocusIn);
  document.addEventListener('focusout', onFocusOut);
  document.addEventListener('pointerdown', hideTooltip, true);
  document.addEventListener('keydown', (event) => {
    if (activeEl || showTimer) hideTooltip();
  }, true);
  window.addEventListener('scroll', hideTooltip, true);
  window.addEventListener('resize', hideTooltip, { passive: true });
  window.addEventListener('blur', hideTooltip);
  document.addEventListener('visibilitychange', () => { if (document.hidden) hideTooltip(); });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initTooltips, { once: true });
} else {
  initTooltips();
}

export { initTooltips };
