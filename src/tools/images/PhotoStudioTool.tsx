import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ToolComponentProps } from '../../types/tool';
import { useT } from '../../i18n';
import {
  applyMaskFeather,
  applyPhotoAdjustments,
  DEFAULT_PHOTO_ADJUSTMENTS,
  getPresetAdjustments,
  paintMaskBrush,
  type PhotoAdjustments,
  type PhotoPresetId,
} from '../../engines/photo-studio';

type StudioTab = 'enhance' | 'background' | 'super-res';
type ExportFormat = 'png' | 'jpeg' | 'webp';

interface LoadedImage {
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
  name: string;
}

const PRESET_LIST: { id: PhotoPresetId; labelKey: string; fallback: string }[] = [
  { id: 'auto-enhance', labelKey: 'photoStudio.preset.autoEnhance', fallback: 'Auto Enhance' },
  { id: 'hdr-scape', labelKey: 'photoStudio.preset.hdrScape', fallback: 'HDR Scape' },
  { id: 'portrait-polish', labelKey: 'photoStudio.preset.portraitPolish', fallback: 'Portrait Polish' },
  { id: 'color-pop', labelKey: 'photoStudio.preset.colorPop', fallback: 'Color Pop' },
  { id: 'film-bw', labelKey: 'photoStudio.preset.filmBw', fallback: 'Film B&W' },
];

const SLIDER_SPECS: {
  key: keyof PhotoAdjustments;
  labelKey: string;
  fallback: string;
  min: number;
  max: number;
}[] = [
  { key: 'brightness', labelKey: 'photoStudio.slider.brightness', fallback: 'Brightness', min: -100, max: 100 },
  { key: 'contrast', labelKey: 'photoStudio.slider.contrast', fallback: 'Contrast', min: -100, max: 100 },
  { key: 'saturation', labelKey: 'photoStudio.slider.saturation', fallback: 'Saturation', min: -100, max: 100 },
  { key: 'warmth', labelKey: 'photoStudio.slider.warmth', fallback: 'Warmth', min: -100, max: 100 },
  { key: 'highlights', labelKey: 'photoStudio.slider.highlights', fallback: 'Highlights', min: -100, max: 100 },
  { key: 'shadows', labelKey: 'photoStudio.slider.shadows', fallback: 'Shadows', min: -100, max: 100 },
  { key: 'sharpness', labelKey: 'photoStudio.slider.sharpness', fallback: 'Sharpness', min: 0, max: 100 },
  { key: 'vignette', labelKey: 'photoStudio.slider.vignette', fallback: 'Vignette', min: 0, max: 100 },
];

export default function PhotoStudioTool({ initialFile, onClearInitialFile }: ToolComponentProps) {
  const { t } = useT();
  const tr = useCallback(
    (key: string, fallback: string) => {
      const v = t(key);
      return v === key ? fallback : v;
    },
    [t],
  );
  const [activeTab, setActiveTab] = useState<StudioTab>('enhance');
  const [image, setImage] = useState<LoadedImage | null>(null);

  // Enhance state + Undo/Redo
  const [adjustments, setAdjustments] = useState<PhotoAdjustments>({ ...DEFAULT_PHOTO_ADJUSTMENTS });
  const [undoStack, setUndoStack] = useState<PhotoAdjustments[]>([]);
  const [redoStack, setRedoStack] = useState<PhotoAdjustments[]>([]);
  const [compareSplit, setCompareSplit] = useState<number>(50);
  const [showCompare, setShowCompare] = useState<boolean>(false);

  // Background Remover state
  const [bgMask, setBgMask] = useState<Uint8Array | null>(null);
  const [featherRadius, setFeatherRadius] = useState<number>(2);
  const [brushErase, setBrushErase] = useState<boolean>(true);
  const [brushSize, setBrushSize] = useState<number>(24);
  const [bgBusy, setBgBusy] = useState<boolean>(false);
  const isPaintingRef = useRef<boolean>(false);

  // Super-Resolution state
  const [srScale, setSrScale] = useState<2 | 4>(2);
  const [deblurStrength, setDeblurStrength] = useState<number>(35);
  const [srBusy, setSrBusy] = useState<boolean>(false);
  const [srProgress, setSrProgress] = useState<number>(0);
  const [srResult, setSrResult] = useState<{ width: number; height: number; rgba: Uint8ClampedArray } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const jobIdRef = useRef<number>(1);
  const activeJobIdRef = useRef<number | null>(null);

  // Initialize module worker
  useEffect(() => {
    const worker = new Worker(new URL('../../engines/photo-studio.worker.ts', import.meta.url), {
      type: 'module',
    });
    workerRef.current = worker;

    worker.onmessage = (event: MessageEvent) => {
      const msg = event.data;
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'progress' && msg.id === activeJobIdRef.current) {
        setSrProgress(msg.percent ?? 0);
      } else if (msg.type === 'bg-result' && msg.id === activeJobIdRef.current) {
        setBgMask(new Uint8Array(msg.mask));
        setBgBusy(false);
        activeJobIdRef.current = null;
      } else if (msg.type === 'super-res-result' && msg.id === activeJobIdRef.current) {
        setSrResult({
          width: msg.width,
          height: msg.height,
          rgba: new Uint8ClampedArray(msg.rgba),
        });
        setSrProgress(100);
        setSrBusy(false);
        activeJobIdRef.current = null;
      } else if (msg.type === 'cancelled') {
        setBgBusy(false);
        setSrBusy(false);
        activeJobIdRef.current = null;
      }
    };

    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  const loadFile = useCallback(async (file: File) => {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Failed to load image'));
        img.src = url;
      });
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);

      setImage({
        width: canvas.width,
        height: canvas.height,
        rgba: new Uint8ClampedArray(imgData.data),
        name: file.name.replace(/\.[^.]+$/, '') || 'photo',
      });
      setAdjustments({ ...DEFAULT_PHOTO_ADJUSTMENTS });
      setUndoStack([]);
      setRedoStack([]);
      setBgMask(null);
      setSrResult(null);
    } finally {
      URL.revokeObjectURL(url);
    }
  }, []);

  useEffect(() => {
    if (initialFile) {
      void loadFile(initialFile);
      onClearInitialFile?.();
    }
  }, [initialFile, loadFile, onClearInitialFile]);

  const commitAdjustments = useCallback((next: PhotoAdjustments) => {
    setAdjustments((prev) => {
      setUndoStack((u) => [...u.slice(-29), prev]);
      setRedoStack([]);
      return next;
    });
  }, []);

  const handleUndo = useCallback(() => {
    setUndoStack((u) => {
      if (u.length === 0) return u;
      const prev = u[u.length - 1];
      setAdjustments((curr) => {
        setRedoStack((r) => [...r, curr]);
        return prev;
      });
      return u.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setRedoStack((r) => {
      if (r.length === 0) return r;
      const next = r[r.length - 1];
      setAdjustments((curr) => {
        setUndoStack((u) => [...u, curr]);
        return next;
      });
      return r.slice(0, -1);
    });
  }, []);

  const handlePreset = useCallback(
    (presetId: PhotoPresetId) => {
      if (!image) return;
      const next = getPresetAdjustments(presetId, image.rgba, image.width, image.height);
      commitAdjustments(next);
    },
    [image, commitAdjustments],
  );

  const processedRgba = useMemo(() => {
    if (!image) return null;
    const adjusted = applyPhotoAdjustments(image.rgba, image.width, image.height, adjustments);
    if (activeTab === 'background' && bgMask) {
      const feathered = applyMaskFeather(bgMask, image.width, image.height, featherRadius);
      for (let i = 0; i < feathered.length; i++) {
        adjusted[i * 4 + 3] = Math.round((adjusted[i * 4 + 3] * feathered[i]) / 255);
      }
    }
    return adjusted;
  }, [image, adjustments, activeTab, bgMask, featherRadius]);

  // Render preview canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !image || !processedRgba) return;

    const displayW = activeTab === 'super-res' && srResult ? srResult.width : image.width;
    const displayH = activeTab === 'super-res' && srResult ? srResult.height : image.height;
    const displayData = activeTab === 'super-res' && srResult ? srResult.rgba : processedRgba;

    canvas.width = displayW;
    canvas.height = displayH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (showCompare && activeTab === 'enhance') {
      const splitX = Math.round((compareSplit / 100) * displayW);
      const afterImg = new ImageData(new Uint8ClampedArray(displayData), displayW, displayH);
      ctx.putImageData(afterImg, 0, 0);

      if (splitX > 0) {
        const beforeImg = new ImageData(new Uint8ClampedArray(image.rgba), image.width, image.height);
        const off = document.createElement('canvas');
        off.width = image.width;
        off.height = image.height;
        off.getContext('2d')?.putImageData(beforeImg, 0, 0);
        ctx.drawImage(off, 0, 0, splitX, displayH, 0, 0, splitX, displayH);
      }

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.max(0, splitX - 1), 0, 2, displayH);
    } else {
      const imgData = new ImageData(new Uint8ClampedArray(displayData), displayW, displayH);
      ctx.putImageData(imgData, 0, 0);
    }
  }, [image, processedRgba, activeTab, srResult, showCompare, compareSplit]);

  const handleRunBgRemove = useCallback(() => {
    if (!image || !workerRef.current) return;
    const id = ++jobIdRef.current;
    activeJobIdRef.current = id;
    setBgBusy(true);
    const copy = new Uint8ClampedArray(image.rgba);
    workerRef.current.postMessage(
      {
        type: 'remove-background',
        id,
        rgba: copy,
        width: image.width,
        height: image.height,
        sensitivity: 50,
      },
      [copy.buffer],
    );
  }, [image]);

  const handleRunSuperRes = useCallback(() => {
    if (!image || !workerRef.current) return;
    const id = ++jobIdRef.current;
    activeJobIdRef.current = id;
    setSrBusy(true);
    setSrProgress(0);
    const copy = new Uint8ClampedArray(processedRgba ?? image.rgba);
    workerRef.current.postMessage(
      {
        type: 'super-res',
        id,
        rgba: copy,
        width: image.width,
        height: image.height,
        scale: srScale,
        deblur: deblurStrength,
      },
      [copy.buffer],
    );
  }, [image, processedRgba, srScale, deblurStrength]);

  const handleCancelJob = useCallback(() => {
    if (workerRef.current && activeJobIdRef.current !== null) {
      workerRef.current.postMessage({ type: 'cancel', id: activeJobIdRef.current });
      setBgBusy(false);
      setSrBusy(false);
      activeJobIdRef.current = null;
    }
  }, []);

  const handleCanvasPointer = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (activeTab !== 'background' || !bgMask || !image || !canvasRef.current) return;
      const rect = canvasRef.current.getBoundingClientRect();
      const cx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * image.width;
      const cy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * image.height;
      const nextMask = new Uint8Array(bgMask);
      paintMaskBrush(nextMask, image.width, image.height, cx, cy, brushSize, brushErase);
      setBgMask(nextMask);
    },
    [activeTab, bgMask, image, brushSize, brushErase],
  );

  const handleDownload = useCallback(
    (format: ExportFormat) => {
      if (!canvasRef.current || !image) return;
      const mime =
        format === 'png' ? 'image/png' : format === 'jpeg' ? 'image/jpeg' : 'image/webp';
      canvasRef.current.toBlob(
        (blob) => {
          if (!blob) return;
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${image.name}-studio.${format === 'jpeg' ? 'jpg' : format}`;
          a.click();
          URL.revokeObjectURL(url);
        },
        mime,
        0.92,
      );
    },
    [image],
  );

  return (
    <div className="flex flex-col gap-4 w-full min-w-0 max-w-full overflow-x-hidden p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <div className="flex flex-wrap gap-1.5 min-w-0">
          {(['enhance', 'background', 'super-res'] as StudioTab[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                activeTab === tab
                  ? 'bg-blue-600 text-white'
                  : 'bg-neutral-200 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200'
              }`}
            >
              {tab === 'enhance'
                ? tr('photoStudio.tab.enhance', 'Enhance')
                : tab === 'background'
                  ? tr('photoStudio.tab.background', 'Background Remover')
                  : tr('photoStudio.tab.superRes', 'Super-Res & Deblur')}
            </button>
          ))}
        </div>

        <label className="px-3 py-1.5 rounded-lg text-sm font-medium bg-neutral-200 dark:bg-neutral-800 cursor-pointer shrink-0">
          {tr('photoStudio.openImage', 'Open Image')}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void loadFile(file);
            }}
          />
        </label>
      </div>

      {!image ? (
        <div className="border-2 border-dashed border-neutral-300 dark:border-neutral-700 rounded-xl p-8 text-center text-sm text-neutral-500">
          {tr('photoStudio.emptyHint', 'Select a PNG, JPEG, or WebP image to start editing.')}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-w-0">
          {/* Preview Canvas */}
          <div className="lg:col-span-8 flex flex-col gap-2 min-w-0">
            <div className="relative w-full min-w-0 overflow-hidden rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-900 flex items-center justify-center">
              <canvas
                ref={canvasRef}
                onPointerDown={(e) => {
                  isPaintingRef.current = true;
                  handleCanvasPointer(e);
                }}
                onPointerMove={(e) => {
                  if (isPaintingRef.current) handleCanvasPointer(e);
                }}
                onPointerUp={() => {
                  isPaintingRef.current = false;
                }}
                onPointerLeave={() => {
                  isPaintingRef.current = false;
                }}
                className="max-w-full max-h-[60vh] object-contain touch-none"
              />
            </div>

            {activeTab === 'enhance' && (
              <div className="flex flex-wrap items-center gap-3 min-w-0">
                <label className="flex items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={showCompare}
                    onChange={(e) => setShowCompare(e.target.checked)}
                  />
                  {tr('photoStudio.compare', 'Before / After Split')}
                </label>
                {showCompare && (
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={compareSplit}
                    onChange={(e) => setCompareSplit(Number(e.target.value))}
                    className="flex-1 min-w-[120px]"
                    aria-label={tr('photoStudio.compareSlider', 'Before / After split position')}
                  />
                )}
              </div>
            )}
          </div>

          {/* Controls Panel */}
          <div className="lg:col-span-4 flex flex-col gap-3 min-w-0">
            {activeTab === 'enhance' && (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={handleUndo}
                      disabled={undoStack.length === 0}
                      className="px-2.5 py-1 rounded text-xs font-medium bg-neutral-200 dark:bg-neutral-800 disabled:opacity-40"
                    >
                      {tr('photoStudio.undo', 'Undo')}
                    </button>
                    <button
                      type="button"
                      onClick={handleRedo}
                      disabled={redoStack.length === 0}
                      className="px-2.5 py-1 rounded text-xs font-medium bg-neutral-200 dark:bg-neutral-800 disabled:opacity-40"
                    >
                      {tr('photoStudio.redo', 'Redo')}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => commitAdjustments({ ...DEFAULT_PHOTO_ADJUSTMENTS })}
                    className="px-2.5 py-1 rounded text-xs font-medium bg-neutral-200 dark:bg-neutral-800"
                  >
                    {tr('photoStudio.reset', 'Reset')}
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {PRESET_LIST.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handlePreset(preset.id)}
                      className="px-2.5 py-1 rounded-md text-xs font-medium bg-neutral-200 dark:bg-neutral-800 hover:bg-blue-600 hover:text-white transition-colors"
                    >
                      {tr(preset.labelKey, preset.fallback)}
                    </button>
                  ))}
                </div>

                <div className="flex flex-col gap-2.5">
                  {SLIDER_SPECS.map((s) => (
                    <label key={s.key} className="flex flex-col gap-1 text-xs">
                      <div className="flex justify-between">
                        <span>{tr(s.labelKey, s.fallback)}</span>
                        <span className="tabular-nums">{adjustments[s.key]}</span>
                      </div>
                      <input
                        type="range"
                        min={s.min}
                        max={s.max}
                        value={adjustments[s.key]}
                        onChange={(e) =>
                          commitAdjustments({
                            ...adjustments,
                            [s.key]: Number(e.target.value),
                          })
                        }
                      />
                    </label>
                  ))}
                </div>
              </>
            )}

            {activeTab === 'background' && (
              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  onClick={handleRunBgRemove}
                  disabled={bgBusy}
                  className="px-3 py-2 rounded-lg text-sm font-medium bg-blue-600 text-white disabled:opacity-50"
                >
                  {bgBusy
                    ? tr('photoStudio.bg.processing', 'Removing Background...')
                    : tr('photoStudio.bg.remove', 'Auto Remove Background')}
                </button>

                <label className="flex flex-col gap-1 text-xs">
                  <div className="flex justify-between">
                    <span>{tr('photoStudio.bg.feather', 'Edge Feather')}</span>
                    <span>{featherRadius}px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={12}
                    value={featherRadius}
                    onChange={(e) => setFeatherRadius(Number(e.target.value))}
                  />
                </label>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setBrushErase(true)}
                    className={`flex-1 py-1.5 rounded text-xs font-medium ${
                      brushErase ? 'bg-blue-600 text-white' : 'bg-neutral-200 dark:bg-neutral-800'
                    }`}
                  >
                    {tr('photoStudio.bg.eraseBrush', 'Erase Brush')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBrushErase(false)}
                    className={`flex-1 py-1.5 rounded text-xs font-medium ${
                      !brushErase ? 'bg-blue-600 text-white' : 'bg-neutral-200 dark:bg-neutral-800'
                    }`}
                  >
                    {tr('photoStudio.bg.restoreBrush', 'Restore Brush')}
                  </button>
                </div>

                <label className="flex flex-col gap-1 text-xs">
                  <div className="flex justify-between">
                    <span>{tr('photoStudio.bg.brushSize', 'Brush Size')}</span>
                    <span>{brushSize}px</span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={80}
                    value={brushSize}
                    onChange={(e) => setBrushSize(Number(e.target.value))}
                  />
                </label>
              </div>
            )}

            {activeTab === 'super-res' && (
              <div className="flex flex-col gap-3">
                <div className="flex gap-2">
                  {([2, 4] as const).map((scale) => (
                    <button
                      key={scale}
                      type="button"
                      onClick={() => setSrScale(scale)}
                      className={`flex-1 py-1.5 rounded text-xs font-medium ${
                        srScale === scale
                          ? 'bg-blue-600 text-white'
                          : 'bg-neutral-200 dark:bg-neutral-800'
                      }`}
                    >
                      {scale}x
                    </button>
                  ))}
                </div>

                <label className="flex flex-col gap-1 text-xs">
                  <div className="flex justify-between">
                    <span>{tr('photoStudio.sr.deblur', 'Deblur Strength')}</span>
                    <span>{deblurStrength}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={deblurStrength}
                    onChange={(e) => setDeblurStrength(Number(e.target.value))}
                  />
                </label>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleRunSuperRes}
                    disabled={srBusy}
                    className="flex-1 px-3 py-2 rounded-lg text-sm font-medium bg-blue-600 text-white disabled:opacity-50"
                  >
                    {srBusy
                      ? tr('photoStudio.sr.upscaling', 'Upscaling...')
                      : tr('photoStudio.sr.run', 'Upscale & Deblur')}
                  </button>
                  {srBusy && (
                    <button
                      type="button"
                      onClick={handleCancelJob}
                      className="px-3 py-2 rounded-lg text-sm font-medium bg-red-600 text-white"
                    >
                      {tr('photoStudio.cancel', 'Cancel')}
                    </button>
                  )}
                </div>

                {srBusy && (
                  <div className="w-full bg-neutral-200 dark:bg-neutral-800 rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-blue-600 h-full transition-all"
                      style={{ width: `${srProgress}%` }}
                    />
                  </div>
                )}
              </div>
            )}

            {/* Export Buttons */}
            <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleDownload('png')}
                className="flex-1 min-w-[70px] py-1.5 rounded-lg text-xs font-medium bg-emerald-600 text-white"
              >
                {tr('photoStudio.export.png', 'PNG')}
              </button>
              <button
                type="button"
                onClick={() => handleDownload('jpeg')}
                className="flex-1 min-w-[70px] py-1.5 rounded-lg text-xs font-medium bg-emerald-600 text-white"
              >
                {tr('photoStudio.export.jpeg', 'JPEG')}
              </button>
              <button
                type="button"
                onClick={() => handleDownload('webp')}
                className="flex-1 min-w-[70px] py-1.5 rounded-lg text-xs font-medium bg-emerald-600 text-white"
              >
                {tr('photoStudio.export.webp', 'WebP')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
