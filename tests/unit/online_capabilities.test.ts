import { afterEach, describe, expect, it, vi } from 'vitest';
import { canGoOnline, getPlatformKind } from '../../src/platform/capabilities';
import { setRustOnlineMode } from '../../src/platform/online-bridge';

describe('platform capabilities gate', () => {
  afterEach(() => {
    delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
    delete (window as unknown as Record<string, unknown>).Capacitor;
    vi.restoreAllMocks();
  });

  it('returns web and canGoOnline() === false by default', () => {
    expect(getPlatformKind()).toBe('web');
    expect(canGoOnline()).toBe(false);
  });

  it('returns desktop-tauri and canGoOnline() === true when __TAURI_INTERNALS__ is present', () => {
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {
      invoke: vi.fn().mockResolvedValue(true)
    };
    expect(getPlatformKind()).toBe('desktop-tauri');
    expect(canGoOnline()).toBe(true);
  });

  it('returns android-capacitor and canGoOnline() === false when Capacitor is present', () => {
    (window as unknown as Record<string, unknown>).Capacitor = {};
    expect(getPlatformKind()).toBe('android-capacitor');
    expect(canGoOnline()).toBe(false);
  });

  it('throws when invoking online bridge outside Tauri', async () => {
    await expect(setRustOnlineMode(true)).rejects.toThrow(
      'Online features are available in the Desktop app.'
    );
  });
});
