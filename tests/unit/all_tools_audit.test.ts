import { describe, expect, it } from 'vitest';
import { ensureAllBatchesRegistered, getAllTools } from '../../src/tools/registry';

describe('Phase 8: All 550+ Tools Registry & Module Load Audit', () => {
  it('registers 550+ tools and resolves every lazy tool module without throwing', async () => {
    await ensureAllBatchesRegistered();
    const tools = getAllTools();
    expect(tools.length).toBeGreaterThanOrEqual(550);

    const failures: string[] = [];
    for (const tool of tools) {
      try {
        const mod = await tool.load();
        if (!mod || typeof mod.default !== 'function') {
          failures.push(`${tool.slug}: missing default export component`);
        }
      } catch (err) {
        failures.push(`${tool.slug}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
    expect(failures).toEqual([]);
  }, 60_000);
});
