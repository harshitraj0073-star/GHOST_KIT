import { useT } from '../../i18n';

export interface FooterProps {
  onNavigate: (canonicalPath: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const { t } = useT();

  return (
    <footer
      className="mt-auto px-4 sm:px-6 py-4 bg-[var(--bg-subtle)] text-xs text-[var(--ink-muted)] pb-28 lg:pb-4"
      style={{ borderBlockStart: 'var(--border)' }}
    >
      <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-bold text-[var(--ink)]">GHOSTKIT</span>
          <span>·</span>
          <span className="font-mono-jk">100% Offline • Zero Uploads</span>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-semibold">
          <button
            type="button"
            onClick={() => onNavigate('/privacy/')}
            className="hover:underline cursor-pointer"
          >
            {t('nav.privacy')}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/settings/')}
            className="hover:underline cursor-pointer"
          >
            {t('nav.settings')}
          </button>
        </div>
      </div>
    </footer>
  );
}
