import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  hasNativeRustEngine,
  nativeFfmpegCheck,
  nativeHashFile,
  nativePhotoUpscale
} from '../../src/platform/native-engines';

describe('Native Rust Acceleration Bridge', () => {
  afterEach(() => {
    delete (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
  });

  it('returns false / null cleanly on Web & Android without Tauri', async () => {
    expect(hasNativeRustEngine()).toBe(false);
    expect(await nativeHashFile('/tmp/a.bin')).toBeNull();
    expect(await nativePhotoUpscale('/tmp/a.png', '/tmp/b.png', 2, 0.5)).toBeNull();
    expect(await nativeFfmpegCheck()).toBeNull();
  });

  it('invokes native Rust Tauri commands when running on Desktop', async () => {
    const invoke = vi.fn().mockResolvedValue({
      bytes: 8,
      sha256: 'abc',
      sha512: 'def',
      blake3: '123',
      elapsed_ms: 1
    });
    (window as unknown as { __TAURI_INTERNALS__?: { invoke: typeof invoke } }).__TAURI_INTERNALS__ = {
      invoke
    };

    expect(hasNativeRustEngine()).toBe(true);
    const res = await nativeHashFile('/tmp/sample.bin');
    expect(invoke).toHaveBeenCalledWith('native_hash_file', { path: '/tmp/sample.bin' });
    expect(res?.bytes).toBe(8);
  });
});
