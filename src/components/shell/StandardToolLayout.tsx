import type { ReactNode } from 'react';

export interface StandardToolLayoutProps {
  title: string;
  description?: string;
  badge?: string;
  actions?: ReactNode;
  children: ReactNode;
}

export function StandardToolLayout({
  title,
  description,
  badge,
  actions,
  children
}: StandardToolLayoutProps) {
  return (
    <div className="w-full max-w-6xl mx-auto px-3 sm:px-6 py-4 space-y-4 min-w-0">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg sm:text-xl font-black tracking-tight">{title}</h2>
            {badge && (
              <span className="jk-pill jk-pill-mint text-[10px] uppercase">{badge}</span>
            )}
          </div>
          {description && (
            <p className="text-xs sm:text-sm text-[var(--ink-muted)]">{description}</p>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </header>
      <div className="min-w-0 max-w-full">{children}</div>
    </div>
  );
}
