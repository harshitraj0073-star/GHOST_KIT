import { canGoOnline } from './capabilities';

export type ProviderId = 'openai' | 'anthropic' | 'gemini' | 'ollama' | 'lmstudio' | string;

export interface SidecarStatus {
  ytDlp: boolean;
  ffmpeg: boolean;
  ytDlpPath?: string;
  ffmpegPath?: string;
}

export interface YtDownloadRequest {
  url: string;
  format: 'mp3' | 'mp4';
  quality: string;
  jobId: string;
}

export interface YtDownloadResult {
  jobId: string;
  outputPath: string;
}

export interface ExpandPromptRequest {
  provider: ProviderId;
  prompt: string;
  systemPrompt?: string;
  model?: string;
  endpoint?: string;
}

interface TauriInternals {
  invoke: <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
}

function getTauriInvoke(): TauriInternals['invoke'] {
  if (!canGoOnline()) {
    throw new Error('Online features are available in the Desktop app.');
  }
  const internals = (window as unknown as { __TAURI_INTERNALS__?: TauriInternals }).__TAURI_INTERNALS__;
  if (!internals || typeof internals.invoke !== 'function') {
    throw new Error('Tauri IPC bridge is unavailable.');
  }
  return internals.invoke;
}

export async function setRustOnlineMode(enabled: boolean): Promise<boolean> {
  const invoke = getTauriInvoke();
  return invoke<boolean>('set_rust_online_mode', { enabled });
}

export async function saveProviderKey(provider: ProviderId, apiKey: string): Promise<void> {
  const invoke = getTauriInvoke();
  await invoke<void>('save_provider_key', { provider, apiKey });
}

export async function hasProviderKey(provider: ProviderId): Promise<boolean> {
  const invoke = getTauriInvoke();
  return invoke<boolean>('has_provider_key', { provider });
}

export async function deleteProviderKey(provider: ProviderId): Promise<void> {
  const invoke = getTauriInvoke();
  await invoke<void>('delete_provider_key', { provider });
}

export async function expandPromptOnline(req: ExpandPromptRequest): Promise<string> {
  const invoke = getTauriInvoke();
  return invoke<string>('expand_prompt_online', { req });
}

export async function ytCheckSidecars(): Promise<SidecarStatus> {
  const invoke = getTauriInvoke();
  return invoke<SidecarStatus>('yt_check_sidecars');
}

export async function ytStartDownload(req: YtDownloadRequest): Promise<YtDownloadResult> {
  const invoke = getTauriInvoke();
  return invoke<YtDownloadResult>('yt_start_download', { req });
}

export async function ytCancelDownload(jobId: string): Promise<boolean> {
  const invoke = getTauriInvoke();
  return invoke<boolean>('yt_cancel_download', { jobId });
}
