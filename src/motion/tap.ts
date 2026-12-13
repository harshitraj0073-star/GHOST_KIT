import { triggerHaptic, type HapticKind } from '../lib/haptics';

const INTERACTIVE_SELECTOR =
  '[data-tap], button:not(:disabled), a[href], [role="button"], [role="tab"], [role="switch"], summary, .card-tap';

const SCROLL_CANCEL_PX = 8;
const HAPTIC_THROTTLE_MS = 60;

let installed = false;
let lastHapticAt = 0;

function resolveHapticKind(el: HTMLElement): HapticKind | null {
  const tap = el.getAttribute('data-tap');
  if (tap === 'fab') return 'heavy';
  if (tap === 'button' || tap === 'nav') return 'click';
  if (tap === 'toggle' || tap === 'icon' || tap === 'card' || tap === 'soft') return 'tick';
  return null;
}

function spawnRipple(el: HTMLElement): void {
  if (document.documentElement.dataset.perf === 'low') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

  const tap = el.getAttribute('data-tap');
  if (tap !== 'button' && tap !== 'card' && tap !== 'fab') return;

  // Cap to 1 active ripple per element
  const existing = el.querySelector(':scope > .gk-ripple');
  if (existing) existing.remove();

  const span = document.createElement('span');
  span.className = 'gk-ripple';
  span.setAttribute('aria-hidden', 'true');
  span.addEventListener(
    'animationend',
    () => {
      span.remove();
    },
    { once: true }
  );
  el.appendChild(span);
}

export function installTapMotion(): void {
  if (installed || typeof document === 'undefined') return;
  installed = true;

  let activeEl: HTMLElement | null = null;
  let startX = 0;
  let startY = 0;

  const clearPressed = () => {
    if (!activeEl) return;
    const el = activeEl;
    activeEl = null;
    window.setTimeout(() => {
      el.removeAttribute('data-pressed');
    }, 90);
  };

  document.addEventListener(
    'pointerdown',
    (e) => {
      const target = e.target as HTMLElement | null;
      const el = target?.closest?.(INTERACTIVE_SELECTOR) as HTMLElement | null;
      if (!el) return;

      activeEl = el;
      startX = e.clientX;
      startY = e.clientY;

      const rect = el.getBoundingClientRect();
      el.style.setProperty('--tx', `${Math.round(e.clientX - rect.left)}px`);
      el.style.setProperty('--ty', `${Math.round(e.clientY - rect.top)}px`);
      el.dataset.pressed = 'true';

      spawnRipple(el);

      const kind = resolveHapticKind(el);
      if (kind) {
        const now = performance.now();
        if (now - lastHapticAt >= HAPTIC_THROTTLE_MS) {
          lastHapticAt = now;
          triggerHaptic(kind);
        }
      }
    },
    { passive: true }
  );

  document.addEventListener(
    'pointermove',
    (e) => {
      if (!activeEl) return;
      const dx = Math.abs(e.clientX - startX);
      const dy = Math.abs(e.clientY - startY);
      if (dx > SCROLL_CANCEL_PX || dy > SCROLL_CANCEL_PX) {
        activeEl.removeAttribute('data-pressed');
        activeEl = null;
      }
    },
    { passive: true }
  );

  document.addEventListener('pointerup', clearPressed, { passive: true });
  document.addEventListener('pointercancel', clearPressed, { passive: true });
}
