import { ArrowRight, Lock, ShieldCheck, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ApiStatusCard } from '../components/ApiStatusCard';
import { useAuth } from '../features/auth/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { webEnv } from '../services/env';

const PHASE_1_HIGHLIGHTS = [
  {
    icon: Users,
    title: 'Approval-Gated Member Portal',
    description:
      'Self-register as a BIT group member with department and skill tags. Admins review and approve accounts before portal access.',
    status: 'Active in Phase 1',
  },
  {
    icon: ShieldCheck,
    title: 'Admin Member Governance',
    description:
      'Admins manage approvals, account creation, temporary credentials, role assignments, suspensions, and audit trails.',
    status: 'Active in Phase 1',
  },
  {
    icon: Lock,
    title: 'Event Discovery & AI Extraction',
    description:
      'Public event catalog, member participation tracking, and multi-source AI ingestion begin in Phases 2–4.',
    status: 'Upcoming (Phases 2–4)',
  },
] as const;

export function HomePage() {
  useDocumentTitle(`${webEnv.appName} — Home`);
  const { isAuthenticated, isAdmin } = useAuth();

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/40 p-8 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-widest text-indigo-400">
          BIT Event Hub • Phase 1
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Centralized Technical Events &amp; BIT Member Portal
        </h1>
        <p className="mt-3 max-w-2xl text-base text-slate-300">
          Public technical event discovery combined with an approval-gated BIT member workspace and
          administrator-verified event publishing.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          {isAuthenticated ? (
            <>
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-500 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-400"
              >
                Go to Member Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
              {isAdmin ? (
                <Link
                  to="/admin/members"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-100 transition hover:bg-slate-700"
                >
                  Open Admin Member Management
                </Link>
              ) : null}
            </>
          ) : (
            <>
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-500 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-400"
              >
                Register as BIT Member
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-100 transition hover:bg-slate-700"
              >
                Sign In
              </Link>
            </>
          )}
        </div>
      </section>

      <section aria-labelledby="platform-pillars-heading" className="grid gap-4 md:grid-cols-3">
        <h2 id="platform-pillars-heading" className="sr-only">
          Platform Capabilities
        </h2>
        {PHASE_1_HIGHLIGHTS.map((item) => {
          const Icon = item.icon;
          return (
            <article
              key={item.title}
              className="rounded-xl border border-slate-800 bg-slate-900/50 p-5"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-300">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="rounded bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-300">
                  {item.status}
                </span>
              </div>
              <h3 className="mt-4 text-base font-semibold text-white">{item.title}</h3>
              <p className="mt-1.5 text-sm text-slate-400">{item.description}</p>
            </article>
          );
        })}
      </section>

      <ApiStatusCard />
    </div>
  );
}
