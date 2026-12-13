import { useRef, useState } from 'react';
import { ArrowRight, ClipboardPaste, Mail, Plus, Star, Users } from 'lucide-react';
import { useT } from '../../i18n';
import { hapticTick } from '../../lib/haptics';
import { useRevealOnScroll } from '../../lib/reveal';
import { toggleFavorite, useFavorites, useRecents } from '../../state/favorites-recents';
import {
  CATEGORY_METAS,
  getFeaturedTools,
  getToolsByCategory
} from '../../tools/registry';
import { resolveAssetUrl } from '../../utils/assets';
import { CategoryIcon, XLogoIcon } from '../layout/Icons';

export interface HomePageProps {
  onNavigate: (canonicalPath: string) => void;
  onFilePicked: (file: File, source: 'drop' | 'pick' | 'paste') => void;
  onFilesPicked?: (files: File[], source: 'drop' | 'pick' | 'paste') => void;
  onTriggerPaste: () => void;
}

const EVERYDAY_QUICK_ACTIONS = [
  { slug: 'images-to-pdf', label: 'Photos to PDF', desc: 'Turn photos into 1 PDF', accent: '#22e4ff' },
  { slug: 'pdf-compress', label: 'Shrink PDF', desc: 'Make PDF smaller', accent: '#f43f5e' },
  { slug: 'pdf-merge', label: 'Join PDFs', desc: 'Combine multiple PDFs', accent: '#8b5cff' },
  { slug: 'image-compress', label: 'Shrink Photo', desc: 'Smaller size for WhatsApp', accent: '#34d399' },
  { slug: 'qr-generator', label: 'Make QR Code', desc: 'Create scannable QR', accent: '#fbbf24' },
  { slug: 'pdf-sign', label: 'Sign PDF', desc: 'Sign with your finger', accent: '#c084fc' }
] as const;

const EVERYDAY_CATEGORY_ORDER = [
  'pdf',
  'images',
  'utilities',
  'media',
  'files',
  'business',
  'social',
  'text',
  'design',
  'security',
  'data',
  'developer'
];

export function HomePage({
  onNavigate,
  onFilePicked,
  onFilesPicked,
  onTriggerPaste
}: HomePageProps) {
  const { t, toolMeta } = useT();
  const favorites = useFavorites();
  const recents = useRecents();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const [dragOver, setDragOver] = useState(false);

  useRevealOnScroll(pageRef);

  const featuredTools = getFeaturedTools(8);

  return (
    <div ref={pageRef} className="px-4 sm:px-8 py-6 sm:py-8 max-w-6xl mx-auto space-y-10 gk-perspective">
      {/* Hero Section */}
      <section className="space-y-6">
        {/* Left Hero Column */}
        <div className="space-y-5">
          {/* Eyebrow + Offline badge */}
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-2 font-mono-jk text-xs font-bold tracking-wider uppercase">
              <span
                className="w-2.5 h-2.5 rounded-full bg-[var(--accent-mint)] border border-[#111111] inline-block"
                aria-hidden="true"
              />
              <span>GHOSTKIT · 100% ON-DEVICE</span>
            </span>

            <span className="jk-pill jk-pill-yellow">
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              <span>548+ OFFLINE TOOLS</span>
            </span>
          </div>

          {/* Display Headline */}
          <h1 className="text-3xl sm:text-5xl font-black uppercase tracking-tight leading-[1.02]">
            <span className="block">ALL YOUR PHONE TOOLS.</span>
            <span className="inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-1">
              <span>100%</span>
              <span className="jk-browser-highlight">OFFLINE.</span>
            </span>
          </h1>

          {/* Subcopy */}
          <p className="text-sm sm:text-lg leading-relaxed max-w-xl text-[var(--ink-muted)]">
            Photos, PDFs, audio, and files —{' '}
            <strong className="text-[var(--ink)] font-bold">everything stays on your phone.</strong>{' '}
            Simple, fast, and private.
          </p>

          {/* Everyday Quick Actions (Bento Grid for Normal Users) */}
          <div className="space-y-2.5 pt-1">
            <div className="font-mono-jk text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
              ✦ Everyday Quick Tools
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {EVERYDAY_QUICK_ACTIONS.map((item, idx) => {
                const isHeroTile = idx === 0;
                return (
                  <button
                    key={item.slug}
                    type="button"
                    data-tap="card"
                    onClick={() => onNavigate(`/tools/${item.slug}/`)}
                    className={`p-4 text-start jk-surface jk-tactile-sm cursor-pointer flex flex-col justify-between gap-2 min-h-[96px] ${
                      isHeroTile ? 'col-span-2 sm:col-span-2' : ''
                    }`}
                    style={{
                      borderRadius: 'var(--radius-md)',
                      borderTop: `2px solid ${item.accent}`
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.accent }}
                      />
                      <ArrowRight className="w-4 h-4 text-[var(--ink-muted)]" aria-hidden="true" />
                    </div>
                    <div>
                      <div className={isHeroTile ? 'text-base font-black leading-tight' : 'text-sm font-extrabold leading-tight'}>
                        {item.label}
                      </div>
                      <div className="text-xs text-[var(--ink-muted)] leading-snug mt-0.5">{item.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {recents.length > 0 && (
            <div className="space-y-2 pt-1">
              <div className="font-mono-jk text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                Continue where you left off
              </div>
              <div className="flex items-center gap-2 overflow-x-auto pb-1 snap-x snap-mandatory">
                {recents.slice(0, 6).map((entry) => {
                  const slug = typeof entry === 'string' ? entry : entry.slug;
                  const meta = toolMeta(slug);
                  return (
                    <button
                      key={slug}
                      type="button"
                      data-tap="soft"
                      onClick={() => onNavigate(`/tools/${slug}/`)}
                      className="snap-start shrink-0 px-3.5 py-2 min-h-[44px] text-xs font-bold jk-surface jk-tactile-sm cursor-pointer rounded-full"
                    >
                      {meta.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Primary CTAs */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              data-tap="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-extrabold jk-tactile-sm cursor-pointer"
              style={{
                background: 'linear-gradient(135deg, #22e4ff 0%, #8b5cff 100%)',
                color: '#07080f',
                borderRadius: 'var(--radius-sm)'
              }}
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Pick 1 or Multiple Files</span>
            </button>

            <button
              type="button"
              data-tap="button"
              onClick={() => onNavigate('/pdf/')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-extrabold bg-[var(--surface)] jk-tactile-sm cursor-pointer"
              style={{ borderRadius: 'var(--radius-sm)' }}
            >
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
              <span>All 548+ Tools</span>
            </button>
          </div>

          {/* Striped Yellow Universal Dropzone Card */}
          <div
            data-drag-over={dragOver ? 'true' : 'false'}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const dropped = Array.from(e.dataTransfer.files ?? []);
              if (dropped.length > 1 && onFilesPicked) onFilesPicked(dropped, 'drop');
              else if (dropped[0]) onFilePicked(dropped[0], 'drop');
            }}
            className="jk-dropzone-striped p-5 sm:p-6 space-y-4"
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              aria-label="Pick one or multiple files"
              className="sr-only"
              onChange={(e) => {
                const picked = Array.from(e.target.files ?? []);
                if (picked.length > 1 && onFilesPicked) onFilesPicked(picked, 'pick');
                else if (picked[0]) onFilePicked(picked[0], 'pick');
                e.target.value = '';
              }}
            />

            <div className="flex items-start justify-between gap-3">
              <div
                className="w-14 h-14 bg-white text-[#111111] flex items-center justify-center"
                style={{
                  border: '2px solid #111111',
                  borderRadius: 'var(--radius-md)',
                  boxShadow: '3px 3px 0 #111111',
                  transform: 'rotate(-3deg)'
                }}
              >
                <Plus className="w-7 h-7 stroke-[2.5]" aria-hidden="true" />
              </div>

              <span
                className="px-2.5 py-1 bg-white text-[#111111] font-mono-jk text-[11px] font-extrabold uppercase tracking-wider"
                style={{
                  border: '2px solid #111111',
                  borderRadius: 'var(--radius-sm)'
                }}
              >
                {t('home.dropBadge')}
              </span>
            </div>

            <div>
              <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-tight leading-none">
                {t('home.dropTitle')}
              </h2>
              <p className="text-sm sm:text-base font-bold mt-1">{t('home.dropSubtitle')}</p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 text-sm font-extrabold bg-[#111111] text-white jk-tactile-sm cursor-pointer"
                  style={{
                    border: '2px solid #111111',
                    borderRadius: 'var(--radius-sm)'
                  }}
                >
                  {t('home.chooseFile')}
                </button>

                <button
                  type="button"
                  onClick={onTriggerPaste}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-extrabold jk-tactile-sm cursor-pointer"
                  style={{
                    backgroundColor: 'var(--surface-raised)',
                    color: 'var(--ink)',
                    border: 'var(--border)',
                    borderRadius: 'var(--radius-sm)'
                  }}
                >
                  <ClipboardPaste className="w-4 h-4" aria-hidden="true" />
                  <span>{t('home.pasteBtn')}</span>
                </button>
              </div>

              <span className="inline-flex items-center gap-1.5 font-mono-jk text-[11px] font-extrabold tracking-wider uppercase">
                <span
                  className="w-2 h-2 rounded-full bg-[var(--accent-mint)] border border-[#111111] inline-block"
                  aria-hidden="true"
                />
                <span>{t('home.nothingLeaves')}</span>
              </span>
            </div>
          </div>

          {/* Stats Strip */}
          <div
            className="grid grid-cols-3 pt-3"
            style={{ borderBlockStart: 'var(--border)' }}
          >
            <div className="pe-4">
              <div className="font-mono-jk text-[11px] font-bold uppercase text-[var(--ink-muted)]">
                {t('home.statToolsLabel')}
              </div>
              <div className="text-2xl sm:text-3xl font-black tracking-tight">
                {t('home.statToolsValue')}
              </div>
            </div>
            <div
              className="px-4"
              style={{ borderInlineStart: 'var(--border)' }}
            >
              <div className="font-mono-jk text-[11px] font-bold uppercase text-[var(--ink-muted)]">
                {t('home.statCategoriesLabel')}
              </div>
              <div className="text-2xl sm:text-3xl font-black tracking-tight">
                {t('home.statCategoriesValue')}
              </div>
            </div>
            <div
              className="ps-4"
              style={{ borderInlineStart: 'var(--border)' }}
            >
              <div className="font-mono-jk text-[11px] font-bold uppercase text-[var(--ink-muted)]">
                {t('home.statUploadsLabel')}
              </div>
              <div className="text-2xl sm:text-3xl font-black tracking-tight">
                {t('home.statUploadsValue')}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Tools (shown as category batches register) */}
      {featuredTools.length > 0 && (
        <section aria-labelledby="featured-tools-heading" className="space-y-4">
          <h2 id="featured-tools-heading" className="text-xl font-black uppercase tracking-tight">
            {t('home.popularHeading')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {featuredTools.map((tool) => {
              const cat = CATEGORY_METAS.find((c) => c.id === tool.category) ?? CATEGORY_METAS[0];
              const meta = toolMeta(tool.slug);
              const starred = favorites.includes(tool.slug);
              return (
                <div
                  key={tool.slug}
                  className="p-4 bg-[var(--surface)] jk-tactile flex flex-col justify-between gap-3"
                  style={{ borderRadius: 'var(--radius-md)' }}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="w-7 h-7 inline-flex items-center justify-center"
                        style={{
                          backgroundColor: cat.accentVar,
                          color: '#111111',
                          border: '1.5px solid #111111',
                          borderRadius: '6px'
                        }}
                      >
                        <CategoryIcon category={tool.category} className="w-4 h-4" />
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleFavorite(tool.slug)}
                        aria-label={starred ? t('toolShell.favoriteRemove') : t('toolShell.favoriteAdd')}
                        className="p-1 cursor-pointer"
                      >
                        <Star
                          className="w-4 h-4"
                          fill={starred ? 'var(--accent-yellow)' : 'none'}
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate(`/tools/${tool.slug}/`)}
                      className="block text-start font-extrabold text-sm hover:underline cursor-pointer"
                    >
                      {meta.name}
                    </button>
                    <p className="text-xs text-[var(--ink-muted)] line-clamp-2">
                      {meta.shortDesc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 12 Categories Overview Grid */}
      <section aria-labelledby="categories-overview-heading" className="space-y-4">
        <div>
          <h2 id="categories-overview-heading" className="text-xl font-black uppercase tracking-tight">
            {t('home.categoriesHeading')}
          </h2>
          <p className="text-sm text-[var(--ink-muted)]">{t('home.categoriesSub')}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...CATEGORY_METAS]
            .sort((a, b) => {
              const ia = EVERYDAY_CATEGORY_ORDER.indexOf(a.id);
              const ib = EVERYDAY_CATEGORY_ORDER.indexOf(b.id);
              return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
            })
            .map((cat) => {
            const count = getToolsByCategory(cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                data-tap="card"
                onClick={() => onNavigate(`/${cat.id}/`)}
                className="p-4 text-start jk-surface jk-tactile gk-card-lazy gk-reveal cursor-pointer flex flex-col justify-between gap-3"
                style={{
                  borderRadius: 'var(--radius-md)',
                  borderTop: `2px solid ${cat.accent}`
                }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-9 h-9 shrink-0 inline-flex items-center justify-center"
                      style={{
                        backgroundColor: cat.accentVar,
                        color: '#111111',
                        border: '2px solid #111111',
                        borderRadius: 'var(--radius-sm)'
                      }}
                    >
                      <CategoryIcon category={cat.id} className="w-4 h-4" />
                    </span>
                    <h3 className="text-base font-extrabold uppercase tracking-tight">
                      {t(`categories.${cat.id}.name`)}
                    </h3>
                  </div>
                  <span className="font-mono-jk text-xs font-bold px-2 py-0.5 bg-[var(--bg-subtle)] rounded border border-[var(--ink)]">
                    {count}
                  </span>
                </div>
                <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                  {t(`categories.${cat.id}.description`)}
                </p>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
