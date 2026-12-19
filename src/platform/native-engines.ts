import { getPlatformKind } from './capabilities';

interface TauriInvoke {
  invoke: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
}

function getTauriInvoke(): TauriInvoke['invoke'] | null {
  if (typeof window === 'undefined') return null;
  const internals = (window as unknown as { __TAURI_INTERNALS__?: TauriInvoke }).__TAURI_INTERNALS__;
  return internals && typeof internals.invoke === 'function' ? internals.invoke : null;
}

export function hasNativeRustEngine(): boolean {
  return getPlatformKind() === 'desktop-tauri' && getTauriInvoke() !== null;
}

export interface FileHashReport {
  bytes: number;
  sha256: string;
  sha512: string;
  blake3: string;
  elapsed_ms: number;
}

export interface ArchiveReport {
  files_archived: number;
  output_bytes: number;
  output_path: string;
}

export interface NativePhotoResult {
  width: number;
  height: number;
  output_path: string;
  elapsed_ms: number;
}

export interface FfmpegStatus {
  available: boolean;
  path: string | null;
}

export async function nativeHashFile(path: string): Promise<FileHashReport | null> {
  const invoke = getTauriInvoke();
  if (!invoke) return null;
  return invoke<FileHashReport>('native_hash_file', { path });
}

export async function nativeEncryptFile(
  inputPath: string,
  outputPath: string,
  passphrase: string
): Promise<number | null> {
  const invoke = getTauriInvoke();
  if (!invoke) return null;
  return invoke<number>('native_encrypt_file', {
    inputPath,
    outputPath,
    passphrase
  });
}

export async function nativeDecryptFile(
  inputPath: string,
  outputPath: string,
  passphrase: string
): Promise<number | null> {
  const invoke = getTauriInvoke();
  if (!invoke) return null;
  return invoke<number>('native_decrypt_file', {
    inputPath,
    outputPath,
    passphrase
  });
}

export async function nativeZipFiles(
  inputPaths: string[],
  outputZip: string
): Promise<ArchiveReport | null> {
  const invoke = getTauriInvoke();
  if (!invoke) return null;
  return invoke<ArchiveReport>('native_zip_files', { inputPaths, outputZip });
}

export async function nativePhotoEnhance(
  inputPath: string,
  outputPath: string,
  brightness: number,
  contrast: number,
  saturation: number,
  warmth: number
): Promise<NativePhotoResult | null> {
  const invoke = getTauriInvoke();
  if (!invoke) return null;
  return invoke<NativePhotoResult>('native_photo_enhance', {
    inputPath,
    outputPath,
    brightness,
    contrast,
    saturation,
    warmth
  });
}

export async function nativePhotoUpscale(
  inputPath: string,
  outputPath: string,
  scale: 2 | 4,
  deblurStrength: number
): Promise<NativePhotoResult | null> {
  const invoke = getTauriInvoke();
  if (!invoke) return null;
  return invoke<NativePhotoResult>('native_photo_upscale', {
    inputPath,
    outputPath,
    scale,
    deblurStrength
  });
}

export async function nativePhotoRemoveBg(
  inputPath: string,
  outputPath: string,
  threshold: number
): Promise<NativePhotoResult | null> {
  const invoke = getTauriInvoke();
  if (!invoke) return null;
  return invoke<NativePhotoResult>('native_photo_remove_bg', {
    inputPath,
    outputPath,
    threshold
  });
}

export async function nativeFfmpegCheck(): Promise<FfmpegStatus | null> {
  const invoke = getTauriInvoke();
  if (!invoke) return null;
  return invoke<FfmpegStatus>('native_ffmpeg_check');
}

export async function nativeMediaConvert(
  inputPath: string,
  outputPath: string,
  format: 'mp3' | 'wav' | 'mp4' | 'webm' | 'gif'
): Promise<string | null> {
  const invoke = getTauriInvoke();
  if (!invoke) return null;
  return invoke<string>('native_media_convert', { inputPath, outputPath, format });
}
