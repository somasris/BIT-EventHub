import { Bookmark, Calendar, Compass, KeyRound, UserCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AlertBanner } from '../../components/AlertBanner';
import { AccountStatusBadge, RoleBadge } from '../../components/StatusBadges';
import { useAuth } from '../../features/auth/useAuth';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { webEnv } from '../../services/env';
import { formatYearLabel } from '../../utils/formHelpers';

const UPCOMING_MEMBER_MODULES = [
  {
    icon: Compass,
    title: 'Event Discovery & Filters',
    phase: 'Phase 2',
    description: 'Browse verified hackathons, workshops, and coding contests.',
  },
  {
    icon: Bookmark,
    title: 'Saved Events & Participation',
    phase: 'Phase 3',
    description: 'Bookmark events, track registrations, and suggest announcements.',
  },
  {
    icon: Calendar,
    title: 'Calendars & Team Formation',
    phase: 'Phases 6–7',
    description: 'Sync deadlines and team up with fellow BIT members.',
  },
] as const;

export function MemberDashboardPage() {
  useDocumentTitle(`Member Dashboard — ${webEnv.appName}`);
  const { user } = useAuth();

  if (!user) {
    return null;
  }

  return (
    <div className="space-y-6">
      {user.mustChangePassword ? (
        <AlertBanner variant="warning" title="Password Update Required">
          Your account was provisioned with a temporary credential. Please{' '}
          <Link to="/profile#security" className="font-semibold underline">
            update your password in Profile settings
          </Link>
          .
        </AlertBanner>
      ) : null}

      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
              Member Portal • Phase 1
            </p>
            <h1 className="mt-1 text-2xl font-bold text-white">Welcome back, {user.name}</h1>
            <p className="mt-1 text-sm text-slate-400">
              {user.profile
                ? `${user.profile.department} • ${formatYearLabel(user.profile.yearOfStudy)}`
                : user.email}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <RoleBadge role={user.role} />
            <AccountStatusBadge status={user.status} />
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <Link
            to="/profile"
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-500 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-400"
          >
            <UserCheck className="h-4 w-4" />
            Manage Member Profile
          </Link>
          {user.mustChangePassword ? (
            <Link
              to="/profile#security"
              className="inline-flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/15 px-4 py-2 text-sm font-medium text-amber-200 hover:bg-amber-500/25"
            >
              <KeyRound className="h-4 w-4" />
              Change Temporary Password
            </Link>
          ) : null}
          {user.role === 'ADMIN' ? (
            <Link
              to="/admin"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700"
            >
              Open Admin Console
            </Link>
          ) : null}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">Upcoming Portal Modules</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {UPCOMING_MEMBER_MODULES.map((mod) => {
            const Icon = mod.icon;
            return (
              <article
                key={mod.title}
                className="rounded-xl border border-slate-800 bg-slate-900/40 p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800 text-indigo-300">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
                    {mod.phase}
                  </span>
                </div>
                <h3 className="mt-3 text-base font-semibold text-white">{mod.title}</h3>
                <p className="mt-1 text-sm text-slate-400">{mod.description}</p>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
