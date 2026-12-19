export type PromptTemplateId =
  | 'coding-agent'
  | 'research'
  | 'ui-ux'
  | 'debugging'
  | 'system-design'
  | 'data-analysis'
  | 'writing';

export interface PromptFields {
  role: string;
  context: string;
  goal: string;
  constraints: string;
  steps: string;
  outputFormat: string;
  acceptanceChecklist: string;
}

export interface PromptTemplate {
  id: PromptTemplateId;
  label: string;
  description: string;
  fields: PromptFields;
}

export interface SavedPromptTemplate {
  id: string;
  name: string;
  baseTemplateId: PromptTemplateId;
  fields: PromptFields;
  favorite: boolean;
  updatedAt: number;
}

export const PROMPT_TEMPLATES_STORAGE_KEY = 'jk_prompt_templates';

export const PROMPT_TEMPLATES: readonly PromptTemplate[] = [
  {
    id: 'coding-agent',
    label: 'Coding Agent',
    description: 'Scoped implementation task with constraints, steps, and verification.',
    fields: {
      role: 'Senior software engineer working in an existing production codebase.',
      context: 'Repository uses TypeScript with strict type-checking and unit tests.',
      goal: 'Implement the requested feature cleanly without breaking existing behavior.',
      constraints: '- Keep changes minimal and localized.\n- Do not add external dependencies.\n- Preserve existing public APIs.',
      steps: '1. Inspect relevant files and types.\n2. Implement the core logic.\n3. Add unit tests.\n4. Run typecheck and tests.',
      outputFormat: 'Unified diff or exact file edits, plus verification command results.',
      acceptanceChecklist: '- TypeScript compiles with zero errors\n- All unit tests pass\n- Edge cases handled'
    }
  },
  {
    id: 'research',
    label: 'Research & Synthesis',
    description: 'Structured investigation with sources, trade-offs, and recommendations.',
    fields: {
      role: 'Principal technical researcher and analyst.',
      context: 'Evaluating options to inform an engineering or product decision.',
      goal: 'Compare approaches objectively and recommend the best path forward.',
      constraints: '- Cite concrete evidence or trade-offs.\n- Separate facts from assumptions.\n- Keep summary concise.',
      steps: '1. Define evaluation criteria.\n2. Analyze each option against criteria.\n3. Highlight risks and unknowns.\n4. Provide a clear recommendation.',
      outputFormat: 'Executive summary, comparison table, and recommended next steps.',
      acceptanceChecklist: '- Criteria clearly stated\n- Pros and cons balanced\n- Actionable recommendation included'
    }
  },
  {
    id: 'ui-ux',
    label: 'UI / UX Design',
    description: 'Component or flow specification with accessibility and responsive states.',
    fields: {
      role: 'Senior product designer and frontend engineer.',
      context: 'Design system uses CSS variables, responsive layouts, and keyboard-accessible controls.',
      goal: 'Design an intuitive, accessible interface for the target user workflow.',
      constraints: '- WCAG AA contrast and keyboard navigation.\n- Mobile and desktop responsive.\n- Minimal visual clutter.',
      steps: '1. Outline information hierarchy.\n2. Define interactive states (empty, loading, error, success).\n3. Specify layout and microcopy.',
      outputFormat: 'Component structure, state matrix, and interaction notes.',
      acceptanceChecklist: '- All states covered\n- Keyboard & screen-reader friendly\n- Responsive behavior defined'
    }
  },
  {
    id: 'debugging',
    label: 'Debugging & Root Cause',
    description: 'Systematic bug triage, reproduction, root-cause isolation, and fix.',
    fields: {
      role: 'Staff debugging specialist.',
      context: 'An intermittent or reproducible defect has been observed in the system.',
      goal: 'Identify the root cause and apply the narrowest possible fix with a regression test.',
      constraints: '- Do not mask symptoms with broad try/catch.\n- Verify reproduction before and after fix.',
      steps: '1. Reproduce the failure.\n2. Isolate the failing component or state transition.\n3. Patch the root cause.\n4. Add a regression test.',
      outputFormat: 'Root cause explanation, minimal patch, and test output.',
      acceptanceChecklist: '- Failure reproduced\n- Root cause explained\n- Regression test passes'
    }
  },
  {
    id: 'system-design',
    label: 'System Design',
    description: 'Architecture blueprint covering data flow, scaling, and failure modes.',
    fields: {
      role: 'Principal systems architect.',
      context: 'Designing a reliable, maintainable service or client-side architecture.',
      goal: 'Produce a clear architecture proposal with boundaries, data models, and failure handling.',
      constraints: '- Prioritize simplicity and operational clarity.\n- Call out bottlenecks and single points of failure.',
      steps: '1. Clarify functional and non-functional requirements.\n2. Define components and data flow.\n3. Address scaling, security, and observability.',
      outputFormat: 'Architecture overview, component diagram (Mermaid/ASCII), and trade-off notes.',
      acceptanceChecklist: '- Requirements addressed\n- Failure modes documented\n- Trade-offs explicit'
    }
  },
  {
    id: 'data-analysis',
    label: 'Data Analysis',
    description: 'Dataset exploration, metrics definition, and insight extraction.',
    fields: {
      role: 'Senior data analyst.',
      context: 'Raw structured or semi-structured data requiring actionable insights.',
      goal: 'Clean, analyze, and summarize key patterns, anomalies, and metrics.',
      constraints: '- State sample size and data caveats.\n- Avoid causal claims without evidence.',
      steps: '1. Inspect schema and missing values.\n2. Compute summary statistics.\n3. Segment key cohorts.\n4. Summarize findings.',
      outputFormat: 'Key findings, summary tables, and caveats.',
      acceptanceChecklist: '- Data quality checked\n- Metrics clearly defined\n- Caveats noted'
    }
  },
  {
    id: 'writing',
    label: 'Technical Writing',
    description: 'Clear documentation, RFCs, or release notes tailored to the audience.',
    fields: {
      role: 'Staff technical writer.',
      context: 'Documentation aimed at engineers or end users.',
      goal: 'Write clear, scannable, accurate prose with concrete examples.',
      constraints: '- Active voice, concise sentences.\n- No filler or vague claims.',
      steps: '1. Identify target audience and prerequisites.\n2. Structure with clear headings.\n3. Add copy-pasteable examples.',
      outputFormat: 'Structured Markdown document ready to publish.',
      acceptanceChecklist: '- Audience-appropriate tone\n- Examples verified\n- Scannable headings'
    }
  }
];

export function getTemplateById(id: PromptTemplateId): PromptTemplate {
  return PROMPT_TEMPLATES.find((t) => t.id === id) ?? PROMPT_TEMPLATES[0];
}

const CONSTRAINT_RE = /^(?:constraint|rule|avoid|never|must not|don't|do not|without|limit|no\s+)/i;
const STEP_RE = /^(?:\d+[.)]\s*|[-*]\s*(?:step|first|then|next|finally)\b|step\s*\d+:)/i;
const CONTEXT_RE = /^(?:context|stack|tech|using|built with|env|environment|repo|framework|language)[:\s]/i;
const OUTPUT_RE = /^(?:output|deliverable|format|return|produce|export)[:\s]/i;
const ROLE_RE = /^(?:role|act as|you are|persona)[:\s]/i;
const CHECKLIST_RE = /^(?:accept|acceptance|verify|check|test|done when|criteria)[:\s]/i;
const GOAL_RE = /^(?:goal|objective|task|build|create|implement|fix|design|analyze|write|research)[:\s]/i;

export function structureRoughNotes(
  rawText: string,
  templateId: PromptTemplateId
): { fields: PromptFields; missingSignals: string[] } {
  const template = getTemplateById(templateId);
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const buckets: Record<keyof PromptFields, string[]> = {
    role: [],
    context: [],
    goal: [],
    constraints: [],
    steps: [],
    outputFormat: [],
    acceptanceChecklist: []
  };

  for (const line of lines) {
    const clean = line.replace(/^[-*•]\s*/, '').trim();
    if (!clean) continue;

    if (ROLE_RE.test(clean)) {
      buckets.role.push(clean.replace(ROLE_RE, '').trim() || clean);
    } else if (CONSTRAINT_RE.test(clean)) {
      buckets.constraints.push(`- ${clean}`);
    } else if (STEP_RE.test(line)) {
      buckets.steps.push(line);
    } else if (CONTEXT_RE.test(clean)) {
      buckets.context.push(clean.replace(CONTEXT_RE, '').trim() || clean);
    } else if (OUTPUT_RE.test(clean)) {
      buckets.outputFormat.push(clean.replace(OUTPUT_RE, '').trim() || clean);
    } else if (CHECKLIST_RE.test(clean)) {
      buckets.acceptanceChecklist.push(`- ${clean.replace(CHECKLIST_RE, '').trim() || clean}`);
    } else if (GOAL_RE.test(clean) || buckets.goal.length === 0) {
      buckets.goal.push(clean.replace(/^goal[:\s]+/i, '').trim() || clean);
    } else {
      buckets.context.push(clean);
    }
  }

  const missingSignals: string[] = [];
  if (buckets.goal.length === 0) missingSignals.push('No explicit goal detected');
  if (buckets.context.length === 0) missingSignals.push('No context or tech stack mentioned');
  if (buckets.constraints.length === 0) missingSignals.push('No constraints or boundaries specified');
  if (buckets.steps.length === 0) missingSignals.push('No step-by-step plan provided');
  if (buckets.outputFormat.length === 0) missingSignals.push('No output format or deliverables specified');
  if (buckets.acceptanceChecklist.length === 0) missingSignals.push('No acceptance criteria defined');

  const fields: PromptFields = {
    role: buckets.role.join('\n') || template.fields.role,
    context: buckets.context.join('\n') || template.fields.context,
    goal: buckets.goal.join('\n') || template.fields.goal,
    constraints: buckets.constraints.join('\n') || template.fields.constraints,
    steps: buckets.steps.join('\n') || template.fields.steps,
    outputFormat: buckets.outputFormat.join('\n') || template.fields.outputFormat,
    acceptanceChecklist: buckets.acceptanceChecklist.join('\n') || template.fields.acceptanceChecklist
  };

  return { fields, missingSignals };
}

export function renderAgentPrompt(fields: PromptFields): string {
  const sections: Array<[string, string]> = [
    ['Role', fields.role],
    ['Context', fields.context],
    ['Goal', fields.goal],
    ['Constraints', fields.constraints],
    ['Steps', fields.steps],
    ['Output Format', fields.outputFormat],
    ['Acceptance Checklist', fields.acceptanceChecklist]
  ];

  return sections
    .filter(([, value]) => value.trim().length > 0)
    .map(([title, value]) => `## ${title}\n${value.trim()}`)
    .join('\n\n');
}

export function estimateTokens(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return Math.ceil(trimmed.length / 4);
}

const FIELD_WEIGHTS: ReadonlyArray<[keyof PromptFields, number]> = [
  ['goal', 20],
  ['context', 15],
  ['constraints', 15],
  ['steps', 15],
  ['outputFormat', 15],
  ['role', 10],
  ['acceptanceChecklist', 10]
];

export function scoreCompleteness(fields: PromptFields): number {
  let score = 0;
  for (const [key, weight] of FIELD_WEIGHTS) {
    const val = fields[key].trim();
    if (!val) continue;
    // Full weight if >= 12 chars, half weight if very short
    score += val.length >= 12 ? weight : Math.round(weight * 0.5);
  }
  return Math.min(100, Math.max(0, score));
}

function getStorage(): Storage | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadSavedTemplates(): SavedPromptTemplate[] {
  const storage = getStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(PROMPT_TEMPLATES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedPromptTemplate[]) : [];
  } catch {
    return [];
  }
}

function persistSavedTemplates(items: SavedPromptTemplate[]): SavedPromptTemplate[] {
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(PROMPT_TEMPLATES_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore quota errors
    }
  }
  return items;
}

export function saveCustomTemplate(input: {
  id?: string;
  name: string;
  baseTemplateId: PromptTemplateId;
  fields: PromptFields;
  favorite?: boolean;
}): SavedPromptTemplate[] {
  const existing = loadSavedTemplates();
  const now = Date.now();
  const id = input.id ?? `tpl-${now}-${Math.random().toString(36).slice(2, 7)}`;
  const idx = existing.findIndex((t) => t.id === id);

  const entry: SavedPromptTemplate = {
    id,
    name: input.name.trim() || 'Untitled Prompt',
    baseTemplateId: input.baseTemplateId,
    fields: { ...input.fields },
    favorite: input.favorite ?? (idx >= 0 ? existing[idx].favorite : false),
    updatedAt: now
  };

  const next = idx >= 0
    ? existing.map((t, i) => (i === idx ? entry : t))
    : [entry, ...existing];

  return persistSavedTemplates(next);
}

export function deleteCustomTemplate(id: string): SavedPromptTemplate[] {
  const next = loadSavedTemplates().filter((t) => t.id !== id);
  return persistSavedTemplates(next);
}

export function toggleFavoriteTemplate(id: string): SavedPromptTemplate[] {
  const next = loadSavedTemplates().map((t) =>
    t.id === id ? { ...t, favorite: !t.favorite, updatedAt: Date.now() } : t
  );
  return persistSavedTemplates(next);
}
