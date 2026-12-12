import { useQuery } from '@tanstack/react-query';
import {
  Archive,
  Calendar,
  CheckCircle2,
  Clock,
  FileEdit,
  Plus,
  ShieldAlert,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { EventStatusBadge } from '../../components/EventBadges';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { adminMembersApi } from '../../services/authApi';
import { webEnv } from '../../services/env';
import { adminEventsApi } from '../../services/eventsApi';
import { formatDateTimeDisplay, formatShortDate } from '../../utils/dateHelpers';

export function AdminDashboardPage() {
  useDocumentTitle(`Admin Console — ${webEnv.appName}`);

  const membersQuery = useQuery({
    queryKey: ['admin', 'members', 'summary'],
    queryFn: () => adminMembersApi.list({ page: 1, pageSize: 5 }),
  });

  const eventsDashboardQuery = useQuery({
    queryKey: ['admin', 'events', 'dashboard'],
    queryFn: () => adminEventsApi.dashboard(),
  });

  const memberCounts = membersQuery.data?.counts;
  const eventDashboard = eventsDashboardQuery.data;
  const eventCounts = eventDashboard?.counts;

  const eventStats = [
    {
      label: 'Total Events',
      value: eventCounts?.total ?? '—',
      icon: Calendar,
      accent: 'text-slate-900 dark:text-white',
    },
    {
      label: 'Published Events',
      value: eventCounts?.PUBLISHED ?? '—',
      icon: CheckCircle2,
      accent: 'text-emerald-700 dark:text-emerald-300',
    },
    {
      label: 'Draft Events',
      value: eventCounts?.DRAFT ?? '—',
      icon: FileEdit,
      accent: 'text-amber-700 dark:text-amber-300',
    },
    {
      label: 'Archived Events',
      value: eventCounts?.ARCHIVED ?? '—',
      icon: Archive,
      accent: 'text-slate-600 dark:text-slate-300',
    },
    {
      label: 'Deadlines (14d)',
      value: eventCounts?.upcomingDeadlines ?? '—',
      icon: Clock,
      accent: 'text-rose-700 dark:text-rose-300',
    },
  ];

  const memberStats = [
    {
      label: 'Total Members',
      value: memberCounts?.total ?? '—',
      icon: Users,
      accent: 'text-slate-800 dark:text-slate-200',
    },
    {
      label: 'Pending Approval',
      value: memberCounts?.PENDING_APPROVAL ?? '—',
      icon: Clock,
      accent: 'text-amber-700 dark:text-amber-300',
    },
    {
      label: 'Active Members',
      value: memberCounts?.ACTIVE ?? '—',
      icon: UserCheck,
      accent: 'text-emerald-700 dark:text-emerald-300',
    },
    {
      label: 'Suspended',
      value: memberCounts?.SUSPENDED ?? '—',
      icon: ShieldAlert,
      accent: 'text-orange-300',
    },
  ];

  return (
    <div className="space-y-8">
      <section className="surface-card flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Administration • Phase 2
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">Admin Console</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Manage technical events, categories, member registrations, and account governance.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            to="/admin/events/new"
            className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            <Plus className="h-4 w-4" />
            Create Event
          </Link>
          <Link
            to="/admin/extractions"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-100 px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-200/80 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            Smart Extraction
          </Link>
          <Link
            to="/admin/suggestions"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Event Suggestions
          </Link>
          <Link
            to="/admin/participation"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Participation Overview
          </Link>
          <Link
            to="/admin/experiences"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Moderate Experiences
          </Link>
          <Link
            to="/admin/analytics"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-100 px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-200/80 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            Platform Analytics
          </Link>
          <Link
            to="/admin/events"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Manage Events
          </Link>
          <Link
            to="/admin/members"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <UserPlus className="h-4 w-4" />
            Manage Members
          </Link>
        </div>
      </section>

      {/* Admin Event Dashboard */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Event Publishing Overview
          </h2>
          <Link
            to="/admin/events"
            className="text-xs font-medium text-slate-700 hover:underline dark:text-slate-300"
          >
            View all events →
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {eventStats.map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.label} className="surface-card p-5">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                  <span className="text-xs font-medium uppercase tracking-wider">{card.label}</span>
                  <Icon className="h-4 w-4" />
                </div>
                <p className={`mt-2 text-3xl font-bold ${card.accent}`}>
                  {eventsDashboardQuery.isLoading ? '…' : card.value}
                </p>
              </div>
            );
          })}
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="surface-card p-5">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Upcoming Registration Deadlines
            </h3>
            {(eventDashboard?.upcomingDeadlineEvents.length ?? 0) === 0 ? (
              <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
                No published events closing within the next 14 days.
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5 text-sm">
                {eventDashboard!.upcomingDeadlineEvents.map((ev) => (
                  <li
                    key={ev.id}
                    className="surface-subtle flex items-center justify-between gap-3 p-3"
                  >
                    <div className="min-w-0">
                      <Link
                        to={`/admin/events/${ev.id}/edit`}
                        className="block truncate font-medium text-slate-900 hover:text-slate-700 dark:text-white dark:hover:text-white"
                      >
                        {ev.title}
                      </Link>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Deadline: {formatDateTimeDisplay(ev.registrationDeadline)}
                      </p>
                    </div>
                    <EventStatusBadge status={ev.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="surface-card p-5">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Recently Added Events
            </h3>
            {(eventDashboard?.recentEvents.length ?? 0) === 0 ? (
              <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
                No events created yet.
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5 text-sm">
                {eventDashboard!.recentEvents.map((ev) => (
                  <li
                    key={ev.id}
                    className="surface-subtle flex items-center justify-between gap-3 p-3"
                  >
                    <div className="min-w-0">
                      <Link
                        to={`/admin/events/${ev.id}/edit`}
                        className="block truncate font-medium text-slate-900 hover:text-slate-700 dark:text-white dark:hover:text-white"
                      >
                        {ev.title}
                      </Link>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {ev.category.name} • Added {formatShortDate(ev.createdAt)}
                      </p>
                    </div>
                    <EventStatusBadge status={ev.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Member Summary */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Member Overview</h2>
          <Link
            to="/admin/members?status=PENDING_APPROVAL"
            className="text-xs font-medium text-amber-700 hover:underline dark:text-amber-300"
          >
            Pending approvals ({memberCounts?.PENDING_APPROVAL ?? 0}) →
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {memberStats.map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.label} className="surface-card p-5">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                  <span className="text-xs font-medium uppercase tracking-wider">{card.label}</span>
                  <Icon className="h-4 w-4" />
                </div>
                <p className={`mt-2 text-3xl font-bold ${card.accent}`}>
                  {membersQuery.isLoading ? '…' : card.value}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
