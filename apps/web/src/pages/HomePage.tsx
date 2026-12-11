import { ApiStatusCard } from '../components/ApiStatusCard';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { webEnv } from '../services/env';

const PLANNED_PILLARS = [
  {
    title: 'Public Event Discovery',
    description: 'Browse and filter verified technical events without requiring an account.',
    phase: 'Planned (MVP)',
  },
  {
    title: 'Member Portal',
    description:
      'Approval-gated member accounts for saving events, suggesting announcements, and tracking participation.',
    phase: 'Planned (MVP)',
  },
  {
    title: 'Admin Review & AI Extraction',
    description:
      'Collect emails, PDFs, posters, URLs, and spreadsheets with human-verified publishing.',
    phase: 'Planned (Phases 3-4)',
  },
] as const;

export function HomePage() {
  useDocumentTitle(`${webEnv.appName} — Phase 0 Foundation`);

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-widest text-indigo-400">
          Phase 0 • Project Foundation
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
          {webEnv.appName}
        </h1>
        <p className="max-w-2xl text-base text-slate-300">
          Monorepo foundation, shared validation contracts, Express 5 REST API, and React + Vite
          application shell are active and ready for Phase 1 implementation.
        </p>
      </section>

      <ApiStatusCard />

      <section aria-labelledby="roadmap-preview-heading" className="space-y-4">
        <h2 id="roadmap-preview-heading" className="text-lg font-semibold text-white">
          Platform Capabilities Overview
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          {PLANNED_PILLARS.map((pillar) => (
            <article
              key={pillar.title}
              className="rounded-xl border border-slate-800 bg-slate-900/50 p-5"
            >
              <span className="inline-block rounded bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-300">
                {pillar.phase}
              </span>
              <h3 className="mt-3 text-base font-semibold text-white">{pillar.title}</h3>
              <p className="mt-1.5 text-sm text-slate-400">{pillar.description}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
