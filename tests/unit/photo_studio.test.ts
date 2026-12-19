import { describe, expect, it } from 'vitest';
import {
  applyMaskFeather,
  applyPhotoAdjustments,
  computeAutoEnhance,
  DEFAULT_PHOTO_ADJUSTMENTS,
  getPresetAdjustments,
  paintMaskBrush,
  PHOTO_PRESETS,
} from '../../src/engines/photo-studio';

describe('photo-studio engine', () => {
  it('returns identity output for default adjustments', () => {
    const rgba = new Uint8ClampedArray([
      100, 120, 140, 255,
      50, 80, 110, 200,
    ]);
    const out = applyPhotoAdjustments(rgba, 2, 1, DEFAULT_PHOTO_ADJUSTMENTS);
    expect(Array.from(out)).toEqual(Array.from(rgba));
  });

  it('applies brightness, saturation (-100 B&W), and preserves alpha', () => {
    const rgba = new Uint8ClampedArray([
      200, 100, 50, 180,
      40, 80, 120, 255,
    ]);
    const bw = applyPhotoAdjustments(rgba, 2, 1, {
      ...DEFAULT_PHOTO_ADJUSTMENTS,
      saturation: -100,
      brightness: 25,
    });
    expect(bw[0]).toBe(bw[1]);
    expect(bw[1]).toBe(bw[2]);
    expect(bw[3]).toBe(180);
    expect(bw[4]).toBe(bw[5]);
    expect(bw[5]).toBe(bw[6]);
    expect(bw[7]).toBe(255);
  });

  it('computes auto-enhance adjustments for dark low-contrast image', () => {
    const width = 4;
    const height = 4;
    const rgba = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < width * height; i++) {
      rgba[i * 4] = 30;
      rgba[i * 4 + 1] = 30;
      rgba[i * 4 + 2] = 30;
      rgba[i * 4 + 3] = 255;
    }
    const adj = computeAutoEnhance(rgba, width, height);
    expect(adj.brightness).toBeGreaterThan(0);
    expect(adj.contrast).toBeGreaterThan(0);
  });

  it('provides all 5 presets with expected characteristics', () => {
    expect(PHOTO_PRESETS['film-bw'].saturation).toBe(-100);
    expect(PHOTO_PRESETS['hdr-scape'].shadows).toBeGreaterThan(0);
    expect(PHOTO_PRESETS['hdr-scape'].highlights).toBeLessThan(0);
    expect(PHOTO_PRESETS['color-pop'].saturation).toBeGreaterThan(30);
    expect(PHOTO_PRESETS['portrait-polish'].warmth).toBeGreaterThan(0);

    const auto = getPresetAdjustments('auto-enhance');
    expect(auto.contrast).toBeGreaterThan(0);
  });

  it('feathers a binary mask smoothly', () => {
    const mask = new Uint8Array(25);
    mask[12] = 255; // center of 5x5
    const feathered = applyMaskFeather(mask, 5, 5, 1);
    expect(feathered[12]).toBeLessThan(255);
    expect(feathered[12]).toBeGreaterThan(0);
    expect(feathered[11]).toBeGreaterThan(0);
  });

  it('paints and erases with paintMaskBrush', () => {
    const mask = new Uint8Array(100);
    paintMaskBrush(mask, 10, 10, 5, 5, 2, false);
    expect(mask[5 * 10 + 5]).toBe(255);

    paintMaskBrush(mask, 10, 10, 5, 5, 2, true);
    expect(mask[5 * 10 + 5]).toBe(0);
  });
});
