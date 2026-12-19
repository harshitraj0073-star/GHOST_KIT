import { useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  Copy,
  Download,
  FileJson,
  FileText,
  Mic,
  Sparkles,
  Star,
  Trash2,
  Wand2
} from 'lucide-react';
import type { ToolComponentProps } from '../../types/tool';
import { useT } from '../../i18n';
import {
  PROMPT_TEMPLATES,
  deleteCustomTemplate,
  estimateTokens,
  getTemplateById,
  loadSavedTemplates,
  renderAgentPrompt,
  saveCustomTemplate,
  scoreCompleteness,
  structureRoughNotes,
  toggleFavoriteTemplate,
  type PromptFields,
  type PromptTemplateId,
  type SavedPromptTemplate
} from '../../engines/prompting-studio';

export interface PromptingStudioProps extends ToolComponentProps {
  onOnlineExpand?: (raw: string) => Promise<string>;
}

const FIELD_META: ReadonlyArray<{
  key: keyof PromptFields;
  labelKey: string;
  fallbackLabel: string;
  rows: number;
  placeholder: string;
}> = [
  { key: 'role', labelKey: 'prompting.field.role', fallbackLabel: 'Role', rows: 2, placeholder: 'Who should the agent act as?' },
  { key: 'context', labelKey: 'prompting.field.context', fallbackLabel: 'Context & Stack', rows: 2, placeholder: 'Relevant repo, stack, or background...' },
  { key: 'goal', labelKey: 'prompting.field.goal', fallbackLabel: 'Goal', rows: 2, placeholder: 'What is the primary objective?' },
  { key: 'constraints', labelKey: 'prompting.field.constraints', fallbackLabel: 'Constraints', rows: 3, placeholder: 'Boundaries, rules, or things to avoid...' },
  { key: 'steps', labelKey: 'prompting.field.steps', fallbackLabel: 'Steps', rows: 3, placeholder: '1. Inspect...\n2. Implement...\n3. Verify...' },
  { key: 'outputFormat', labelKey: 'prompting.field.outputFormat', fallbackLabel: 'Output Format', rows: 2, placeholder: 'Expected deliverables or format...' },
  { key: 'acceptanceChecklist', labelKey: 'prompting.field.acceptanceChecklist', fallbackLabel: 'Acceptance Checklist', rows: 3, placeholder: '- Criteria 1\n- Criteria 2' }
];

function downloadFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function PromptingStudioTool({ onOnlineExpand }: PromptingStudioProps) {
  const { t } = useT();
  const [templateId, setTemplateId] = useState<PromptTemplateId>('coding-agent');
  const [fields, setFields] = useState<PromptFields>(() => ({ ...getTemplateById('coding-agent').fields }));
  const [roughNotes, setRoughNotes] = useState('');
  const [missingSignals, setMissingSignals] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [savedTemplates, setSavedTemplates] = useState<SavedPromptTemplate[]>(() => loadSavedTemplates());
  const [expanding, setExpanding] = useState(false);

  const markdown = useMemo(() => renderAgentPrompt(fields), [fields]);
  const tokens = useMemo(() => estimateTokens(markdown), [markdown]);
  const completeness = useMemo(() => scoreCompleteness(fields), [fields]);

  const handleSelectTemplate = (id: PromptTemplateId) => {
    setTemplateId(id);
    setFields({ ...getTemplateById(id).fields });
    setMissingSignals([]);
  };

  const handleStructureNotes = () => {
    const result = structureRoughNotes(roughNotes, templateId);
    setFields(result.fields);
    setMissingSignals(result.missingSignals);
  };

  const handleOnlineExpand = async () => {
    if (!onOnlineExpand || !roughNotes.trim()) return;
    setExpanding(true);
    try {
      const expanded = await onOnlineExpand(roughNotes);
      if (expanded.trim()) {
        setRoughNotes(expanded);
        const result = structureRoughNotes(expanded, templateId);
        setFields(result.fields);
        setMissingSignals(result.missingSignals);
      }
    } finally {
      setExpanding(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  const handleExportMd = () => {
    downloadFile(`prompt-${templateId}.md`, markdown, 'text/markdown;charset=utf-8');
  };

  const handleExportJson = () => {
    const payload = JSON.stringify({ templateId, fields, tokens, completeness }, null, 2);
    downloadFile(`prompt-${templateId}.json`, payload, 'application/json;charset=utf-8');
  };

  const handleSaveTemplate = () => {
    const name = saveName.trim() || `${getTemplateById(templateId).label} Prompt`;
    const next = saveCustomTemplate({ name, baseTemplateId: templateId, fields });
    setSavedTemplates(next);
    setSaveName('');
  };

  const handleLoadSaved = (item: SavedPromptTemplate) => {
    setTemplateId(item.baseTemplateId);
    setFields({ ...item.fields });
    setMissingSignals([]);
    setDrawerOpen(false);
  };

  const handleDeleteSaved = (id: string) => {
    setSavedTemplates(deleteCustomTemplate(id));
  };

  const handleToggleFavorite = (id: string) => {
    setSavedTemplates(toggleFavoriteTemplate(id));
  };

  const sortedSaved = useMemo(
    () => [...savedTemplates].sort((a, b) => Number(b.favorite) - Number(a.favorite) || b.updatedAt - a.updatedAt),
    [savedTemplates]
  );

  return (
    <div className="flex flex-col gap-4">
      {/* Top Bar: Template Selector + Metrics + Drawer Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {PROMPT_TEMPLATES.map((tpl) => {
            const active = tpl.id === templateId;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => handleSelectTemplate(tpl.id)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[var(--accent)] text-white'
                    : 'bg-[var(--bg-subtle)] text-[var(--text)] hover:bg-[var(--border)]'
                }`}
                title={tpl.description}
              >
                {tpl.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-md bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text)]">
            ~{tokens} {t('prompting.tokens')}
          </span>
          <span
            className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
              completeness >= 80
                ? 'bg-emerald-500/15 text-emerald-500'
                : completeness >= 50
                  ? 'bg-amber-500/15 text-amber-500'
                  : 'bg-rose-500/15 text-rose-500'
            }`}
          >
            {completeness}% {t('prompting.complete')}
          </span>
          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text)] hover:bg-[var(--border)]"
          >
            <Bookmark className="h-3.5 w-3.5" />
            {t('prompting.saved')} ({savedTemplates.length})
          </button>
        </div>
      </div>

      {/* Saved / Favorites Drawer */}
      {drawerOpen && (
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[var(--text)]">
              {t('prompting.savedLibrary')}
            </h3>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={saveName}
                onChange={(e) => setSaveName(e.target.value)}
                placeholder={t('prompting.saveNamePlaceholder')}
                className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
              />
              <button
                type="button"
                onClick={handleSaveTemplate}
                className="rounded-md bg-[var(--accent)] px-3 py-1 text-xs font-medium text-white hover:opacity-90"
              >
                {t('prompting.saveCurrent')}
              </button>
            </div>
          </div>

          {sortedSaved.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              {t('prompting.noSaved')}
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {sortedSaved.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] p-2"
                >
                  <button
                    type="button"
                    onClick={() => handleLoadSaved(item)}
                    className="flex-1 truncate text-left text-xs font-medium text-[var(--text)] hover:underline"
                  >
                    {item.name}
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleToggleFavorite(item.id)}
                      aria-label="Toggle favorite"
                      className="rounded p-1 text-[var(--text-muted)] hover:text-amber-400"
                    >
                      <Star className={`h-3.5 w-3.5 ${item.favorite ? 'fill-amber-400 text-amber-400' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSaved(item.id)}
                      aria-label="Delete saved template"
                      className="rounded p-1 text-[var(--text-muted)] hover:text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Rough-Notes Auto-Structurer + Voice Mic + Get My Prompt */}
      <div className="rounded-xl jk-surface p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="rough-notes-input" className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
            {t('prompting.roughNotes')}
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const win = window as unknown as {
                  SpeechRecognition?: new () => {
                    lang: string;
                    interimResults: boolean;
                    onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
                    start: () => void;
                  };
                  webkitSpeechRecognition?: new () => {
                    lang: string;
                    interimResults: boolean;
                    onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
                    start: () => void;
                  };
                };
                const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
                if (!SR) {
                  setRoughNotes((prev) =>
                    prev ? prev : 'Voice input is not supported in this browser/WebView — type or paste your idea here.'
                  );
                  return;
                }
                const recognition = new SR();
                recognition.lang = 'en-US';
                recognition.interimResults = false;
                recognition.onresult = (event) => {
                  const transcript = event.results?.[0]?.[0]?.transcript || '';
                  if (transcript) {
                    setRoughNotes((prev) => (prev ? `${prev} ${transcript}` : transcript));
                  }
                };
                recognition.start();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--surface-raised)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] jk-tactile-sm cursor-pointer"
              title="Speak your rough idea"
            >
              <Mic className="w-3.5 h-3.5 text-[#dc2626]" aria-hidden="true" />
              <span>Speak</span>
            </button>

            {onOnlineExpand && (
              <button
                type="button"
                onClick={handleOnlineExpand}
                disabled={expanding || !roughNotes.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--surface-raised)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] jk-tactile-sm cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {expanding ? t('prompting.expanding') : t('prompting.onlineExpand')}
              </button>
            )}

            <button
              type="button"
              onClick={handleStructureNotes}
              disabled={!roughNotes.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] px-4 py-1.5 text-xs font-bold text-white cursor-pointer disabled:opacity-50 transition-colors"
            >
              <Wand2 className="h-3.5 w-3.5" />
              <span>Get My Prompt</span>
            </button>
          </div>
        </div>

        <textarea
          id="rough-notes-input"
          rows={3}
          value={roughNotes}
          onChange={(e) => setRoughNotes(e.target.value)}
          placeholder="Describe or speak your rough idea — what you want, what to avoid, features, style..."
          className="jk-input"
        />

        {missingSignals.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-amber-500">
              {t('prompting.missingSignals')}
            </span>
            {missingSignals.map((sig) => (
              <span
                key={sig}
                className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] text-amber-500"
              >
                {sig}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Main Split: 7 Structured Fields + Live Markdown Preview */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
          {FIELD_META.map((meta) => (
            <div key={meta.key} className="flex flex-col gap-1">
              <label
                htmlFor={`field-${meta.key}`}
                className="text-xs font-semibold text-[var(--text)]"
              >
                {t(meta.labelKey)}
              </label>
              <textarea
                id={`field-${meta.key}`}
                rows={meta.rows}
                value={fields[meta.key]}
                onChange={(e) => setFields((prev) => ({ ...prev, [meta.key]: e.target.value }))}
                placeholder={meta.placeholder}
                className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] p-2 text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
              />
            </div>
          ))}
        </div>

        <div className="flex flex-col rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              {t('prompting.livePreview')}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text)] hover:bg-[var(--border)]"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? t('common.copied') : t('common.copy')}
              </button>
              <button
                type="button"
                onClick={handleExportMd}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text)] hover:bg-[var(--border)]"
              >
                <FileText className="h-3.5 w-3.5" />
                .md
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text)] hover:bg-[var(--border)]"
              >
                <FileJson className="h-3.5 w-3.5" />
                .json
              </button>
            </div>
          </div>

          <pre className="flex-1 overflow-auto whitespace-pre-wrap rounded-md border border-[var(--border)] bg-[var(--bg)] p-3 font-mono text-xs leading-relaxed text-[var(--text)]">
            {markdown || t('prompting.emptyPreview')}
          </pre>

          <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
            <span>{markdown.length} chars</span>
            <span className="inline-flex items-center gap-1">
              <Download className="h-3 w-3" />
              Ready for agent paste or export
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
