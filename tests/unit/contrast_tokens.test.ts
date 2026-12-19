import { describe, expect, it } from 'vitest';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(hex1: string, hex2: string): number {
  const l1 = luminance(hex1);
  const l2 = luminance(hex2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

describe('Phase 7.3: WCAG AA Contrast Tokens', () => {
  it('meets >= 4.5:1 text contrast in Light and Dark themes', () => {
    // Light theme
    expect(contrastRatio('#0f172a', '#eef2f7')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#0f172a', '#ffffff')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#475569', '#ffffff')).toBeGreaterThanOrEqual(4.5);
    // Dark theme
    expect(contrastRatio('#f4f6ff', '#06070d')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#f4f6ff', '#12152a')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#a9b0d0', '#12152a')).toBeGreaterThanOrEqual(4.5);
  });
});
