import type { ToolDefinition } from '../../types/tool';

export const TOOLS: readonly ToolDefinition[] = [
  {
    slug: 'prompting-studio',
    category: 'developer',
    secondaryCategories: ['text', 'utilities'],
    milestone: 'M13',
    keywords: [
      'prompt',
      'prompting',
      'studio',
      'ai',
      'agent',
      'llm',
      'markdown',
      'template',
      'tokens'
    ],
    featured: true,
    load: () => import('./PromptingStudioTool')
  }
];
