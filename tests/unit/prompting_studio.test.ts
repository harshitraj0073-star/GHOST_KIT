import { beforeEach, describe, expect, it } from 'vitest';
import {
  PROMPT_TEMPLATES,
  PROMPT_TEMPLATES_STORAGE_KEY,
  deleteCustomTemplate,
  estimateTokens,
  getTemplateById,
  loadSavedTemplates,
  renderAgentPrompt,
  saveCustomTemplate,
  scoreCompleteness,
  structureRoughNotes,
  toggleFavoriteTemplate
} from '../../src/engines/prompting-studio';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    }
  };
}

describe('prompting-studio engine', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true
    });
  });

  it('provides all 7 built-in templates', () => {
    expect(PROMPT_TEMPLATES).toHaveLength(7);
    const ids = PROMPT_TEMPLATES.map((t) => t.id);
    expect(ids).toEqual([
      'coding-agent',
      'research',
      'ui-ux',
      'debugging',
      'system-design',
      'data-analysis',
      'writing'
    ]);
  });

  it('structures rough notes into fields and flags missing signals', () => {
    const raw = [
      'Goal: Build a CSV parser in TypeScript',
      'Context: Node 20 and Vitest',
      'Avoid external dependencies',
      '1. Parse header row',
      '2. Parse quoted cells',
      'Output: Typed array of records'
    ].join('\n');

    const { fields, missingSignals } = structureRoughNotes(raw, 'coding-agent');
    expect(fields.goal).toContain('Build a CSV parser in TypeScript');
    expect(fields.context).toContain('Node 20 and Vitest');
    expect(fields.constraints).toContain('Avoid external dependencies');
    expect(fields.steps).toContain('1. Parse header row');
    expect(fields.outputFormat).toContain('Typed array of records');
    expect(missingSignals).toEqual(['No acceptance criteria defined']);
  });

  it('flags all missing signals when rough notes are empty', () => {
    const { missingSignals } = structureRoughNotes('   ', 'research');
    expect(missingSignals.length).toBe(6);
  });

  it('renders clean Markdown prompt omitting empty sections', () => {
    const md = renderAgentPrompt({
      role: 'Senior Engineer',
      context: '',
      goal: 'Ship feature X',
      constraints: '- No breaking changes',
      steps: '',
      outputFormat: 'PR diff',
      acceptanceChecklist: ''
    });

    expect(md).toContain('## Role\nSenior Engineer');
    expect(md).toContain('## Goal\nShip feature X');
    expect(md).toContain('## Constraints\n- No breaking changes');
    expect(md).toContain('## Output Format\nPR diff');
    expect(md).not.toContain('## Context');
    expect(md).not.toContain('## Steps');
  });

  it('estimates tokens and scores completeness', () => {
    expect(estimateTokens('')).toBe(0);
    expect(estimateTokens('12345678')).toBe(2);

    const full = getTemplateById('coding-agent').fields;
    expect(scoreCompleteness(full)).toBe(100);

    const empty = {
      role: '',
      context: '',
      goal: '',
      constraints: '',
      steps: '',
      outputFormat: '',
      acceptanceChecklist: ''
    };
    expect(scoreCompleteness(empty)).toBe(0);
  });

  it('persists, favorites, and deletes custom templates in localStorage', () => {
    expect(loadSavedTemplates()).toEqual([]);

    const fields = getTemplateById('debugging').fields;
    const afterSave = saveCustomTemplate({
      id: 'custom-1',
      name: 'My Debug Prompt',
      baseTemplateId: 'debugging',
      fields
    });

    expect(afterSave).toHaveLength(1);
    expect(afterSave[0].name).toBe('My Debug Prompt');
    expect(afterSave[0].favorite).toBe(false);
    expect(globalThis.localStorage.getItem(PROMPT_TEMPLATES_STORAGE_KEY)).toBeTruthy();

    const afterFav = toggleFavoriteTemplate('custom-1');
    expect(afterFav[0].favorite).toBe(true);

    const afterDelete = deleteCustomTemplate('custom-1');
    expect(afterDelete).toHaveLength(0);
  });
});
