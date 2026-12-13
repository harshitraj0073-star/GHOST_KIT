import { ShieldCheck } from 'lucide-react';

export function ContactPage() {
  return (
    <div className="px-4 sm:px-8 py-6 sm:py-8 max-w-4xl mx-auto space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl sm:text-4xl font-black uppercase tracking-tight">
          GHOSTKIT Info
        </h1>
        <p className="text-sm sm:text-base text-[var(--ink-muted)]">
          100% offline Android utility toolbox. No accounts, no servers, no internet permission.
        </p>
      </header>

      <section className="p-6 jk-surface space-y-3">
        <div className="flex items-center gap-2.5 text-[#22c55e]">
          <ShieldCheck className="w-5 h-5" aria-hidden="true" />
          <h2 className="text-lg font-extrabold uppercase tracking-tight">
            Built for Privacy
          </h2>
        </div>
        <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
          Every tool in GHOSTKIT runs locally on your device. Saved files go directly to your
          phone&apos;s Downloads/GHOSTKIT folder.
        </p>
      </section>
    </div>
  );
}
