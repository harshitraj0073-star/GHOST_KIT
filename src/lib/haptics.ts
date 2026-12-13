export type HapticKind = 'tick' | 'click' | 'heavy';

const HAPTICS_KEY = 'gk_haptics_enabled';

declare global {
  interface Window {
    GhostkitAndroid?: {
      saveFile: (fileName: string, mimeType: string, base64Data: string) => void;
      vibrate?: (ms: number) => void;
      vibrateType?: (type: string) => void;
    };
  }
}

export function getHapticsEnabled(): boolean {
  try {
    const saved = localStorage.getItem(HAPTICS_KEY);
    if (saved === 'false') return false;
  } catch {
    // Ignore
  }
  return true;
}

export function setHapticsEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(HAPTICS_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore
  }
}

export function triggerHaptic(kind: HapticKind = 'tick'): void {
  if (!getHapticsEnabled()) return;
  try {
    if (typeof window !== 'undefined' && window.GhostkitAndroid?.vibrateType) {
      window.GhostkitAndroid.vibrateType(kind);
      return;
    }
    const ms = kind === 'heavy' ? 22 : kind === 'click' ? 14 : 9;
    if (typeof window !== 'undefined' && window.GhostkitAndroid?.vibrate) {
      window.GhostkitAndroid.vibrate(ms);
      return;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(ms);
    }
  } catch {
    // Ignore haptic failures
  }
}

export function hapticTick(ms = 12): void {
  triggerHaptic(ms >= 18 ? 'heavy' : ms >= 14 ? 'click' : 'tick');
}
