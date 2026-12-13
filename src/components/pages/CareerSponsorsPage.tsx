import { ShieldCheck, Sparkles } from 'lucide-react';

export function CareerSponsorsPage() {
  return (
    <div className="px-4 sm:px-8 py-6 sm:py-8 max-w-4xl mx-auto space-y-6">
      <header className="space-y-2">
        <span className="jk-pill jk-pill-yellow">
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          <span>548+ Local Tools · 100% Offline</span>
        </span>
        <h1 className="text-2xl sm:text-4xl font-black uppercase tracking-tight">
          About GHOSTKIT
        </h1>
        <p className="text-sm sm:text-base text-[var(--ink-muted)]">
          Your private, on-device utility toolbox. Every photo, PDF, audio, and file tool runs
          100% locally on your phone with zero internet permission.
        </p>
      </header>

      <section className="p-6 jk-surface space-y-3">
        <div className="flex items-center gap-2.5 text-[#22c55e]">
          <ShieldCheck className="w-5 h-5" aria-hidden="true" />
          <h2 className="text-lg font-extrabold uppercase tracking-tight">
            Zero Servers · Zero Tracking
          </h2>
        </div>
        <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
          All processing happens directly on your device. Nothing is ever uploaded, logged, or
          shared.
        </p>
      </section>
    </div>
  );
}
