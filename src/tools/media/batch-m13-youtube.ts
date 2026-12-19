import type { ToolDefinition } from '../../types/tool';

const loadUi = () =>
  import('./YoutubeDownloaderTool').then((mod) => ({
    default: mod.YoutubeDownloaderTool
  }));

const TOOLS: readonly ToolDefinition[] = [
  {
    slug: 'youtube-downloader',
    category: 'media',
    milestone: 'M13',
    keywords: ['youtube', 'download', 'video', 'audio', 'mp3', 'mp4', 'yt-dlp'],
    featured: true,
    load: loadUi
  }
];

export default TOOLS;
