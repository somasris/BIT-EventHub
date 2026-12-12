import { getEventRegistrationStatus, type EventDto } from '@bit-event-hub/shared';
import { useQuery } from '@tanstack/react-query';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertBanner } from '../../components/AlertBanner';
import { RegistrationStatusBadge } from '../../components/EventBadges';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { webEnv } from '../../services/env';
import { memberPortalApi } from '../../services/memberPortalApi';
import { formatDateTimeDisplay } from '../../utils/dateHelpers';

type CalendarMarkerKind = 'DEADLINE_CLOSING_SOON' | 'DEADLINE' | 'EVENT_START' | 'EVENT_END';

interface CalendarDayEntry {
  key: string;
  event: EventDto;
  kind: CalendarMarkerKind;
  label: string;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function matchesCalendarDay(
  iso: string | null | undefined,
  year: number,
  month: number,
  day: number,
): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  return d.getFullYear() === year && d.getMonth() + 1 === month && d.getDate() === day;
}

const ENTRY_CLASSES: Record<CalendarMarkerKind, string> = {
  DEADLINE_CLOSING_SOON:
    'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100 dark:border-rose-500/40 dark:bg-rose-500/20 dark:text-rose-200 dark:hover:bg-rose-500/30',
  DEADLINE:
    'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25',
  EVENT_START:
    'border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100 dark:border-blue-500/40 dark:bg-blue-500/20 dark:text-blue-200 dark:hover:bg-blue-500/30',
  EVENT_END:
    'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200 dark:hover:bg-emerald-500/25',
};

export function EventCalendarPage() {
  useDocumentTitle(`Event Calendar — ${webEnv.appName}`);
  const now = useMemo(() => new Date(), []);
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);

  const calendarQuery = useQuery({
    queryKey: ['member', 'calendar', { year, month }],
    queryFn: () => memberPortalApi.calendar({ year, month }),
  });

  const monthTitle = useMemo(
    () =>
      new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(
        new Date(year, month - 1, 1),
      ),
    [year, month],
  );

  const daysInMonth = useMemo(() => new Date(year, month, 0).getDate(), [year, month]);
  const firstWeekday = useMemo(() => new Date(year, month - 1, 1).getDay(), [year, month]);

  const entriesByDay = useMemo(() => {
    const map = new Map<number, CalendarDayEntry[]>();
    const events = calendarQuery.data?.events ?? [];

    for (let day = 1; day <= daysInMonth; day += 1) {
      const dayEntries: CalendarDayEntry[] = [];
      for (const ev of events) {
        const regStatus = getEventRegistrationStatus(ev);
        if (matchesCalendarDay(ev.registrationDeadline, year, month, day)) {
          dayEntries.push({
            key: `${ev.id}-reg-${day}`,
            event: ev,
            kind: regStatus === 'CLOSING_SOON' ? 'DEADLINE_CLOSING_SOON' : 'DEADLINE',
            label:
              regStatus === 'CLOSING_SOON'
                ? `Closing Soon: ${ev.title}`
                : `Reg Deadline: ${ev.title}`,
          });
        }
        if (matchesCalendarDay(ev.eventStartDate, year, month, day)) {
          dayEntries.push({
            key: `${ev.id}-start-${day}`,
            event: ev,
            kind: 'EVENT_START',
            label: `Starts: ${ev.title}`,
          });
        }
        if (
          ev.eventEndDate &&
          matchesCalendarDay(ev.eventEndDate, year, month, day) &&
          !matchesCalendarDay(ev.eventStartDate, year, month, day)
        ) {
          dayEntries.push({
            key: `${ev.id}-end-${day}`,
            event: ev,
            kind: 'EVENT_END',
            label: `Ends: ${ev.title}`,
          });
        }
      }
      if (dayEntries.length > 0) {
        map.set(day, dayEntries);
      }
    }

    return map;
  }, [calendarQuery.data, daysInMonth, month, year]);

  function goPrevMonth() {
    if (month === 1) {
      setYear((y) => y - 1);
      setMonth(12);
    } else {
      setMonth((m) => m - 1);
    }
  }

  function goNextMonth() {
    if (month === 12) {
      setYear((y) => y + 1);
      setMonth(1);
    } else {
      setMonth((m) => m + 1);
    }
  }

  function goToday() {
    const today = new Date();
    setYear(today.getFullYear());
    setMonth(today.getMonth() + 1);
  }

  const upcomingEvents = calendarQuery.data?.upcomingEvents ?? [];
  const undatedEventsCount = calendarQuery.data?.undatedEventsCount ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Published Events Schedule
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">Event Calendar</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Track registration deadlines, closing-soon cutoffs, and event start/end dates across all
            published events.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={goPrevMonth}
            aria-label="Previous month"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <ChevronLeft className="h-4 w-4" />
            Prev
          </button>
          <button
            type="button"
            onClick={goToday}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Today
          </button>
          <button
            type="button"
            onClick={goNextMonth}
            aria-label="Next month"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="surface-card flex flex-wrap items-center gap-3 px-4 py-3 text-xs">
        <span className="font-semibold text-slate-700 dark:text-slate-300">{monthTitle}</span>
        <span className="ml-auto flex flex-wrap items-center gap-2">
          <span className="rounded border border-rose-300 bg-rose-50 px-2 py-0.5 text-rose-800 dark:border-rose-500/40 dark:bg-rose-500/20 dark:text-rose-200">
            Closing Soon Deadline
          </span>
          <span className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200">
            Registration Deadline
          </span>
          <span className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-blue-800 dark:border-blue-500/40 dark:bg-blue-500/20 dark:text-blue-200">
            Event Start
          </span>
          <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200">
            Event End
          </span>
        </span>
      </div>

      {calendarQuery.error ? (
        <AlertBanner variant="error" title="Unable to load calendar">
          {calendarQuery.error instanceof Error
            ? calendarQuery.error.message
            : 'Failed to load published calendar events.'}
        </AlertBanner>
      ) : null}

      {/* Monthly Grid */}
      <section aria-label={`Calendar for ${monthTitle}`} className="overflow-x-auto">
        <div className="surface-card min-w-[640px] p-3">
          <div className="grid grid-cols-7 gap-2 pb-2 text-center text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {WEEKDAYS.map((wd) => (
              <div key={wd} className="py-1">
                {wd}
              </div>
            ))}
          </div>

          {calendarQuery.isLoading ? (
            <div className="grid grid-cols-7 gap-2">
              {Array.from({ length: 35 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-24 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800/50"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-2">
              {Array.from({ length: firstWeekday }).map((_, idx) => (
                <div
                  key={`empty-${idx}`}
                  aria-hidden="true"
                  className="min-h-[96px] rounded-xl border border-slate-200/70 bg-slate-50/70 dark:border-slate-800/40 dark:bg-slate-950/30"
                />
              ))}

              {Array.from({ length: daysInMonth }).map((_, idx) => {
                const day = idx + 1;
                const isToday =
                  now.getFullYear() === year &&
                  now.getMonth() + 1 === month &&
                  now.getDate() === day;
                const entries = entriesByDay.get(day) ?? [];

                return (
                  <div
                    key={day}
                    className={`min-h-[96px] rounded-xl border p-2 ${
                      isToday
                        ? 'border-blue-500 bg-blue-50/70 dark:border-blue-500/60 dark:bg-blue-950/25'
                        : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950/60'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-xs font-semibold ${
                          isToday
                            ? 'text-blue-700 dark:text-blue-300'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {day}
                      </span>
                      {entries.length > 0 ? (
                        <span className="text-[10px] text-slate-500 dark:text-slate-400">
                          {entries.length}
                        </span>
                      ) : null}
                    </div>

                    <div className="mt-1.5 space-y-1">
                      {entries.map((entry) => (
                        <Link
                          key={entry.key}
                          to={`/events/${entry.event.slug}`}
                          title={entry.label}
                          className={`block truncate rounded border px-1.5 py-0.5 text-[11px] font-medium transition ${ENTRY_CLASSES[entry.kind]}`}
                        >
                          {entry.label}
                        </Link>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Upcoming Events List & Undated notice */}
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="surface-card p-5 lg:col-span-2">
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
            <CalendarIcon className="h-4 w-4 text-slate-600 dark:text-slate-300" />
            Upcoming Events &amp; Deadlines
          </h2>
          {upcomingEvents.length === 0 ? (
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
              No upcoming published events with scheduled dates right now.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {upcomingEvents.map((ev) => {
                const regStatus = getEventRegistrationStatus(ev);
                return (
                  <li
                    key={ev.id}
                    className="surface-subtle flex flex-wrap items-center justify-between gap-3 p-3.5"
                  >
                    <div className="min-w-0">
                      <Link
                        to={`/events/${ev.slug}`}
                        className="block truncate text-sm font-semibold text-slate-900 hover:text-slate-600 dark:text-white dark:hover:text-slate-300"
                      >
                        {ev.title}
                      </Link>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {ev.organiser} • {ev.category.name}
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-3 text-xs text-slate-600 dark:text-slate-300">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                          Reg: {formatDateTimeDisplay(ev.registrationDeadline)}
                        </span>
                        <span>Starts: {formatDateTimeDisplay(ev.eventStartDate)}</span>
                        {ev.eventEndDate ? (
                          <span>Ends: {formatDateTimeDisplay(ev.eventEndDate)}</span>
                        ) : null}
                      </div>
                    </div>
                    <RegistrationStatusBadge status={regStatus} />
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <aside className="surface-card space-y-3 p-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Missing Dates Notice
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {undatedEventsCount > 0
              ? `${undatedEventsCount} published ${undatedEventsCount === 1 ? 'event does' : 'events do'} not have scheduled dates yet and will appear on the calendar once dates are announced.`
              : 'All published events with announced dates appear directly on the monthly calendar.'}
          </p>
          <Link
            to="/events"
            className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            Browse All Published Events →
          </Link>
        </aside>
      </div>
    </div>
  );
}
