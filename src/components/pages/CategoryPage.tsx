import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Search, Star } from 'lucide-react';
import type { CategoryId, ToolDefinition } from '../../types/tool';
import { useT } from '../../i18n';
import { hapticTick } from '../../lib/haptics';
import { toggleFavorite, useFavorites } from '../../state/favorites-recents';
import { getCategoryMeta, getToolsByCategory } from '../../tools/registry';
import { CategoryIcon } from '../layout/Icons';

export interface CategoryPageProps {
  category: CategoryId;
  onNavigate: (canonicalPath: string) => void;
}

interface CategoryToolCardProps {
  tool: ToolDefinition;
  name: string;
  shortDesc: string;
  starred: boolean;
  onOpen: (slug: string) => void;
  onToggleStar: (slug: string) => void;
}

const CategoryToolCard = memo(function CategoryToolCard({
  tool,
  name,
  shortDesc,
  starred,
  onOpen,
  onToggleStar
}: CategoryToolCardProps) {
  return (
    <div
      data-tap="card"
      className="p-4 bg-[var(--surface)] jk-surface jk-tactile gk-card-lazy flex flex-col justify-between gap-2.5 min-h-[124px]"
      style={{ borderRadius: 'var(--radius-md)' }}
    >
      <div className="space-y-1">
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => onOpen(tool.slug)}
            className="text-start font-extrabold text-sm sm:text-base leading-snug cursor-pointer min-h-[44px] flex items-center"
          >
            {name}
          </button>
          <button
            type="button"
            data-tap="icon"
            onClick={() => onToggleStar(tool.slug)}
            aria-label={starred ? 'Remove from favorites' : 'Add to favorites'}
            aria-pressed={starred}
            className="p-2.5 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl cursor-pointer shrink-0"
          >
            <Star
              className="w-4 h-4"
              fill={starred ? 'var(--accent-orange)' : 'none'}
              stroke={starred ? 'var(--accent-orange)' : 'currentColor'}
              aria-hidden="true"
            />
          </button>
        </div>
        <p className="text-xs text-[var(--ink-muted)] line-clamp-2 leading-relaxed">
          {shortDesc}
        </p>
      </div>

      <button
        type="button"
        onClick={() => onOpen(tool.slug)}
        className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--accent-sky)] cursor-pointer self-start pt-1"
      >
        <span>Open</span>
        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </div>
  );
});

const ROW_HEIGHT_EST = 148;
const OVERSCAN_ROWS = 4;

export function CategoryPage({ category, onNavigate }: CategoryPageProps) {
  const { t, toolMeta } = useT();
  const favorites = useFavorites();
  const [filter, setFilter] = useState('');
  const [debouncedFilter, setDebouncedFilter] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const [windowRange, setWindowRange] = useState<{ start: number; end: number }>({
    start: 0,
    end: 24
  });

  useEffect(() => {
    const id = window.setTimeout(() => setDebouncedFilter(filter), 80);
    return () => window.clearTimeout(id);
  }, [filter]);

  const catMeta = getCategoryMeta(category);
  const allInCategory = useMemo(() => getToolsByCategory(category), [category]);

  const filtered = useMemo(() => {
    const q = debouncedFilter.trim().toLowerCase();
    if (!q) return allInCategory;
    return allInCategory.filter((tool) => {
      const meta = toolMeta(tool.slug);
      return (
        meta.name.toLowerCase().includes(q) ||
        tool.slug.toLowerCase().includes(q) ||
        tool.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [allInCategory, debouncedFilter, toolMeta]);

  const shouldVirtualize = filtered.length > 30;

  useEffect(() => {
    if (!shouldVirtualize) return;
    let rafId = 0;
    const computeRange = () => {
      rafId = 0;
      const scrollY = window.scrollY || 0;
      const viewH = window.innerHeight || 800;
      const cols = window.innerWidth >= 1024 ? 3 : window.innerWidth >= 640 ? 2 : 1;
      const totalRows = Math.ceil(filtered.length / cols);
      const startRow = Math.max(0, Math.floor((scrollY - 220) / ROW_HEIGHT_EST) - OVERSCAN_ROWS);
      const visibleRows = Math.ceil(viewH / ROW_HEIGHT_EST) + OVERSCAN_ROWS * 2;
      const endRow = Math.min(totalRows, startRow + visibleRows);
      const nextStart = startRow * cols;
      const nextEnd = Math.min(filtered.length, endRow * cols);
      setWindowRange((prev) =>
        prev.start === nextStart && prev.end === nextEnd ? prev : { start: nextStart, end: nextEnd }
      );
    };
    const onScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(computeRange);
    };
    computeRange();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [shouldVirtualize, filtered.length]);

  const handleOpen = useCallback(
    (slug: string) => {
      hapticTick();
      onNavigate(`/tools/${slug}/`);
    },
    [onNavigate]
  );

  const handleToggleStar = useCallback((slug: string) => {
    hapticTick();
    toggleFavorite(slug);
  }, []);

  const visibleItems = shouldVirtualize
    ? filtered.slice(windowRange.start, windowRange.end)
    : filtered;

  const cols =
    typeof window !== 'undefined'
      ? window.innerWidth >= 1024
        ? 3
        : window.innerWidth >= 640
          ? 2
          : 1
      : 1;
  const topSpacer = shouldVirtualize ? Math.floor(windowRange.start / cols) * ROW_HEIGHT_EST : 0;
  const bottomSpacer = shouldVirtualize
    ? Math.max(0, Math.ceil((filtered.length - windowRange.end) / cols)) * ROW_HEIGHT_EST
    : 0;

  return (
    <div className="px-4 sm:px-8 py-6 sm:py-8 max-w-6xl mx-auto space-y-6">
      <header
        className="p-5 sm:p-6 jk-surface flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        style={{
          borderTop: `3px solid ${catMeta.accent}`
        }}
      >
        <div className="flex items-start gap-3.5">
          <span
            className="w-12 h-12 shrink-0 inline-flex items-center justify-center"
            style={{
              backgroundColor: catMeta.accentVar,
              color: '#06070d',
              borderRadius: 'var(--radius-sm)'
            }}
          >
            <CategoryIcon category={category} className="w-6 h-6" />
          </span>
          <div>
            <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight">
              {t(`categories.${category}.name`)}
            </h1>
            <p className="text-sm text-[var(--ink-muted)] mt-1">
              {t(`categories.${category}.description`)}
            </p>
          </div>
        </div>
        <span
          className="font-mono-jk text-xs font-extrabold px-3 py-1.5 bg-[var(--bg-subtle)] self-start sm:self-center shrink-0"
          style={{ border: 'var(--border)', borderRadius: '999px' }}
        >
          {t('pages.category.toolsCount', { count: allInCategory.length })}
        </span>
      </header>

      <div className="relative max-w-md">
        <Search
          className="w-4 h-4 absolute top-1/2 -translate-y-1/2 start-3 text-[var(--ink-muted)]"
          aria-hidden="true"
        />
        <input
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder={t('pages.category.filterPlaceholder', {
            category: t(`categories.${category}.name`)
          })}
          aria-label={t('pages.category.filterPlaceholder', {
            category: t(`categories.${category}.name`)
          })}
          className="jk-input ps-9"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="p-8 text-center jk-surface space-y-2">
          <p className="text-sm font-bold">
            {allInCategory.length === 0
              ? t('pages.category.emptyBatch')
              : t('pages.category.emptyFilter', { query: filter })}
          </p>
        </div>
      ) : (
        <div ref={listRef}>
          {topSpacer > 0 && <div style={{ height: topSpacer }} aria-hidden="true" />}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {visibleItems.map((tool) => {
              const meta = toolMeta(tool.slug);
              return (
                <CategoryToolCard
                  key={tool.slug}
                  tool={tool}
                  name={meta.name}
                  shortDesc={meta.shortDesc}
                  starred={favorites.includes(tool.slug)}
                  onOpen={handleOpen}
                  onToggleStar={handleToggleStar}
                />
              );
            })}
          </div>
          {bottomSpacer > 0 && <div style={{ height: bottomSpacer }} aria-hidden="true" />}
        </div>
      )}
    </div>
  );
}
