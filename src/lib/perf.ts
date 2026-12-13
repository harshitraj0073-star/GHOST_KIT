export type PerfTier = 'high' | 'medium' | 'low';
export type AnimationPref = 'auto' | 'full' | 'reduced';

const ANIM_PREF_KEY = 'gk_anim_pref';

let currentTier: PerfTier = 'medium';
let detectedHz: 60 | 90 | 120 = 60;
const tierListeners = new Set<(tier: PerfTier) => void>();

export function getDetectedHz(): 60 | 90 | 120 {
  return detectedHz;
}

export function getAnimationPref(): AnimationPref {
  try {
    const saved = localStorage.getItem(ANIM_PREF_KEY);
    if (saved === 'auto' || saved === 'full' || saved === 'reduced') return saved;
  } catch {
    // Ignore storage failures
  }
  return 'auto';
}

export function setAnimationPref(pref: AnimationPref): void {
  try {
    localStorage.setItem(ANIM_PREF_KEY, pref);
  } catch {
    // Ignore
  }
  if (pref === 'reduced') {
    applyTier('low');
  } else if (pref === 'full') {
    applyTier('high');
  } else {
    applyTier(estimateInitialTier());
  }
}

export function getPerfTier(): PerfTier {
  return currentTier;
}

export function subscribePerfTier(fn: (tier: PerfTier) => void): () => void {
  tierListeners.add(fn);
  return () => tierListeners.delete(fn);
}

function applyTier(tier: PerfTier): void {
  currentTier = tier;
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.perf = tier;
  }
  tierListeners.forEach((fn) => fn(tier));
}

function isAndroidPowerSave(): boolean {
  try {
    const bridge = (window as Window & { GhostkitAndroid?: { isPowerSaveMode?: () => boolean } }).GhostkitAndroid;
    return Boolean(bridge?.isPowerSaveMode?.());
  } catch {
    return false;
  }
}

function estimateInitialTier(): PerfTier {
  if (typeof window === 'undefined') return 'medium';
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return 'low';
  if (isAndroidPowerSave()) return 'low';
  const cores = navigator.hardwareConcurrency ?? 4;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  if (cores <= 4 || mem <= 2) return 'low';
  if (cores >= 8 && mem >= 6) return 'high';
  return 'medium';
}

export function bootPerfEngine(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const pref = getAnimationPref();
  if (pref === 'reduced') {
    applyTier('low');
  } else if (pref === 'full') {
    applyTier('high');
  } else {
    applyTier(estimateInitialTier());
  }

  // Pause decorative orb drift while scrolling or backgrounded
  let scrollIdleTimer: number | null = null;
  const onScroll = () => {
    if (document.documentElement.dataset.scrolling !== 'true') {
      document.documentElement.dataset.scrolling = 'true';
    }
    if (scrollIdleTimer !== null) window.clearTimeout(scrollIdleTimer);
    scrollIdleTimer = window.setTimeout(() => {
      document.documentElement.dataset.scrolling = 'false';
      scrollIdleTimer = null;
    }, 160);
  };
  window.addEventListener('scroll', onScroll, { passive: true });

  document.addEventListener('visibilitychange', () => {
    document.documentElement.dataset.hidden = document.hidden ? 'true' : 'false';
  });

  // Measure real refresh rate (60 / 90 / 120 Hz) + frame-time probe over 1.2s
  let start = 0;
  let last = 0;
  let frames = 0;
  let slowFrames = 0;
  let totalDelta = 0;

  const probe = (now: number) => {
    if (!start) {
      start = now;
      last = now;
      requestAnimationFrame(probe);
      return;
    }
    const delta = now - last;
    last = now;
    if (delta > 2 && delta < 100) {
      frames++;
      totalDelta += delta;
      if (delta > 20) slowFrames++;
    }

    if (now - start < 1200) {
      requestAnimationFrame(probe);
      return;
    }

    if (frames > 10) {
      const avgDelta = totalDelta / frames;
      const fps = 1000 / avgDelta;
      detectedHz = fps >= 105 ? 120 : fps >= 75 ? 90 : 60;
      document.documentElement.dataset.hz = String(detectedHz);

      if (pref === 'auto') {
        const slowRatio = slowFrames / frames;
        if (slowRatio > 0.25) {
          applyTier('low');
        } else if (slowRatio > 0.15 && currentTier === 'high') {
          applyTier('medium');
        }
      }
    }
  };
  requestAnimationFrame(probe);
}
