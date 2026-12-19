export type PhotoPresetId =
  | 'auto-enhance'
  | 'hdr-scape'
  | 'portrait-polish'
  | 'color-pop'
  | 'film-bw';

export interface PhotoAdjustments {
  brightness: number; // -100 .. 100
  contrast: number; // -100 .. 100
  saturation: number; // -100 .. 100
  warmth: number; // -100 .. 100
  highlights: number; // -100 .. 100
  shadows: number; // -100 .. 100
  sharpness: number; // 0 .. 100
  vignette: number; // 0 .. 100
}

export const DEFAULT_PHOTO_ADJUSTMENTS: PhotoAdjustments = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  warmth: 0,
  highlights: 0,
  shadows: 0,
  sharpness: 0,
  vignette: 0,
};

export const PHOTO_PRESETS: Record<Exclude<PhotoPresetId, 'auto-enhance'>, PhotoAdjustments> = {
  'hdr-scape': {
    brightness: 4,
    contrast: 26,
    saturation: 18,
    warmth: 6,
    highlights: -28,
    shadows: 34,
    sharpness: 32,
    vignette: 18,
  },
  'portrait-polish': {
    brightness: 8,
    contrast: 10,
    saturation: 6,
    warmth: 12,
    highlights: -12,
    shadows: 18,
    sharpness: 14,
    vignette: 22,
  },
  'color-pop': {
    brightness: 4,
    contrast: 20,
    saturation: 42,
    warmth: 4,
    highlights: -8,
    shadows: 10,
    sharpness: 20,
    vignette: 10,
  },
  'film-bw': {
    brightness: 2,
    contrast: 28,
    saturation: -100,
    warmth: 0,
    highlights: -14,
    shadows: 16,
    sharpness: 24,
    vignette: 30,
  },
};

function clampByte(v: number): number {
  if (v <= 0) return 0;
  if (v >= 255) return 255;
  return v | 0;
}

function clampRange(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function getPresetAdjustments(
  preset: PhotoPresetId,
  rgba?: Uint8ClampedArray,
  width?: number,
  height?: number,
): PhotoAdjustments {
  if (preset === 'auto-enhance') {
    if (rgba && width && height) {
      return computeAutoEnhance(rgba, width, height);
    }
    return {
      brightness: 8,
      contrast: 18,
      saturation: 14,
      warmth: 4,
      highlights: -12,
      shadows: 16,
      sharpness: 16,
      vignette: 0,
    };
  }
  return { ...PHOTO_PRESETS[preset] };
}

export function computeAutoEnhance(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): PhotoAdjustments {
  const totalPixels = Math.max(1, width * height);
  const step = Math.max(1, Math.floor(totalPixels / 12000));
  const hist = new Uint32Array(256);
  let sampled = 0;
  let sumLuma = 0;
  let sumSat = 0;

  for (let i = 0; i < totalPixels; i += step) {
    const idx = i * 4;
    const r = rgba[idx];
    const g = rgba[idx + 1];
    const b = rgba[idx + 2];
    const luma = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    hist[luma]++;
    sumLuma += luma;

    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    sumSat += maxC > 0 ? (maxC - minC) / maxC : 0;
    sampled++;
  }

  const meanLuma = sumLuma / Math.max(1, sampled);
  const meanSat = sumSat / Math.max(1, sampled);

  let p5 = 0;
  let p95 = 255;
  let acc = 0;
  const target5 = sampled * 0.05;
  const target95 = sampled * 0.95;

  for (let i = 0; i < 256; i++) {
    acc += hist[i];
    if (acc >= target5 && p5 === 0) p5 = i;
    if (acc >= target95) {
      p95 = i;
      break;
    }
  }

  const dynamicRange = Math.max(1, p95 - p5);
  const brightness = Math.round(clampRange((128 - meanLuma) * 0.45, -35, 35));
  const contrast = Math.round(clampRange((210 - dynamicRange) * 0.25, -10, 35));
  const saturation = Math.round(clampRange((0.36 - meanSat) * 80, -10, 30));
  const shadows = p5 < 25 ? Math.round(clampRange((25 - p5) * 0.9, 0, 28)) : 0;
  const highlights = p95 > 235 ? Math.round(clampRange((235 - p95) * 1.1, -28, 0)) : 0;

  return {
    brightness,
    contrast,
    saturation,
    warmth: 2,
    highlights,
    shadows,
    sharpness: 14,
    vignette: 0,
  };
}

export function applyPhotoAdjustments(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  adj: PhotoAdjustments,
): Uint8ClampedArray {
  const len = width * height * 4;
  const out = new Uint8ClampedArray(len);

  const brightOffset = (adj.brightness / 100) * 80;
  const contrastFactor =
    adj.contrast >= 0
      ? 1 + (adj.contrast / 100) * 1.2
      : 1 + (adj.contrast / 100) * 0.75;
  const satFactor = 1 + adj.saturation / 100;
  const warmthShift = (adj.warmth / 100) * 32;
  const highlightsAmt = adj.highlights / 100;
  const shadowsAmt = adj.shadows / 100;
  const vignetteAmt = clampRange(adj.vignette / 100, 0, 1);

  const halfW = width * 0.5;
  const halfH = height * 0.5;
  const maxDistSq = Math.max(1, halfW * halfW + halfH * halfH);

  for (let y = 0; y < height; y++) {
    const dy = y - halfH;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      let r = rgba[i];
      let g = rgba[i + 1];
      let b = rgba[i + 2];
      const a = rgba[i + 3];

      // Brightness & Contrast
      r = (r - 128) * contrastFactor + 128 + brightOffset;
      g = (g - 128) * contrastFactor + 128 + brightOffset;
      b = (b - 128) * contrastFactor + 128 + brightOffset;

      // Warmth
      if (warmthShift !== 0) {
        r += warmthShift;
        b -= warmthShift;
      }

      // Highlights & Shadows
      const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      if (shadowsAmt !== 0 && luma < 0.5) {
        const w = (1 - luma * 2) * (1 - luma * 2);
        const delta = shadowsAmt * 65 * w;
        r += delta;
        g += delta;
        b += delta;
      }
      if (highlightsAmt !== 0 && luma > 0.5) {
        const w = ((luma - 0.5) * 2) * ((luma - 0.5) * 2);
        const delta = highlightsAmt * 65 * w;
        r += delta;
        g += delta;
        b += delta;
      }

      // Saturation
      if (satFactor !== 1) {
        const gray = 0.299 * r + 0.587 * g + 0.114 * b;
        r = gray + (r - gray) * satFactor;
        g = gray + (g - gray) * satFactor;
        b = gray + (b - gray) * satFactor;
      }

      // Vignette
      if (vignetteAmt > 0) {
        const dx = x - halfW;
        const normDist = (dx * dx + dy * dy) / maxDistSq;
        const falloff = 1 - vignetteAmt * 0.72 * normDist;
        r *= falloff;
        g *= falloff;
        b *= falloff;
      }

      out[i] = clampByte(r);
      out[i + 1] = clampByte(g);
      out[i + 2] = clampByte(b);
      out[i + 3] = a;
    }
  }

  // Sharpness (3x3 unsharp mask)
  if (adj.sharpness > 0 && width >= 3 && height >= 3) {
    const amount = (adj.sharpness / 100) * 1.1;
    const src = new Uint8ClampedArray(out);
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = (y * width + x) * 4;
        const top = idx - width * 4;
        const bot = idx + width * 4;
        const left = idx - 4;
        const right = idx + 4;

        for (let c = 0; c < 3; c++) {
          const blur =
            (src[idx + c] * 4 +
              src[top + c] +
              src[bot + c] +
              src[left + c] +
              src[right + c]) *
            0.125;
          const sharpened = src[idx + c] + (src[idx + c] - blur) * amount;
          out[idx + c] = clampByte(sharpened);
        }
      }
    }
  }

  return out;
}

export function applyMaskFeather(
  mask: Uint8Array,
  width: number,
  height: number,
  radius: number,
): Uint8Array {
  const r = Math.max(0, Math.round(radius));
  if (r === 0 || width <= 0 || height <= 0) {
    return new Uint8Array(mask);
  }

  const temp = new Float32Array(width * height);
  const out = new Uint8Array(width * height);

  // Horizontal box blur
  for (let y = 0; y < height; y++) {
    const rowOffset = y * width;
    for (let x = 0; x < width; x++) {
      let sum = 0;
      let count = 0;
      const x0 = Math.max(0, x - r);
      const x1 = Math.min(width - 1, x + r);
      for (let kx = x0; kx <= x1; kx++) {
        sum += mask[rowOffset + kx];
        count++;
      }
      temp[rowOffset + x] = sum / count;
    }
  }

  // Vertical box blur
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - r);
    const y1 = Math.min(height - 1, y + r);
    const count = y1 - y0 + 1;
    for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let ky = y0; ky <= y1; ky++) {
        sum += temp[ky * width + x];
      }
      out[y * width + x] = clampByte(Math.round(sum / count));
    }
  }

  return out;
}

export function paintMaskBrush(
  mask: Uint8Array,
  width: number,
  height: number,
  cx: number,
  cy: number,
  radius: number,
  erase: boolean,
): void {
  const r = Math.max(1, radius);
  const rSq = r * r;
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(width - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(height - 1, Math.ceil(cy + r));
  const target = erase ? 0 : 255;

  for (let y = y0; y <= y1; y++) {
    const dy = y - cy;
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const dSq = dx * dx + dy * dy;
      if (dSq > rSq) continue;

      const distRatio = Math.sqrt(dSq) / r;
      const strength = distRatio < 0.65 ? 1 : Math.max(0, 1 - (distRatio - 0.65) / 0.35);
      const idx = y * width + x;
      mask[idx] = clampByte(Math.round(mask[idx] * (1 - strength) + target * strength));
    }
  }
}
