/**
 * Lightweight main-thread yielder & worker pool helper for heavy offline tools.
 */

export function yieldToMain(): Promise<void> {
  const sched = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
  if (typeof sched?.yield === 'function') {
    return sched.yield();
  }
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => resolve();
    channel.port2.postMessage(null);
  });
}

export async function runChunked<T, R>(
  items: T[],
  fn: (item: T, index: number) => R | Promise<R>,
  onProgress?: (done: number, total: number) => void,
  signal?: AbortSignal
): Promise<R[]> {
  const results: R[] = [];
  let lastYield = performance.now();
  let lastProgress = 0;

  for (let i = 0; i < items.length; i++) {
    if (signal?.aborted) {
      throw new DOMException('Operation cancelled', 'AbortError');
    }
    results.push(await fn(items[i], i));
    const now = performance.now();
    if (onProgress && (now - lastProgress >= 100 || i === items.length - 1)) {
      lastProgress = now;
      onProgress(i + 1, items.length);
    }
    if (now - lastYield >= 8) {
      await yieldToMain();
      lastYield = performance.now();
    }
  }
  return results;
}

export function getRecommendedWorkerCount(): number {
  const cores = typeof navigator !== 'undefined' ? (navigator.hardwareConcurrency ?? 4) : 4;
  return Math.max(1, Math.min(cores - 1, 3));
}
