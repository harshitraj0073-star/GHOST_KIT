import type { ToolDefinition } from '../../types/tool';

export const TOOLS: readonly ToolDefinition[] = [
  {
    slug: 'photo-studio',
    category: 'images',
    milestone: 'M13',
    featured: true,
    accepts: {
      mimes: ['image/png', 'image/jpeg', 'image/webp'],
      extensions: ['.png', '.jpg', '.jpeg', '.webp'],
      kinds: ['png', 'jpeg', 'webp'],
    },
    keywords: [
      'photo',
      'studio',
      'enhance',
      'hdr',
      'portrait',
      'background',
      'remove',
      'super-resolution',
      'upscale',
      'deblur',
    ],
    load: () => import('./PhotoStudioTool'),
  },
];

export default TOOLS;
