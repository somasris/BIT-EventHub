import { useQuery } from '@tanstack/react-query';
import { Award, CheckCircle2, ClipboardList, Clock, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AlertBanner } from '../../components/AlertBanner';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { webEnv } from '../../services/env';
import { adminParticipationApi } from '../../services/phase5Api';

export function AdminParticipationPage() {
  useDocumentTitle(`Participation Overview — ${webEnv.appName}`);

  const summaryQuery = useQuery({
    queryKey: ['admin', 'participation', 'summary'],
    queryFn: () => adminParticipationApi.summary(),
  });

  const data = summaryQuery.data;
  const counts = data?.counts;

  const statCards = [
    {
      label: 'Total Records',
      value: counts?.total ?? '—',
      icon: ClipboardList,
      accent: 'text-slate-900 dark:text-white',
    },
    {
      label: 'Interested',
      value: counts?.INTERESTED ?? '—',
      icon: Clock,
      accent: 'text-sky-700 dark:text-sky-300',
    },
    {
      label: 'Registered',
      value: counts?.REGISTERED ?? '—',
      icon: Users,
      accent: 'text-slate-700 dark:text-slate-200',
    },
    {
      label: 'Participating',
      value: counts?.PARTICIPATING ?? '—',
      icon: Award,
      accent: 'text-amber-700 dark:text-amber-300',
    },
    {
      label: 'Completed',
      value: counts?.COMPLETED ?? '—',
      icon: CheckCircle2,
      accent: 'text-emerald-700 dark:text-emerald-300',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Admin Overview
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
            Participation Overview
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Aggregate member participation counts and events with the highest member engagement.
          </p>
        </div>

        <Link
          to="/admin/participation/records"
          className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
        >
          View Participation Records →
        </Link>
      </div>

      {summaryQuery.error ? (
        <AlertBanner variant="error">
          {summaryQuery.error instanceof Error
            ? summaryQuery.error.message
            : 'Unable to load participation summary.'}
        </AlertBanner>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="surface-card p-5">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span className="text-xs font-medium uppercase tracking-wider">{card.label}</span>
                <Icon className="h-4 w-4" />
              </div>
              <p className={`mt-2 text-3xl font-bold ${card.accent}`}>
                {summaryQuery.isLoading ? '…' : card.value}
              </p>
            </div>
          );
        })}
      </div>

      <section className="surface-card space-y-4 p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Top Events by Member Participation
          </h2>
          <Link
            to="/admin/participation/records"
            className="text-xs font-medium text-slate-700 hover:underline dark:text-slate-300"
          >
            Filter all records →
          </Link>
        </div>

        {summaryQuery.isLoading ? (
          <div className="h-32 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
        ) : (data?.topEvents.length ?? 0) === 0 ? (
          <p className="text-sm text-slate-600 dark:text-slate-400">
            No participation records recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm dark:divide-slate-800">
              <thead className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-2.5 pr-4">Event</th>
                  <th className="py-2.5 pr-4">Category</th>
                  <th className="py-2.5 text-right">Active Participants</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                {data!.topEvents.map((row) => (
                  <tr key={row.eventId ?? row.eventTitle}>
                    <td className="py-3 pr-4 font-medium text-slate-900 dark:text-white">
                      {row.eventTitle}
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-500 dark:text-slate-400">
                      {row.categoryName ?? 'Uncategorized'}
                    </td>
                    <td className="py-3 text-right font-semibold text-emerald-700 dark:text-emerald-300">
                      {row.participantCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
