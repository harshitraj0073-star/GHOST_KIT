import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, Link2, ShieldAlert, Square, Wifi } from 'lucide-react';
import { StandardToolLayout } from '../../components/shell/StandardToolLayout';
import { canGoOnline } from '../../platform/capabilities';
import {
  setRustOnlineMode,
  ytCancelDownload,
  ytCheckSidecars,
  ytStartDownload,
  type SidecarStatus
} from '../../platform/online-bridge';
import type { ToolComponentProps } from '../../types/tool';

type AudioQuality = '128k' | '192k' | '320k';
type VideoQuality = '360p' | '720p' | '1080p';
type DownloadFormat = 'mp3' | 'mp4';

const AUDIO_QUALITIES: readonly AudioQuality[] = ['128k', '192k', '320k'];
const VIDEO_QUALITIES: readonly VideoQuality[] = ['360p', '720p', '1080p'];

export function YoutubeDownloaderTool(_props: ToolComponentProps) {
  const desktopCapable = canGoOnline();
  const [url, setUrl] = useState('');
  const [format, setFormat] = useState<DownloadFormat>('mp4');
  const [quality, setQuality] = useState<string>('720p');
  const [onlineEnabled, setOnlineEnabled] = useState<boolean>(desktopCapable);
  const [sidecars, setSidecars] = useState<SidecarStatus | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [outputPath, setOutputPath] = useState<string | null>(null);
  const activeJobIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!desktopCapable) return;
    let cancelled = false;
    ytCheckSidecars()
      .then((status) => {
        if (!cancelled) setSidecars(status);
      })
      .catch(() => {
        if (!cancelled) setSidecars({ ytDlp: false, ffmpeg: false });
      });
    return () => {
      cancelled = true;
    };
  }, [desktopCapable]);

  const handleFormatChange = (nextFormat: DownloadFormat) => {
    setFormat(nextFormat);
    setQuality(nextFormat === 'mp3' ? '192k' : '720p');
  };

  const handleStart = async () => {
    if (!desktopCapable || !onlineEnabled) {
      setErrorMessage('Online features are available in the Desktop app.');
      return;
    }
    const trimmed = url.trim();
    if (!trimmed) {
      setErrorMessage('Please enter a valid YouTube URL.');
      return;
    }

    const jobId = `yt-${Date.now()}`;
    activeJobIdRef.current = jobId;
    setDownloading(true);
    setProgress(15);
    setErrorMessage(null);
    setOutputPath(null);
    setStatusMessage('Preparing download in Downloads/GHOSTKIT...');

    try {
      await setRustOnlineMode(true);
      setProgress(45);
      const result = await ytStartDownload({
        url: trimmed,
        format,
        quality,
        jobId
      });
      setProgress(100);
      setOutputPath(result.outputPath);
      setStatusMessage('Download complete.');
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setErrorMessage(message);
      setStatusMessage(null);
      setProgress(0);
    } finally {
      setDownloading(false);
      activeJobIdRef.current = null;
    }
  };

  const handleCancel = async () => {
    const jobId = activeJobIdRef.current;
    if (!jobId) return;
    try {
      await ytCancelDownload(jobId);
      setStatusMessage('Download cancelled.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
    } finally {
      setDownloading(false);
      setProgress(0);
      activeJobIdRef.current = null;
    }
  };

  const qualityOptions = format === 'mp3' ? AUDIO_QUALITIES : VIDEO_QUALITIES;
  const isDisabled = !desktopCapable || !onlineEnabled;

  return (
    <StandardToolLayout
      title="YouTube Downloader"
      description="Download MP3 audio or MP4 video locally using bundled yt-dlp + ffmpeg on Desktop."
      badge={desktopCapable && onlineEnabled ? 'ONLINE · DESKTOP' : 'DESKTOP ONLY'}
    >
      <div className="space-y-4 max-w-3xl" data-testid="youtube-downloader-tool">
        {!desktopCapable && (
          <div className="p-4 jk-surface flex items-center gap-3 text-sm text-[var(--ink-muted)]" role="status">
            <ShieldAlert className="w-5 h-5 shrink-0 text-[var(--accent-crimson)]" aria-hidden="true" />
            <span>Online features are available in the Desktop app.</span>
          </div>
        )}

        {desktopCapable && (
          <div className="p-4 jk-surface flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2.5 text-sm font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={onlineEnabled}
                onChange={(e) => setOnlineEnabled(e.target.checked)}
                disabled={downloading}
                className="w-4 h-4 accent-[#dc2626] cursor-pointer"
              />
              <Wifi className="w-4 h-4 text-[var(--accent-crimson)]" aria-hidden="true" />
              <span>Enable Online Mode for this session</span>
            </label>

            {sidecars && (
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono-jk">
                <span className={`jk-pill ${sidecars.ytDlp ? 'jk-pill-mint' : ''}`}>
                  yt-dlp: {sidecars.ytDlp ? 'Ready' : 'Missing'}
                </span>
                <span className={`jk-pill ${sidecars.ffmpeg ? 'jk-pill-mint' : ''}`}>
                  ffmpeg: {sidecars.ffmpeg ? 'Ready' : 'Missing'}
                </span>
              </div>
            )}
          </div>
        )}

        <div className="p-5 jk-surface space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="yt-url-input" className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)] flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>YouTube URL</span>
            </label>
            <input
              id="yt-url-input"
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              disabled={isDisabled || downloading}
              className="jk-input"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="yt-format-select" className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                Format
              </label>
              <select
                id="yt-format-select"
                value={format}
                onChange={(e) => handleFormatChange(e.target.value as DownloadFormat)}
                disabled={isDisabled || downloading}
                className="jk-select w-full"
              >
                <option value="mp4">MP4 (Video)</option>
                <option value="mp3">MP3 (Audio)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="yt-quality-select" className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                Quality
              </label>
              <select
                id="yt-quality-select"
                value={quality}
                onChange={(e) => setQuality(e.target.value)}
                disabled={isDisabled || downloading}
                className="jk-select w-full"
              >
                {qualityOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => void handleStart()}
              disabled={isDisabled || downloading}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-[#dc2626] hover:bg-[#b91c1c] disabled:opacity-50 rounded-xl cursor-pointer transition-colors"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>{downloading ? 'Downloading...' : 'Download'}</span>
            </button>

            {downloading && (
              <button
                type="button"
                onClick={() => void handleCancel()}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-[var(--surface-raised)] text-[var(--ink)] jk-tactile-sm rounded-xl cursor-pointer"
              >
                <Square className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cancel</span>
              </button>
            )}
          </div>

          {downloading && (
            <div className="space-y-1.5">
              <div className="h-2 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                <div
                  className="h-full bg-[#dc2626] transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
              {statusMessage && (
                <p className="text-xs text-[var(--ink-muted)] font-mono-jk">{statusMessage}</p>
              )}
            </div>
          )}

          {errorMessage && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-400 font-medium">
              {errorMessage}
            </div>
          )}

          {outputPath && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-400 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">Saved to: {outputPath}</span>
            </div>
          )}
        </div>

        <p className="text-[11px] text-[var(--ink-muted)] leading-relaxed px-1">
          Terms &amp; Copyright Notice: Only download content you own, have permission to save, or
          that is in the public domain. You are solely responsible for complying with YouTube&apos;s
          Terms of Service and applicable copyright laws.
        </p>
      </div>
    </StandardToolLayout>
  );
}

export default YoutubeDownloaderTool;
