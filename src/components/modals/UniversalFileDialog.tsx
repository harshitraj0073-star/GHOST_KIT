import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, FileUp, Sparkles, X } from 'lucide-react';
import type { FileDetectionResult } from '../../types/tool';
import { useT } from '../../i18n';
import {
  detectFileType,
  matchToolsForFile,
  setPendingHandoff
} from '../../state/file-handoff';
import { getAllTools } from '../../tools/registry';
import { analyzeSelectedFiles, setPendingMultiFiles } from '../../utils/local-ai';

export interface UniversalFileDialogProps {
  open: boolean;
  files: File[];
  source: 'drop' | 'pick' | 'paste';
  notice?: string | null;
  onClose: () => void;
  onSelectFiles: (files: File[], source: 'drop' | 'pick' | 'paste') => void;
  onNavigate: (canonicalPath: string) => void;
}

export function UniversalFileDialog({
  open,
  files,
  source,
  notice,
  onClose,
  onSelectFiles,
  onNavigate
}: UniversalFileDialogProps) {
  const { toolMeta } = useT();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [detected, setDetected] = useState<FileDetectionResult | null>(null);

  const primaryFile = files[0] ?? null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    let active = true;
    if (!primaryFile) {
      setDetected(null);
      return;
    }
    detectFileType(primaryFile).then((res) => {
      if (active) setDetected(res);
    });
    return () => {
      active = false;
    };
  }, [primaryFile]);

  const aiAnalysis = useMemo(() => {
    if (files.length === 0) return null;
    return analyzeSelectedFiles(files);
  }, [files]);

  const extraSingleTools = useMemo(() => {
    if (files.length !== 1 || !detected) return [];
    const aiSlugs = new Set((aiAnalysis?.suggestions ?? []).map((s) => s.slug));
    return matchToolsForFile(detected, getAllTools())
      .filter((item) => !aiSlugs.has(item.slug))
      .slice(0, 4);
  }, [files.length, detected, aiAnalysis]);

  const handleOpenInTool = (slug: string) => {
    if (files.length > 0) {
      setPendingMultiFiles(files, slug);
    }
    if (primaryFile && detected) {
      setPendingHandoff({
        file: primaryFile,
        source,
        detected,
        targetSlug: slug
      });
    }
    onClose();
    onNavigate(`/tools/${slug}/`);
  };

  return (
    <dialog
      ref={dialogRef}
      aria-label="Smart File Picker"
      className="jk-dialog gk-bottom-sheet gk-glass-chrome"
      {...({ closedby: 'any' } as Record<string, string>)}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <div className="flex flex-col max-h-[84dvh]">
        <div className="flex justify-center pt-2.5 pb-1 bg-[var(--surface)]">
          <span className="w-10 h-1 rounded-full bg-[var(--ink-muted)] opacity-40" aria-hidden="true" />
        </div>
        <div
          className="flex items-center justify-between gap-3 px-5 py-3.5"
          style={{
            background: 'linear-gradient(135deg, #22e4ff 0%, #8b5cff 100%)',
            color: '#07080f'
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Sparkles className="w-5 h-5 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2 className="text-base font-extrabold uppercase tracking-tight truncate">
                {files.length > 1 ? `AI Batch Router (${files.length} Files)` : 'AI Smart File Router'}
              </h2>
              <p className="text-xs font-semibold opacity-90 truncate">
                Pick 1 file or multiple files — 100% offline
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close file router"
            className="p-1.5 bg-white/90 text-[#07080f] rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto jk-scroll-area">
          {notice && (
            <div
              className="px-3 py-2 text-xs font-semibold bg-[var(--bg-subtle)]"
              style={{ border: 'var(--border)', borderRadius: 'var(--radius-sm)' }}
            >
              {notice}
            </div>
          )}

          <input
            ref={inputRef}
            type="file"
            multiple
            className="sr-only"
            onChange={(e) => {
              const picked = Array.from(e.target.files ?? []);
              if (picked.length > 0) onSelectFiles(picked, 'pick');
              e.target.value = '';
            }}
          />

          {files.length === 0 || !aiAnalysis ? (
            <div className="p-6 text-center space-y-3 jk-dropzone-striped">
              <FileUp className="w-8 h-8 mx-auto text-[var(--accent-sky)]" aria-hidden="true" />
              <p className="text-sm font-bold">Pick 1 file or multiple files</p>
              <p className="text-xs text-[var(--ink-muted)]">
                Photos, PDFs, Audio, or any file — everything stays on your phone.
              </p>
              <button
                type="button"
                data-tap="button"
                onClick={() => inputRef.current?.click()}
                className="px-4 py-2.5 text-xs font-extrabold rounded-xl cursor-pointer"
                style={{
                  background: 'linear-gradient(135deg, #22e4ff 0%, #8b5cff 100%)',
                  color: '#07080f'
                }}
              >
                Choose File(s)
              </button>
            </div>
          ) : (
            <>
              <div
                className="p-3.5 bg-[var(--bg-subtle)] space-y-2"
                style={{ border: 'var(--border)', borderRadius: 'var(--radius-md)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-extrabold text-sm truncate">{aiAnalysis.summary}</div>
                    {files.length === 1 && (
                      <div className="text-xs text-[var(--ink-muted)] truncate">{files[0].name}</div>
                    )}
                    {files.length > 1 && (
                      <div className="text-xs text-[var(--ink-muted)] truncate">
                        {files
                          .slice(0, 3)
                          .map((f) => f.name)
                          .join(', ')}
                        {files.length > 3 ? ` +${files.length - 3} more` : ''}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    className="px-3 py-1.5 text-xs font-bold bg-[var(--surface)] jk-tactile-sm cursor-pointer"
                    style={{ borderRadius: 'var(--radius-sm)' }}
                  >
                    Change
                  </button>
                </div>
                <div className="text-xs font-semibold text-[var(--accent-sky)]">
                  {aiAnalysis.aiTip}
                </div>
              </div>

              <div className="space-y-2">
                <div className="font-mono-jk text-xs font-bold uppercase text-[var(--ink-muted)]">
                  {aiAnalysis.isMulti ? 'Best Multi-File Actions' : 'Best Actions For This File'}
                </div>
                <div className="grid grid-cols-1 gap-2.5">
                  {aiAnalysis.suggestions.map((item) => (
                    <button
                      key={item.slug}
                      type="button"
                      data-tap="card"
                      onClick={() => handleOpenInTool(item.slug)}
                      className="flex items-center justify-between gap-3 p-3.5 text-start bg-[var(--surface)] jk-tactile-sm cursor-pointer"
                      style={{
                        borderRadius: 'var(--radius-sm)',
                        border: item.recommended
                          ? '1.5px solid rgba(34, 228, 255, 0.7)'
                          : 'var(--border)'
                      }}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-extrabold truncate">{item.label}</span>
                          {item.recommended && (
                            <span
                              className="px-2 py-0.5 text-[10px] font-extrabold rounded-full"
                              style={{
                                background: 'linear-gradient(135deg, #22e4ff 0%, #8b5cff 100%)',
                                color: '#07080f'
                              }}
                            >
                              ✦ AI BEST
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[var(--ink-muted)] mt-0.5">{item.reason}</div>
                      </div>
                      <ArrowRight className="w-4 h-4 shrink-0 text-[var(--accent-sky)]" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>

              {extraSingleTools.length > 0 && (
                <div className="space-y-2 pt-1">
                  <div className="font-mono-jk text-xs font-bold uppercase text-[var(--ink-muted)]">
                    More Tools
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {extraSingleTools.map((item) => {
                      const meta = toolMeta(item.slug);
                      return (
                        <button
                          key={item.slug}
                          type="button"
                          onClick={() => handleOpenInTool(item.slug)}
                          className="flex items-center justify-between gap-2 p-2.5 text-start bg-[var(--surface)] jk-tactile-sm cursor-pointer"
                          style={{ borderRadius: 'var(--radius-sm)' }}
                        >
                          <span className="text-xs font-bold truncate">{meta.name}</span>
                          <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}
