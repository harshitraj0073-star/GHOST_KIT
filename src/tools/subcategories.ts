import type { ToolDefinition } from '../types/tool';

export function getToolSubcategory(tool: ToolDefinition): string {
  const s = tool.slug.toLowerCase();
  if (s.includes('studio') || s.includes('downloader')) return 'Studios';
  if (s.includes('convert') || s.includes('-to-')) return 'Convert';
  if (s.includes('compress') || s.includes('minify') || s.includes('optimize')) return 'Optimize';
  if (s.includes('merge') || s.includes('split') || s.includes('join') || s.includes('crop') || s.includes('resize')) return 'Transform';
  if (s.includes('format') || s.includes('beautify') || s.includes('lint') || s.includes('validate')) return 'Format & Validate';
  if (s.includes('gen') || s.includes('maker') || s.includes('creator') || s.includes('qr') || s.includes('barcode')) return 'Generate';
  if (s.includes('inspect') || s.includes('meta') || s.includes('exif') || s.includes('diff') || s.includes('count') || s.includes('calc')) return 'Inspect & Analyze';
  if (s.includes('encrypt') || s.includes('hash') || s.includes('sign') || s.includes('redact') || s.includes('password')) return 'Security & Privacy';
  return 'General';
}
