import { useQuery } from '@tanstack/react-query';
import { Clock, FileText, ShieldAlert, UserCheck, UserPlus, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { adminMembersApi } from '../../services/authApi';
import { webEnv } from '../../services/env';

export function AdminDashboardPage() {
  useDocumentTitle(`Admin Console — ${webEnv.appName}`);

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'members', 'summary'],
    queryFn: () => adminMembersApi.list({ page: 1, pageSize: 5 }),
  });

  const counts = data?.counts;

  const statCards = [
    { label: 'Total Members', value: counts?.total ?? '—', icon: Users, accent: 'text-slate-200' },
    {
      label: 'Pending Approval',
      value: counts?.PENDING_APPROVAL ?? '—',
      icon: Clock,
      accent: 'text-amber-300',
    },
    {
      label: 'Active Members',
      value: counts?.ACTIVE ?? '—',
      icon: UserCheck,
      accent: 'text-emerald-300',
    },
    {
      label: 'Suspended',
      value: counts?.SUSPENDED ?? '—',
      icon: ShieldAlert,
      accent: 'text-orange-300',
    },
  ];

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
            Administration • Phase 1
          </p>
          <h1 className="mt-1 text-2xl font-bold text-white">Admin Console</h1>
          <p className="mt-1 text-sm text-slate-400">
            Review member registrations, create accounts, manage roles, and inspect audit trails.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            to="/admin/members?status=PENDING_APPROVAL"
            className="inline-flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/15 px-4 py-2 text-sm font-medium text-amber-200 hover:bg-amber-500/25"
          >
            <Clock className="h-4 w-4" />
            Pending Approvals ({counts?.PENDING_APPROVAL ?? 0})
          </Link>
          <Link
            to="/admin/members"
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-500 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-400"
          >
            <UserPlus className="h-4 w-4" />
            Manage Members
          </Link>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-xl border border-slate-800 bg-slate-900/60 p-5"
            >
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-xs font-medium uppercase tracking-wider">{card.label}</span>
                <Icon className="h-4 w-4" />
              </div>
              <p className={`mt-2 text-3xl font-bold ${card.accent}`}>
                {isLoading ? '…' : card.value}
              </p>
            </div>
          );
        })}
      </section>

      <section className="rounded-xl border border-slate-800 bg-slate-900/40 p-6">
        <div className="flex items-start gap-3">
          <FileText className="mt-0.5 h-5 w-5 text-indigo-400" />
          <div>
            <h2 className="text-base font-semibold text-white">
              Event Publishing &amp; AI Ingestion (Phases 2–4)
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Event CRUD, email/PDF/poster/URL/CSV ingestion, and AI extraction review queues will
              appear in this console in Phases 2 and 4.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
