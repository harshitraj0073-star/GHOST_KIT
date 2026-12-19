import { useEffect, useRef } from 'react';
import { Home, Plus, Search, Settings, Star, X } from 'lucide-react';
import type { ParsedRoute } from '../../types/tool';
import { useT } from '../../i18n';
import { hapticTick } from '../../lib/haptics';
import { Sidebar } from './Sidebar';

export interface MobileNavProps {
  open: boolean;
  route: ParsedRoute;
  onClose: () => void;
  onNavigate: (canonicalPath: string) => void;
  onOpenSearch: () => void;
  onOpenFilePicker?: () => void;
}

export function MobileNav({
  open,
  route,
  onClose,
  onNavigate,
  onOpenSearch,
  onOpenFilePicker
}: MobileNavProps) {
  const { t } = useT();
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // Zero-re-render auto-hide on scroll down / reveal on scroll up (compositor transform only)
  useEffect(() => {
    let lastY = window.scrollY || 0;
    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        const y = window.scrollY || 0;
        const nav = navRef.current;
        if (nav) {
          if (y > lastY + 14 && y > 120) {
            nav.dataset.navHidden = 'true';
          } else if (y < lastY - 8 || y <= 40) {
            nav.dataset.navHidden = 'false';
          }
        }
        lastY = y;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  const isToolScreen = route.kind === 'tool';

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/55"
            onClick={onClose}
            aria-hidden="true"
          />
          <div
            className="relative z-10 w-[280px] max-w-[85vw] h-full bg-[var(--bg-subtle)] flex flex-col"
            style={{ borderInlineEnd: 'var(--border)', boxShadow: 'var(--shadow-lg)' }}
          >
            <button
              type="button"
              onClick={() => {
                hapticTick();
                onClose();
              }}
              aria-label="Close navigation menu"
              className="absolute top-2.5 end-2.5 z-20 p-2 min-w-[44px] min-h-[44px] inline-flex items-center justify-center bg-[var(--surface)] jk-tactile-sm cursor-pointer"
              style={{ borderRadius: 'var(--radius-sm)' }}
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
            <Sidebar
              route={route}
              onNavigate={onNavigate}
              onOpenSearch={onOpenSearch}
              compactDrawer
              onCloseDrawer={onClose}
            />
          </div>
        </div>
      )}

      {/* GHOSTKIT Depth Glass 2.0 Floating Pill Bottom Nav */}
      {!isToolScreen && (
        <nav
          ref={navRef}
          aria-label="Mobile quick navigation"
          className="lg:hidden fixed bottom-4 inset-x-4 z-40 h-16 flex items-center justify-around px-3 rounded-full gk-glass-chrome gk-nav-pill"
          style={{
            backgroundColor: 'var(--nav-pill-bg)',
            border: 'var(--border)',
            boxShadow: 'var(--shadow-lg)',
            marginBottom: 'env(safe-area-inset-bottom)'
          }}
        >
          <button
            type="button"
            data-tap="nav"
            data-active={route.kind === 'home' ? 'true' : 'false'}
            onClick={() => onNavigate('/')}
            className="flex flex-col items-center justify-center gap-0.5 min-w-[48px] min-h-[48px] text-[11px] font-bold cursor-pointer"
            style={{ color: route.kind === 'home' ? 'var(--accent-sky)' : 'var(--ink-muted)' }}
          >
            <Home className="w-5 h-5" aria-hidden="true" />
            <span>{t('nav.home')}</span>
          </button>

          <button
            type="button"
            data-tap="nav"
            onClick={onOpenSearch}
            className="flex flex-col items-center justify-center gap-0.5 min-w-[48px] min-h-[48px] text-[11px] font-bold cursor-pointer text-[var(--ink-muted)]"
          >
            <Search className="w-5 h-5" aria-hidden="true" />
            <span>Search</span>
          </button>

          <button
            type="button"
            data-tap="fab"
            onClick={() => {
              if (onOpenFilePicker) onOpenFilePicker();
              else onNavigate('/');
            }}
            aria-label="Pick one or multiple files"
            className="-mt-6 w-14 h-14 rounded-full flex items-center justify-center text-[#06070d] font-extrabold cursor-pointer"
            style={{
              background: 'var(--accent-gradient)',
              boxShadow: '0 8px 24px rgba(34, 228, 255, 0.35)'
            }}
          >
            <Plus className="w-6 h-6" strokeWidth={2.75} aria-hidden="true" />
          </button>

          <button
            type="button"
            data-tap="nav"
            data-active={route.kind === 'favorites' ? 'true' : 'false'}
            onClick={() => onNavigate('/favorites/')}
            className="flex flex-col items-center justify-center gap-0.5 min-w-[48px] min-h-[48px] text-[11px] font-bold cursor-pointer"
            style={{ color: route.kind === 'favorites' ? 'var(--accent-sky)' : 'var(--ink-muted)' }}
          >
            <Star className="w-5 h-5" aria-hidden="true" />
            <span>{t('nav.favorites')}</span>
          </button>

          <button
            type="button"
            data-tap="nav"
            data-active={route.kind === 'settings' ? 'true' : 'false'}
            onClick={() => onNavigate('/settings/')}
            className="flex flex-col items-center justify-center gap-0.5 min-w-[48px] min-h-[48px] text-[11px] font-bold cursor-pointer"
            style={{ color: route.kind === 'settings' ? 'var(--accent-sky)' : 'var(--ink-muted)' }}
          >
            <Settings className="w-5 h-5" aria-hidden="true" />
            <span>{t('nav.settings')}</span>
          </button>
        </nav>
      )}
    </>
  );
}
