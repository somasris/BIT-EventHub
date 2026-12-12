import { useQuery } from '@tanstack/react-query';
import {
  Award,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Info,
  Users,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertBanner } from '../../components/AlertBanner';
import { HorizontalBarChart, MonthlyTrendsChart } from '../../components/AnalyticsCharts';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { webEnv } from '../../services/env';
import { adminAnalyticsApi } from '../../services/phase6Api';
import {
  formatAchievementCategory,
  formatAchievementLevel,
  formatYearLabel,
} from '../../utils/formHelpers';

export function AdminAnalyticsPage() {
  useDocumentTitle(`Platform Analytics — ${webEnv.appName}`);

  const [fromDraft, setFromDraft] = useState('');
  const [toDraft, setToDraft] = useState('');
  const [appliedRange, setAppliedRange] = useState<{ from?: string; to?: string }>({});

  const analyticsQuery = useQuery({
    queryKey: ['admin', 'analytics', appliedRange],
    queryFn: () => adminAnalyticsApi.summary(appliedRange),
  });

  function applyFilter(e: FormEvent) {
    e.preventDefault();
    setAppliedRange({
      from: fromDraft ? new Date(`${fromDraft}T00:00:00.000Z`).toISOString() : undefined,
      to: toDraft ? new Date(`${toDraft}T23:59:59.999Z`).toISOString() : undefined,
    });
  }

  function clearFilter() {
    setFromDraft('');
    setToDraft('');
    setAppliedRange({});
  }

  const analytics = analyticsQuery.data?.analytics;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Database-Driven Insights
          </p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-bold text-slate-900 dark:text-white">
            <BarChart3 className="h-6 w-6 text-slate-700 dark:text-slate-300" />
            Admin Analytics Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Live aggregates of member activity, event categories, participation completion,
            achievements, and moderated experiences.
          </p>
        </div>

        <Link
          to="/admin/experiences"
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          Moderate Experiences
        </Link>
      </div>

      {/* Date range filter */}
      <form
        onSubmit={applyFilter}
        className="surface-card flex flex-wrap items-end gap-3 p-4"
        aria-label="Analytics date range filter"
      >
        <div>
          <label
            htmlFor="analytics-from"
            className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            From Date
          </label>
          <input
            id="analytics-from"
            type="date"
            value={fromDraft}
            onChange={(e) => setFromDraft(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>
        <div>
          <label
            htmlFor="analytics-to"
            className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            To Date
          </label>
          <input
            id="analytics-to"
            type="date"
            value={toDraft}
            onChange={(e) => setToDraft(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>
        <button
          type="submit"
          className="rounded-lg bg-slate-950 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
        >
          Apply Range
        </button>
        <button
          type="button"
          onClick={clearFilter}
          className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          All Time
        </button>
      </form>

      {analyticsQuery.isLoading ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-24 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-900/60"
              />
            ))}
          </div>
          <div className="h-64 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-900/60" />
        </div>
      ) : analyticsQuery.error || !analytics ? (
        <AlertBanner variant="error">
          {analyticsQuery.error instanceof Error
            ? analyticsQuery.error.message
            : 'Unable to load analytics.'}
        </AlertBanner>
      ) : (
        <>
          {/* Core KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="surface-card p-5">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span className="text-xs font-medium uppercase tracking-wider">Members</span>
                <Users className="h-4 w-4 accent-slate-900 text-slate-700 dark:text-slate-300" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                {analytics.members.active}{' '}
                <span className="text-sm font-normal text-slate-500 dark:text-slate-400">
                  active / {analytics.members.total} total
                </span>
              </p>
              <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
                {analytics.members.pendingApproval} pending approvals
              </p>
            </div>

            <div className="surface-card p-5">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span className="text-xs font-medium uppercase tracking-wider">Events</span>
                <Calendar className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                {analytics.events.byStatus.PUBLISHED}{' '}
                <span className="text-sm font-normal text-slate-500 dark:text-slate-400">
                  published / {analytics.events.total}
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {analytics.events.byStatus.DRAFT} drafts • {analytics.events.byStatus.ARCHIVED}{' '}
                archived
              </p>
            </div>

            <div className="surface-card p-5">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span className="text-xs font-medium uppercase tracking-wider">Participation</span>
                <ClipboardList className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                {analytics.participation.total}{' '}
                <span className="text-sm font-normal text-slate-500 dark:text-slate-400">
                  records
                </span>
              </p>
              <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-300">
                Completion Rate:{' '}
                {analytics.participation.completionRatePercent === null
                  ? 'N/A (no records)'
                  : `${analytics.participation.completionRatePercent}%`}
              </p>
            </div>

            <div className="surface-card p-5">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span className="text-xs font-medium uppercase tracking-wider">
                  Achievements &amp; Stories
                </span>
                <Award className="h-4 w-4 text-violet-600 dark:text-violet-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                {analytics.achievements.inRangeCount}{' '}
                <span className="text-sm font-normal text-slate-500 dark:text-slate-400">
                  achievements
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {analytics.experiences.byModerationStatus.APPROVED} approved experiences •{' '}
                {analytics.experiences.byModerationStatus.PENDING} pending
              </p>
            </div>
          </div>

          {/* Monthly Trends Chart */}
          <MonthlyTrendsChart trends={analytics.monthlyTrends} />

          {/* Distributions */}
          <div className="grid gap-6 lg:grid-cols-2">
            <HorizontalBarChart
              title="Events by Category"
              items={analytics.events.byCategory.map((c) => ({
                label: c.categoryName,
                value: c.total,
                sublabel: `${c.published} published`,
              }))}
              barClassName="bg-slate-900 dark:bg-slate-200"
            />

            <HorizontalBarChart
              title="Participation Funnel Breakdown"
              items={[
                { label: 'Interested', value: analytics.participation.byStatus.INTERESTED },
                { label: 'Registered', value: analytics.participation.byStatus.REGISTERED },
                { label: 'Participating', value: analytics.participation.byStatus.PARTICIPATING },
                { label: 'Completed', value: analytics.participation.byStatus.COMPLETED },
                { label: 'Withdrawn', value: analytics.participation.byStatus.WITHDRAWN },
              ]}
              barClassName="bg-emerald-600 dark:bg-emerald-500"
            />

            <HorizontalBarChart
              title="Achievements by Category"
              items={analytics.achievements.byCategory.map((row) => ({
                label: formatAchievementCategory(row.category),
                value: row.count,
              }))}
              barClassName="bg-violet-600 dark:bg-violet-500"
            />

            <HorizontalBarChart
              title="Achievements by Level"
              items={analytics.achievements.byLevel.map((row) => ({
                label: formatAchievementLevel(row.level),
                value: row.count,
              }))}
              barClassName="bg-amber-500 dark:bg-amber-400"
            />
          </div>

          {/* Experience Moderation Stats */}
          <section className="surface-card p-5">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
              <BookOpen className="h-4 w-4 text-slate-700 dark:text-slate-300" />
              Experience Submission &amp; Moderation Summary
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {[
                { label: 'Total Posts', val: analytics.experiences.total },
                { label: 'Drafts', val: analytics.experiences.drafts },
                { label: 'Submitted', val: analytics.experiences.published },
                { label: 'Pending Review', val: analytics.experiences.byModerationStatus.PENDING },
                { label: 'Approved', val: analytics.experiences.byModerationStatus.APPROVED },
                {
                  label: 'Rejected / Removed',
                  val:
                    analytics.experiences.byModerationStatus.REJECTED +
                    analytics.experiences.byModerationStatus.REMOVED,
                },
              ].map((stat) => (
                <div key={stat.label} className="surface-subtle p-3">
                  <p className="text-xs text-slate-500 dark:text-slate-400">{stat.label}</p>
                  <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                    {stat.val}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Tables: Top Events & Most Active Members */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="surface-card space-y-3 p-5">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Most Participated Events
              </h2>
              {analytics.participation.topEvents.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No participation records found for the selected range.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-sm dark:divide-slate-800">
                    <thead className="text-xs uppercase text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="py-2 pr-3">Event</th>
                        <th className="py-2 pr-3 text-right">Records</th>
                        <th className="py-2 text-right">Completed</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                      {analytics.participation.topEvents.map((ev) => (
                        <tr key={`${ev.eventId ?? 'none'}-${ev.eventTitle}`}>
                          <td className="py-2.5 pr-3">
                            <p className="font-medium text-slate-900 dark:text-white">
                              {ev.eventTitle}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {ev.categoryName ?? 'Uncategorized'}
                            </p>
                          </td>
                          <td className="py-2.5 pr-3 text-right font-semibold text-slate-900 dark:text-white">
                            {ev.totalRecords}
                          </td>
                          <td className="py-2.5 text-right font-semibold text-emerald-700 dark:text-emerald-300">
                            {ev.completedCount}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="surface-card space-y-3 p-5">
              <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                Most Active Members
              </h2>
              {analytics.mostActiveMembers.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No qualifying member activity recorded in this window.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-xs dark:divide-slate-800">
                    <thead className="uppercase text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="py-2 pr-2">Member</th>
                        <th
                          className="py-2 px-1 text-right"
                          title="Active + Completed Participations"
                        >
                          Part.
                        </th>
                        <th className="py-2 px-1 text-right" title="Completed Events">
                          Comp.
                        </th>
                        <th className="py-2 px-1 text-right" title="Achievements">
                          Ach.
                        </th>
                        <th className="py-2 px-1 text-right" title="Approved Experiences">
                          Exp.
                        </th>
                        <th className="py-2 pl-2 text-right">Score</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                      {analytics.mostActiveMembers.map((m) => (
                        <tr key={m.userId}>
                          <td className="py-2 pr-2">
                            <Link
                              to={`/members/${m.userId}`}
                              className="font-semibold text-slate-900 hover:text-slate-700 hover:underline dark:text-white dark:hover:text-white"
                            >
                              {m.name}
                            </Link>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {m.department ?? 'N/A'}
                              {m.yearOfStudy ? ` • ${formatYearLabel(m.yearOfStudy)}` : ''}
                            </p>
                          </td>
                          <td className="py-2 px-1 text-right text-slate-700 dark:text-slate-300">
                            {m.participationsCount}
                          </td>
                          <td className="py-2 px-1 text-right text-emerald-700 dark:text-emerald-300">
                            {m.completedCount}
                          </td>
                          <td className="py-2 px-1 text-right text-slate-700 dark:text-slate-300">
                            {m.achievementsCount}
                          </td>
                          <td className="py-2 px-1 text-right text-slate-700 dark:text-slate-300">
                            {m.publishedExperiencesCount}
                          </td>
                          <td className="py-2 pl-2 text-right font-bold text-slate-700 dark:text-slate-200">
                            {m.activityScore}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>

          {/* Transparency Notes */}
          <section className="surface-subtle space-y-2 p-4 text-xs text-slate-600 dark:text-slate-300">
            <p className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
              <Info className="h-4 w-4 text-slate-700 dark:text-slate-300" />
              Metric Methodology &amp; Data Limitations
            </p>
            <ul className="list-disc space-y-1 pl-5">
              {analytics.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
