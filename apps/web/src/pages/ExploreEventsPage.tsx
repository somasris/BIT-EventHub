import {
  DIFFICULTY_LEVELS,
  EVENT_MODES,
  PARTICIPATION_TYPES,
  YEAR_OF_STUDY_OPTIONS,
  type DifficultyLevel,
  type EventMode,
  type ParticipationType,
} from '@bit-event-hub/shared';
import { useQuery } from '@tanstack/react-query';
import { Clock, RotateCcw, Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertBanner } from '../components/AlertBanner';
import { EventCard, EventCardSkeleton } from '../components/EventCard';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { webEnv } from '../services/env';
import { publicEventsApi } from '../services/eventsApi';
import { formatYearLabel } from '../utils/formHelpers';

type TimelineOption = 'ALL' | 'UPCOMING' | 'CLOSING_SOON' | 'RECENTLY_PUBLISHED';
type SortByOption = 'registrationDeadline' | 'eventStartDate' | 'publishedAt';

export function ExploreEventsPage() {
  useDocumentTitle(`Explore Events — ${webEnv.appName}`);
  const [searchParams, setSearchParams] = useSearchParams();

  const search = searchParams.get('search') ?? '';
  const category = searchParams.get('category') ?? '';
  const mode = (searchParams.get('mode') as EventMode | null) ?? undefined;
  const difficulty = (searchParams.get('difficulty') as DifficultyLevel | null) ?? undefined;
  const eligibleYear = searchParams.get('eligibleYear')
    ? Number(searchParams.get('eligibleYear'))
    : undefined;
  const participationType =
    (searchParams.get('participationType') as ParticipationType | null) ?? undefined;
  const timeline = (searchParams.get('timeline') as TimelineOption | null) ?? 'ALL';
  const sortBy = (searchParams.get('sortBy') as SortByOption | null) ?? 'registrationDeadline';
  const sortOrder = (searchParams.get('sortOrder') as 'asc' | 'desc' | null) ?? 'asc';
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  const [searchInput, setSearchInput] = useState(search);

  const categoriesQuery = useQuery({
    queryKey: ['events', 'categories'],
    queryFn: () => publicEventsApi.categories(),
  });

  const closingSoonQuery = useQuery({
    queryKey: ['events', 'explore-closing-soon'],
    queryFn: () =>
      publicEventsApi.list({
        timeline: 'CLOSING_SOON',
        sortBy: 'registrationDeadline',
        sortOrder: 'asc',
        page: 1,
        pageSize: 3,
      }),
    enabled: timeline !== 'CLOSING_SOON',
  });

  const eventsQuery = useQuery({
    queryKey: [
      'events',
      'public-list',
      {
        search,
        category,
        mode,
        difficulty,
        eligibleYear,
        participationType,
        timeline,
        sortBy,
        sortOrder,
        page,
      },
    ],
    queryFn: () =>
      publicEventsApi.list({
        page,
        pageSize: 12,
        ...(search ? { search } : {}),
        ...(category ? { category } : {}),
        ...(mode ? { mode } : {}),
        ...(difficulty ? { difficulty } : {}),
        ...(eligibleYear ? { eligibleYear } : {}),
        ...(participationType ? { participationType } : {}),
        timeline,
        sortBy,
        sortOrder,
      }),
  });

  function updateParams(updates: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(updates)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    if (!('page' in updates)) {
      next.set('page', '1');
    }
    setSearchParams(next);
  }

  function handleSearchSubmit(event: FormEvent) {
    event.preventDefault();
    updateParams({ search: searchInput.trim() || null });
  }

  function clearFilters() {
    setSearchInput('');
    setSearchParams(new URLSearchParams());
  }

  const data = eventsQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
            Explore Technical Events
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Browse verified, published events across hackathons, workshops, coding contests, and
            more.
          </p>
        </div>

        <button
          type="button"
          onClick={clearFilters}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Filters
        </button>
      </div>

      {/* Filter Bar */}
      <section className="surface-card space-y-4 p-5">
        <form onSubmit={handleSearchSubmit} className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400 dark:text-slate-500" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by event name, organiser, or keyword..."
              aria-label="Search events by name or organiser"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-slate-300"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            Search
          </button>
        </form>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="filter-category"
              className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Category
            </label>
            <select
              id="filter-category"
              value={category}
              onChange={(e) => updateParams({ category: e.target.value || null })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="">All categories</option>
              {(categoriesQuery.data?.items ?? []).map((cat) => (
                <option key={cat.id} value={cat.slug}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-mode"
              className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Event Mode
            </label>
            <select
              id="filter-mode"
              value={mode ?? ''}
              onChange={(e) => updateParams({ mode: e.target.value || null })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="">All modes</option>
              {EVENT_MODES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-difficulty"
              className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Difficulty
            </label>
            <select
              id="filter-difficulty"
              value={difficulty ?? ''}
              onChange={(e) => updateParams({ difficulty: e.target.value || null })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="">All difficulty levels</option>
              {DIFFICULTY_LEVELS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-year"
              className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Eligible Year
            </label>
            <select
              id="filter-year"
              value={eligibleYear ? String(eligibleYear) : ''}
              onChange={(e) => updateParams({ eligibleYear: e.target.value || null })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="">All years</option>
              {YEAR_OF_STUDY_OPTIONS.map((yr) => (
                <option key={yr} value={yr}>
                  {formatYearLabel(yr)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-participation"
              className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Participation Type
            </label>
            <select
              id="filter-participation"
              value={participationType ?? ''}
              onChange={(e) => updateParams({ participationType: e.target.value || null })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="">All types</option>
              {PARTICIPATION_TYPES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-timeline"
              className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Timeline
            </label>
            <select
              id="filter-timeline"
              value={timeline}
              onChange={(e) => updateParams({ timeline: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="ALL">All Published</option>
              <option value="UPCOMING">Upcoming</option>
              <option value="CLOSING_SOON">Closing Soon (7 days)</option>
              <option value="RECENTLY_PUBLISHED">Recently Published</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-sort"
              className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Sort By
            </label>
            <select
              id="filter-sort"
              value={`${sortBy}:${sortOrder}`}
              onChange={(e) => {
                const [nextBy, nextOrder] = e.target.value.split(':');
                updateParams({
                  sortBy: nextBy ?? 'registrationDeadline',
                  sortOrder: nextOrder ?? 'asc',
                });
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="registrationDeadline:asc">Registration Deadline (Soonest)</option>
              <option value="registrationDeadline:desc">Registration Deadline (Latest)</option>
              <option value="eventStartDate:asc">Upcoming Event Date (Earliest)</option>
              <option value="publishedAt:desc">Recently Published</option>
            </select>
          </div>
        </div>
      </section>

      {/* Closing Soon Highlight */}
      {timeline !== 'CLOSING_SOON' && (closingSoonQuery.data?.pagination.totalItems ?? 0) > 0 ? (
        <section
          aria-label="Closing soon registrations"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-5 py-4 dark:border-rose-500/30 dark:bg-rose-950/20"
        >
          <div className="flex items-center gap-3">
            <Clock className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
            <div>
              <h2 className="text-sm font-semibold text-rose-900 dark:text-rose-200">
                Closing Soon ({closingSoonQuery.data!.pagination.totalItems}{' '}
                {closingSoonQuery.data!.pagination.totalItems === 1 ? 'event' : 'events'})
              </h2>
              <p className="text-xs text-rose-800/80 dark:text-slate-300">
                Registration deadlines closing within the next 7 days.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => updateParams({ timeline: 'CLOSING_SOON' })}
            className="rounded-lg border border-rose-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-rose-800 transition hover:bg-rose-100 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25"
          >
            View Closing Soon →
          </button>
        </section>
      ) : null}

      {/* Results */}
      {eventsQuery.isLoading ? (
        <div className="grid gap-4 md:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <EventCardSkeleton key={idx} />
          ))}
        </div>
      ) : eventsQuery.error ? (
        <AlertBanner variant="error">
          {eventsQuery.error instanceof Error
            ? eventsQuery.error.message
            : 'Unable to load published events.'}
        </AlertBanner>
      ) : !data || data.items.length === 0 ? (
        <div className="surface-card p-10 text-center">
          <p className="text-base font-medium text-slate-900 dark:text-white">
            No matching published events found
          </p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Try clearing one or more filters or broadening your search query.
          </p>
        </div>
      ) : (
        <>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Showing {data.items.length} of {data.pagination.totalItems} published events
          </p>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {data.items.map((ev) => (
              <EventCard key={ev.id} event={ev} />
            ))}
          </div>

          {data.pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-slate-200 pt-4 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
              <span>
                Page {data.pagination.page} of {data.pagination.totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={data.pagination.page <= 1}
                  onClick={() => updateParams({ page: String(data.pagination.page - 1) })}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={data.pagination.page >= data.pagination.totalPages}
                  onClick={() => updateParams({ page: String(data.pagination.page + 1) })}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Next
                </button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
