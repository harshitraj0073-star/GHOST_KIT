type WorkerRequest =
  | {
      type: 'remove-background';
      id: number;
      rgba: Uint8ClampedArray;
      width: number;
      height: number;
      sensitivity?: number;
    }
  | {
      type: 'super-res';
      id: number;
      rgba: Uint8ClampedArray;
      width: number;
      height: number;
      scale: 2 | 4;
      deblur: number; // 0..100
    }
  | {
      type: 'cancel';
      id: number;
    };

const workerSelf = self as unknown as {
  postMessage: (message: unknown, transfer?: Transferable[]) => void;
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
};

const cancelledIds = new Set<number>();

function clampByte(v: number): number {
  if (v <= 0) return 0;
  if (v >= 255) return 255;
  return v | 0;
}

function sinc(x: number): number {
  if (x === 0) return 1;
  const px = Math.PI * x;
  return Math.sin(px) / px;
}

function lanczos3(x: number): number {
  const ax = Math.abs(x);
  if (ax >= 3) return 0;
  return sinc(x) * sinc(x / 3);
}

function runRemoveBackground(
  id: number,
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  sensitivity = 50,
): void {
  const total = width * height;
  const mask = new Uint8Array(total);
  if (width <= 0 || height <= 0) {
    workerSelf.postMessage({ type: 'bg-result', id, mask, width, height }, [mask.buffer]);
    return;
  }

  // Sample border pixels (top, bottom, left, right)
  const borderSamples: number[] = [];
  const stepX = Math.max(1, Math.floor(width / 64));
  const stepY = Math.max(1, Math.floor(height / 64));

  for (let x = 0; x < width; x += stepX) {
    const topIdx = x * 4;
    borderSamples.push(rgba[topIdx], rgba[topIdx + 1], rgba[topIdx + 2]);
    const botIdx = ((height - 1) * width + x) * 4;
    borderSamples.push(rgba[botIdx], rgba[botIdx + 1], rgba[botIdx + 2]);
  }
  for (let y = 0; y < height; y += stepY) {
    const leftIdx = (y * width) * 4;
    borderSamples.push(rgba[leftIdx], rgba[leftIdx + 1], rgba[leftIdx + 2]);
    const rightIdx = (y * width + (width - 1)) * 4;
    borderSamples.push(rgba[rightIdx], rgba[rightIdx + 1], rgba[rightIdx + 2]);
  }

  // Compute mean border color
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  const sampleCount = Math.max(1, borderSamples.length / 3);
  for (let i = 0; i < borderSamples.length; i += 3) {
    sumR += borderSamples[i];
    sumG += borderSamples[i + 1];
    sumB += borderSamples[i + 2];
  }
  const bgR = sumR / sampleCount;
  const bgG = sumG / sampleCount;
  const bgB = sumB / sampleCount;

  // Threshold tuned by sensitivity (0..100)
  const lowThresh = 22 + (100 - sensitivity) * 0.25;
  const highThresh = 62 + (100 - sensitivity) * 0.45;
  const range = Math.max(1, highThresh - lowThresh);

  const halfW = width * 0.5;
  const halfH = height * 0.5;

  for (let y = 0; y < height; y++) {
    if (cancelledIds.has(id)) return;
    const ny = (y - halfH) / Math.max(1, halfH);
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const p = idx * 4;
      const dr = rgba[p] - bgR;
      const dg = rgba[p + 1] - bgG;
      const db = rgba[p + 2] - bgB;
      const colorDist = Math.sqrt(dr * dr + dg * dg + db * db);

      // Gentle center saliency prior
      const nx = (x - halfW) / Math.max(1, halfW);
      const centerDist = Math.sqrt(nx * nx + ny * ny);
      const centerBoost = Math.max(0, 1 - centerDist * 0.75) * 18;

      const score = colorDist + centerBoost;
      if (score <= lowThresh) {
        mask[idx] = 0;
      } else if (score >= highThresh) {
        mask[idx] = 255;
      } else {
        mask[idx] = clampByte(Math.round(((score - lowThresh) / range) * 255));
      }
    }
  }

  // Edge-aware 3x3 smoothing pass to clean isolated speckles
  const smoothed = new Uint8Array(total);
  smoothed.set(mask);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      const p = idx * 4;
      const cR = rgba[p];
      const cG = rgba[p + 1];
      const cB = rgba[p + 2];

      let weightSum = 0;
      let valSum = 0;
      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const nIdx = (y + ky) * width + (x + kx);
          const np = nIdx * 4;
          const diff =
            Math.abs(rgba[np] - cR) +
            Math.abs(rgba[np + 1] - cG) +
            Math.abs(rgba[np + 2] - cB);
          const w = Math.exp(-diff / 45);
          weightSum += w;
          valSum += mask[nIdx] * w;
        }
      }
      smoothed[idx] = clampByte(Math.round(valSum / Math.max(0.0001, weightSum)));
    }
  }

  workerSelf.postMessage(
    { type: 'bg-result', id, mask: smoothed, width, height },
    [smoothed.buffer],
  );
}

function runSuperRes(
  id: number,
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  scale: 2 | 4,
  deblur: number,
): void {
  const outW = width * scale;
  const outH = height * scale;
  const out = new Uint8ClampedArray(outW * outH * 4);

  const tileSize = 512;
  const tilesX = Math.ceil(outW / tileSize);
  const tilesY = Math.ceil(outH / tileSize);
  const totalTiles = Math.max(1, tilesX * tilesY);
  let completedTiles = 0;

  const deblurAmt = (deblur / 100) * 0.9;

  for (let ty = 0; ty < tilesY; ty++) {
    for (let tx = 0; tx < tilesX; tx++) {
      if (cancelledIds.has(id)) {
        self.postMessage({ type: 'cancelled', id });
        return;
      }

      const xStart = tx * tileSize;
      const yStart = ty * tileSize;
      const xEnd = Math.min(outW, xStart + tileSize);
      const yEnd = Math.min(outH, yStart + tileSize);

      // Lanczos3 resampling for this tile
      for (let oy = yStart; oy < yEnd; oy++) {
        const sy = (oy + 0.5) / scale - 0.5;
        const iy0 = Math.floor(sy);
        for (let ox = xStart; ox < xEnd; ox++) {
          const sx = (ox + 0.5) / scale - 0.5;
          const ix0 = Math.floor(sx);

          let rAcc = 0;
          let gAcc = 0;
          let bAcc = 0;
          let aAcc = 0;
          let wAcc = 0;

          for (let ky = -2; ky <= 3; ky++) {
            const py = Math.max(0, Math.min(height - 1, iy0 + ky));
            const wy = lanczos3(sy - (iy0 + ky));
            if (wy === 0) continue;

            for (let kx = -2; kx <= 3; kx++) {
              const px = Math.max(0, Math.min(width - 1, ix0 + kx));
              const w = wy * lanczos3(sx - (ix0 + kx));
              if (w === 0) continue;

              const srcIdx = (py * width + px) * 4;
              rAcc += rgba[srcIdx] * w;
              gAcc += rgba[srcIdx + 1] * w;
              bAcc += rgba[srcIdx + 2] * w;
              aAcc += rgba[srcIdx + 3] * w;
              wAcc += w;
            }
          }

          const dstIdx = (oy * outW + ox) * 4;
          const invW = wAcc !== 0 ? 1 / wAcc : 1;
          out[dstIdx] = clampByte(Math.round(rAcc * invW));
          out[dstIdx + 1] = clampByte(Math.round(gAcc * invW));
          out[dstIdx + 2] = clampByte(Math.round(bAcc * invW));
          out[dstIdx + 3] = clampByte(Math.round(aAcc * invW));
        }
      }

      completedTiles++;
      const percent = Math.round((completedTiles / totalTiles) * (deblurAmt > 0 ? 85 : 100));
      self.postMessage({ type: 'progress', id, percent });
    }
  }

  // Optional unsharp/deblurring pass
  if (deblurAmt > 0 && outW >= 3 && outH >= 3) {
    if (cancelledIds.has(id)) {
      self.postMessage({ type: 'cancelled', id });
      return;
    }
    const copy = new Uint8ClampedArray(out);
    for (let y = 1; y < outH - 1; y++) {
      for (let x = 1; x < outW - 1; x++) {
        const idx = (y * outW + x) * 4;
        const top = idx - outW * 4;
        const bot = idx + outW * 4;
        const left = idx - 4;
        const right = idx + 4;
        for (let c = 0; c < 3; c++) {
          const blur =
            (copy[idx + c] * 4 +
              copy[top + c] +
              copy[bot + c] +
              copy[left + c] +
              copy[right + c]) *
            0.125;
          out[idx + c] = clampByte(Math.round(copy[idx + c] + (copy[idx + c] - blur) * deblurAmt));
        }
      }
    }
    self.postMessage({ type: 'progress', id, percent: 100 });
  }

  workerSelf.postMessage(
    { type: 'super-res-result', id, rgba: out, width: outW, height: outH },
    [out.buffer],
  );
}

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;
  if (msg.type === 'cancel') {
    cancelledIds.add(msg.id);
    return;
  }
  if (msg.type === 'remove-background') {
    cancelledIds.delete(msg.id);
    runRemoveBackground(msg.id, msg.rgba, msg.width, msg.height, msg.sensitivity);
    return;
  }
  if (msg.type === 'super-res') {
    cancelledIds.delete(msg.id);
    runSuperRes(msg.id, msg.rgba, msg.width, msg.height, msg.scale, msg.deblur);
  }
};
