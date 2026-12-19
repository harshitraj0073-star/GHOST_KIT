export type PlatformKind = 'desktop-tauri' | 'android-capacitor' | 'extension' | 'web';

export function getPlatformKind(): PlatformKind {
  if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
    return 'desktop-tauri';
  }
  if (
    typeof window !== 'undefined' &&
    ('Capacitor' in window || (typeof navigator !== 'undefined' && navigator.userAgent.includes('Capacitor')))
  ) {
    return 'android-capacitor';
  }
  if (
    typeof globalThis !== 'undefined' &&
    typeof (globalThis as { chrome?: { runtime?: { id?: unknown } } }).chrome?.runtime?.id === 'string'
  ) {
    return 'extension';
  }
  return 'web';
}

export function canGoOnline(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}
