import { getEventRegistrationStatus } from '@bit-event-hub/shared';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  Award,
  BookOpen,
  Bookmark,
  Calendar,
  Clock,
  Compass,
  FilePlus2,
  KeyRound,
  MessageSquarePlus,
  Sparkles,
  Trophy,
  UserCheck,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { AlertBanner } from '../../components/AlertBanner';
import { EventCard, EventCardSkeleton } from '../../components/EventCard';
import {
  AchievementLevelBadge,
  EventModeBadge,
  ExperienceModerationBadge,
  ExperienceStatusBadge,
  RegistrationStatusBadge,
  SuggestionStatusBadge,
} from '../../components/EventBadges';
import { AccountStatusBadge, RoleBadge } from '../../components/StatusBadges';
import { useAuth } from '../../features/auth/useAuth';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { webEnv } from '../../services/env';
import { memberPortalApi } from '../../services/memberPortalApi';
import { formatDateTimeDisplay, formatShortDate } from '../../utils/dateHelpers';
import { formatYearLabel } from '../../utils/formHelpers';

export function MemberDashboardPage() {
  useDocumentTitle(`Member Dashboard — ${webEnv.appName}`);
  const { user } = useAuth();

  const dashboardQuery = useQuery({
    queryKey: ['member', 'dashboard'],
    queryFn: () => memberPortalApi.dashboard(),
    enabled: Boolean(user),
  });

  if (!user) {
    return null;
  }

  const data = dashboardQuery.data;
  const counts = data?.counts;

  const statCards = [
    {
      label: 'Published Events',
      value: counts?.totalPublishedEvents ?? '—',
      icon: Compass,
      accent: 'text-slate-900 dark:text-white',
      to: '/events',
    },
    {
      label: 'Upcoming Events',
      value: counts?.upcomingEventsCount ?? '—',
      icon: Calendar,
      accent: 'text-slate-700 dark:text-slate-200',
      to: '/events?timeline=UPCOMING',
    },
    {
      label: 'Saved Events',
      value: counts?.savedEventsCount ?? '—',
      icon: Bookmark,
      accent: 'text-emerald-700 dark:text-emerald-300',
      to: '/saved-events',
    },
    {
      label: 'Closing Soon',
      value: counts?.closingSoonCount ?? '—',
      icon: Clock,
      accent: 'text-rose-700 dark:text-rose-300',
      to: '/events?timeline=CLOSING_SOON',
    },
  ];

  return (
    <div className="space-y-8">
      {user.mustChangePassword ? (
        <AlertBanner variant="warning" title="Password Update Required">
          Your account was provisioned with a temporary credential. Please{' '}
          <Link to="/profile#security" className="font-semibold underline">
            update your password in Profile settings
          </Link>
          .
        </AlertBanner>
      ) : null}

      {/* Hero Welcome + Quick Access */}
      <section className="surface-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Member Portal • Personal Workspace
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
              Welcome back, {user.name}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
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
            to="/saved-events"
            className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            <Bookmark className="h-4 w-4" />
            Saved Events
          </Link>
          <Link
            to="/calendar"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Calendar className="h-4 w-4 text-slate-700 dark:text-slate-200" />
            Event Calendar
          </Link>
          <Link
            to="/suggestions/new"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <MessageSquarePlus className="h-4 w-4 text-emerald-700 dark:text-emerald-300" />
            Suggest an Event
          </Link>
          <Link
            to="/suggestions"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <FilePlus2 className="h-4 w-4 text-amber-600 dark:text-amber-300" />
            My Suggestions ({counts?.mySuggestionsCount ?? 0})
          </Link>
          <Link
            to="/teams/discover"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Users className="h-4 w-4 text-sky-600 dark:text-sky-300" />
            Find a Team
          </Link>
          <Link
            to="/participation"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Award className="h-4 w-4 text-emerald-700 dark:text-emerald-300" />
            My Participation
          </Link>
          <Link
            to="/achievements"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Trophy className="h-4 w-4 text-amber-600 dark:text-amber-300" />
            My Achievements
          </Link>
          <Link
            to="/experiences/mine"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <BookOpen className="h-4 w-4 text-slate-700 dark:text-slate-200" />
            My Experiences
          </Link>
          <Link
            to="/profile"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <UserCheck className="h-4 w-4" />
            Profile
          </Link>
          {user.mustChangePassword ? (
            <Link
              to="/profile#security"
              className="inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-800 hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25"
            >
              <KeyRound className="h-4 w-4" />
              Change Temporary Password
            </Link>
          ) : null}
          {user.role === 'ADMIN' ? (
            <Link
              to="/admin"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-100 px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-200/80 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              Open Admin Console
            </Link>
          ) : null}
        </div>
      </section>

      {dashboardQuery.error ? (
        <AlertBanner variant="error" title="Unable to load dashboard">
          {dashboardQuery.error instanceof Error
            ? dashboardQuery.error.message
            : 'Failed to load member dashboard summary.'}
        </AlertBanner>
      ) : null}

      {/* Summary Stats */}
      <section aria-label="Dashboard summary" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              to={card.to}
              className="surface-card p-5 transition hover:border-slate-400 dark:hover:border-slate-600"
            >
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span className="text-xs font-medium uppercase tracking-wider">{card.label}</span>
                <Icon className="h-4 w-4" />
              </div>
              <p className={`mt-2 text-3xl font-bold ${card.accent}`}>
                {dashboardQuery.isLoading ? '…' : card.value}
              </p>
            </Link>
          );
        })}
      </section>

      {/* Closing Soon & Happening Soon */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="surface-card p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
              <Clock className="h-4 w-4 text-rose-600 dark:text-rose-400" />
              Closing Soon
            </h2>
            <Link
              to="/events?timeline=CLOSING_SOON"
              className="text-xs font-medium text-slate-700 hover:underline dark:text-slate-300"
            >
              Explore closing soon →
            </Link>
          </div>
          {dashboardQuery.isLoading ? (
            <div className="mt-4 space-y-2.5">
              <div className="h-14 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
              <div className="h-14 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
            </div>
          ) : (data?.closingSoon.length ?? 0) === 0 ? (
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
              No published events have registration deadlines closing in the next 7 days.
            </p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {data!.closingSoon.map((ev) => (
                <li
                  key={ev.id}
                  className="surface-subtle flex items-center justify-between gap-3 p-3"
                >
                  <div className="min-w-0">
                    <Link
                      to={`/events/${ev.slug}`}
                      className="block truncate text-sm font-medium text-slate-900 hover:text-slate-700 dark:text-white dark:hover:text-white"
                    >
                      {ev.title}
                    </Link>
                    <p className="text-xs text-rose-700 dark:text-rose-300">
                      Deadline: {formatDateTimeDisplay(ev.registrationDeadline)}
                    </p>
                  </div>
                  <RegistrationStatusBadge status={getEventRegistrationStatus(ev)} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="surface-card p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
              <Sparkles className="h-4 w-4 text-slate-700 dark:text-slate-300" />
              Happening Soon
            </h2>
            <Link
              to="/calendar"
              className="text-xs font-medium text-slate-700 hover:underline dark:text-slate-300"
            >
              Open calendar →
            </Link>
          </div>
          {dashboardQuery.isLoading ? (
            <div className="mt-4 space-y-2.5">
              <div className="h-14 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
              <div className="h-14 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
            </div>
          ) : (data?.happeningSoon.length ?? 0) === 0 ? (
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
              No events starting within the next 14 days.
            </p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {data!.happeningSoon.map((ev) => (
                <li
                  key={ev.id}
                  className="surface-subtle flex items-center justify-between gap-3 p-3"
                >
                  <div className="min-w-0">
                    <Link
                      to={`/events/${ev.slug}`}
                      className="block truncate text-sm font-medium text-slate-900 hover:text-slate-700 dark:text-white dark:hover:text-white"
                    >
                      {ev.title}
                    </Link>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Starts: {formatDateTimeDisplay(ev.eventStartDate)}
                    </p>
                  </div>
                  <EventModeBadge mode={ev.mode} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Upcoming Opportunities */}
      <section aria-labelledby="upcoming-opps-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2
            id="upcoming-opps-heading"
            className="text-lg font-semibold text-slate-900 dark:text-white"
          >
            Upcoming Opportunities
          </h2>
          <Link
            to="/events?timeline=UPCOMING"
            className="text-xs font-medium text-slate-700 hover:underline dark:text-slate-300"
          >
            View all upcoming →
          </Link>
        </div>

        {dashboardQuery.isLoading ? (
          <div className="grid gap-4 md:grid-cols-3">
            <EventCardSkeleton />
            <EventCardSkeleton />
            <EventCardSkeleton />
          </div>
        ) : (data?.upcomingOpportunities.length ?? 0) === 0 ? (
          <div className="surface-card p-6 text-sm text-slate-600 dark:text-slate-400">
            No upcoming published events with scheduled dates right now.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {data!.upcomingOpportunities.slice(0, 3).map((ev) => (
              <EventCard key={ev.id} event={ev} />
            ))}
          </div>
        )}
      </section>

      {/* Recently Added */}
      <section aria-labelledby="recently-added-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2
            id="recently-added-heading"
            className="text-lg font-semibold text-slate-900 dark:text-white"
          >
            Recently Added
          </h2>
          <Link
            to="/events?sortBy=publishedAt&sortOrder=desc"
            className="text-xs font-medium text-slate-700 hover:underline dark:text-slate-300"
          >
            Browse recently published →
          </Link>
        </div>

        {dashboardQuery.isLoading ? (
          <div className="grid gap-4 md:grid-cols-3">
            <EventCardSkeleton />
            <EventCardSkeleton />
            <EventCardSkeleton />
          </div>
        ) : (data?.recentlyAdded.length ?? 0) === 0 ? (
          <div className="surface-card p-6 text-sm text-slate-600 dark:text-slate-400">
            No published events yet.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {data!.recentlyAdded.slice(0, 3).map((ev) => (
              <EventCard key={ev.id} event={ev} />
            ))}
          </div>
        )}
      </section>

      {/* My Activity */}
      <section aria-labelledby="my-activity-heading" className="space-y-4">
        <div className="flex items-center gap-2">
          <Activity className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
          <h2
            id="my-activity-heading"
            className="text-lg font-semibold text-slate-900 dark:text-white"
          >
            My Activity
          </h2>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Saved Events */}
          <div className="surface-card p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Saved Events
              </h3>
              <Link
                to="/saved-events"
                className="text-xs text-slate-700 hover:underline dark:text-slate-300"
              >
                View all →
              </Link>
            </div>
            {(data?.myActivity.recentSavedEvents.length ?? 0) === 0 ? (
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
                You have not saved any events yet. Bookmark events while browsing to track them
                here.
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {data!.myActivity.recentSavedEvents.map((saved) => (
                  <li key={saved.id} className="surface-subtle p-3">
                    {saved.isAvailable ? (
                      <Link
                        to={`/events/${saved.event.slug}`}
                        className="block truncate text-sm font-medium text-slate-900 hover:text-slate-700 dark:text-white dark:hover:text-white"
                      >
                        {saved.event.title}
                      </Link>
                    ) : (
                      <p className="truncate text-sm font-medium text-slate-700 dark:text-slate-300">
                        {saved.event.title} ({saved.event.status})
                      </p>
                    )}
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Reg deadline: {formatShortDate(saved.event.registrationDeadline)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Submitted Suggestions */}
          <div className="surface-card p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Submitted Suggestions
              </h3>
              <Link
                to="/suggestions"
                className="text-xs text-slate-700 hover:underline dark:text-slate-300"
              >
                View all →
              </Link>
            </div>
            {(data?.myActivity.recentSuggestions.length ?? 0) === 0 ? (
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
                Know an event missing from the hub?{' '}
                <Link
                  to="/suggestions/new"
                  className="text-slate-700 hover:underline dark:text-slate-300"
                >
                  Suggest an event
                </Link>
                .
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {data!.myActivity.recentSuggestions.map((sug) => (
                  <li
                    key={sug.id}
                    className="surface-subtle flex items-center justify-between gap-2 p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                        {sug.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Submitted {formatShortDate(sug.createdAt)}
                      </p>
                    </div>
                    <SuggestionStatusBadge status={sug.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Participation Records */}
          <div className="surface-card p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Participation Records
              </h3>
              <Link
                to="/participation"
                className="text-xs text-slate-700 hover:underline dark:text-slate-300"
              >
                View all →
              </Link>
            </div>
            {(data?.myActivity.participationRecords.length ?? 0) === 0 ? (
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
                No participation records recorded yet.{' '}
                <Link
                  to="/participation/new"
                  className="text-slate-700 hover:underline dark:text-slate-300"
                >
                  Add a participation record
                </Link>
                .
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {data!.myActivity.participationRecords.map((rec) => (
                  <li
                    key={rec.id}
                    className="surface-subtle flex items-center justify-between gap-2 p-3 text-sm text-slate-800 dark:text-slate-200"
                  >
                    <span className="truncate">{rec.eventTitle}</span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                      {rec.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Phase 6: Achievements, Experiences & Participation Summary */}
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <div className="surface-card p-5">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Milestones Summary
            </h3>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-slate-600 dark:text-slate-400">Total Achievements</dt>
                <dd className="font-bold text-slate-900 dark:text-white">
                  {data?.phase6Summary?.totalAchievements ?? 0}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-600 dark:text-slate-400">Published Experiences</dt>
                <dd className="font-bold text-emerald-700 dark:text-emerald-300">
                  {data?.phase6Summary?.publishedExperiences ?? 0}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-600 dark:text-slate-400">Completed Events</dt>
                <dd className="font-bold text-slate-700 dark:text-slate-200">
                  {data?.phase6Summary?.completedParticipations ?? 0} /{' '}
                  {data?.phase6Summary?.totalParticipations ?? 0}
                </dd>
              </div>
            </dl>
            <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-200 pt-3 text-xs dark:border-slate-800">
              <Link
                to="/achievements/new"
                className="font-semibold text-slate-700 hover:underline dark:text-slate-300"
              >
                + Add Achievement
              </Link>
              <Link
                to="/experiences/new"
                className="font-semibold text-slate-700 hover:underline dark:text-slate-300"
              >
                + Share Experience
              </Link>
            </div>
          </div>

          <div className="surface-card p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Recent Achievements
              </h3>
              <Link
                to="/achievements"
                className="text-xs text-slate-700 hover:underline dark:text-slate-300"
              >
                Manage →
              </Link>
            </div>
            {(data?.phase6Summary?.recentAchievements.length ?? 0) === 0 ? (
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
                No achievements logged yet.{' '}
                <Link
                  to="/achievements/new"
                  className="text-slate-700 hover:underline dark:text-slate-300"
                >
                  Add one now
                </Link>
                .
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {data!.phase6Summary!.recentAchievements.map((ach) => (
                  <li
                    key={ach.id}
                    className="surface-subtle flex items-center justify-between gap-2 p-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                        {ach.title}
                      </p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {ach.eventName}
                      </p>
                    </div>
                    <AchievementLevelBadge level={ach.level} />
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="surface-card p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Recent Experiences
              </h3>
              <Link
                to="/experiences/mine"
                className="text-xs text-slate-700 hover:underline dark:text-slate-300"
              >
                Manage →
              </Link>
            </div>
            {(data?.phase6Summary?.recentExperiences.length ?? 0) === 0 ? (
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
                No experience posts yet.{' '}
                <Link
                  to="/experiences/new"
                  className="text-slate-700 hover:underline dark:text-slate-300"
                >
                  Write your story
                </Link>
                .
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {data!.phase6Summary!.recentExperiences.map((exp) => (
                  <li
                    key={exp.id}
                    className="surface-subtle flex items-center justify-between gap-2 p-2.5"
                  >
                    <div className="min-w-0">
                      <Link
                        to={`/experiences/${exp.id}`}
                        className="block truncate text-sm font-medium text-slate-900 hover:text-slate-700 dark:text-white dark:hover:text-white"
                      >
                        {exp.title}
                      </Link>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {exp.eventTitle}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <ExperienceStatusBadge status={exp.status} />
                      {exp.status === 'PUBLISHED' ? (
                        <ExperienceModerationBadge moderationStatus={exp.moderationStatus} />
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
