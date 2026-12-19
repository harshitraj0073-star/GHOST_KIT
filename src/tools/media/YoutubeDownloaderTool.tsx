import { useEffect, useRef, useState } from 'react';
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
    if (!desktopCapable) {
      return;
    }
    let cancelled = false;
    ytCheckSidecars()
      .then((status) => {
        if (!cancelled) {
          setSidecars(status);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSidecars({ ytDlp: false, ffmpeg: false });
        }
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
      setProgress(40);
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
    if (!jobId) {
      return;
    }
    try {
      await ytCancelDownload(jobId);
      setStatusMessage('Download cancelled.');
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setErrorMessage(message);
    } finally {
      setDownloading(false);
      setProgress(0);
      activeJobIdRef.current = null;
    }
  };

  const qualityOptions = format === 'mp3' ? AUDIO_QUALITIES : VIDEO_QUALITIES;
  const isDisabled = !desktopCapable || !onlineEnabled;

  return (
    <div className="tool-panel" data-testid="youtube-downloader-tool">
      {!desktopCapable && (
        <div className="notice notice-muted" role="status">
          Online features are available in the Desktop app.
        </div>
      )}

      {desktopCapable && (
        <div className="control-row">
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={onlineEnabled}
              onChange={(e) => setOnlineEnabled(e.target.checked)}
              disabled={downloading}
            />
            <span>Enable Online Mode for this session</span>
          </label>
          {sidecars && (
            <span className="sidecar-status">
              yt-dlp: {sidecars.ytDlp ? 'Ready' : 'Missing'} · ffmpeg: {sidecars.ffmpeg ? 'Ready' : 'Missing'}
            </span>
          )}
        </div>
      )}

      <div className="control-group">
        <label htmlFor="yt-url-input">YouTube URL</label>
        <input
          id="yt-url-input"
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://www.youtube.com/watch?v=..."
          disabled={isDisabled || downloading}
        />
      </div>

      <div className="control-row">
        <div className="control-group">
          <label htmlFor="yt-format-select">Format</label>
          <select
            id="yt-format-select"
            value={format}
            onChange={(e) => handleFormatChange(e.target.value as DownloadFormat)}
            disabled={isDisabled || downloading}
          >
            <option value="mp4">MP4 (Video)</option>
            <option value="mp3">MP3 (Audio)</option>
          </select>
        </div>

        <div className="control-group">
          <label htmlFor="yt-quality-select">Quality</label>
          <select
            id="yt-quality-select"
            value={quality}
            onChange={(e) => setQuality(e.target.value)}
            disabled={isDisabled || downloading}
          >
            {qualityOptions.map((q) => (
              <option key={q} value={q}>
                {q}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="action-row">
        <button type="button" onClick={handleStart} disabled={isDisabled || downloading}>
          {downloading ? 'Downloading...' : 'Download'}
        </button>
        <button type="button" onClick={handleCancel} disabled={!downloading}>
          Cancel
        </button>
      </div>

      {downloading && (
        <div className="progress-container" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
          <div className="progress-bar" style={{ width: `${progress}%` }} />
        </div>
      )}

      {statusMessage && <p className="status-text">{statusMessage}</p>}
      {outputPath && <p className="output-path">Saved to: {outputPath}</p>}
      {errorMessage && (
        <p className="error-text" role="alert">
          {errorMessage}
        </p>
      )}

      <p className="legal-notice">
        Terms &amp; Copyright Notice: Only download content you own, have permission to save, or that is in the public domain.
        You are solely responsible for complying with YouTube&apos;s Terms of Service and applicable copyright laws.
      </p>
    </div>
  );
}
