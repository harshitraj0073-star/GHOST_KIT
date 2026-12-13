export const MAX_FILE_SIZE_BYTES = 100 * 1024 * 1024; // 100 MB
export const MAX_ZIP_ENTRIES = 2000;
export const MAX_ZIP_EXPANDED_BYTES = 250 * 1024 * 1024; // 250 MB

export function validateFileSize(file: File, maxBytes = MAX_FILE_SIZE_BYTES): void {
  if (file.size > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    throw new Error(`File "${sanitizeDisplayName(file.name)}" exceeds the ${maxMb} MB safety limit.`);
  }
}

export function isSafeArchivePath(entryPath: string): boolean {
  if (!entryPath || entryPath.length > 512) return false;
  if (entryPath.startsWith('/') || entryPath.startsWith('\\')) return false;
  if (/^[a-zA-Z]:/.test(entryPath)) return false;
  const normalized = entryPath.replace(/\\/g, '/');
  const segments = normalized.split('/');
  return !segments.some((seg) => seg === '..' || seg === '.');
}

export function sanitizeDisplayName(name: string): string {
  const base = (name || 'file').replace(/[\\/:*?"<>|\x00-\x1F]/g, '_').trim();
  return base.slice(0, 128) || 'file';
}
