import { useQuery } from '@tanstack/react-query';
import { BookOpen, Calendar, Image as ImageIcon, MessageSquarePlus, Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertBanner } from '../components/AlertBanner';
import { useAuth } from '../features/auth/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { webEnv } from '../services/env';
import { publicEventsApi } from '../services/eventsApi';
import { experiencesApi, resolveAssetUrl } from '../services/phase6Api';
import { formatShortDate } from '../utils/dateHelpers';

export function ExperiencesPage() {
  useDocumentTitle(`Member Experiences — ${webEnv.appName}`);
  const { isAuthenticated } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const page = Number(searchParams.get('page') ?? '1') || 1;
  const search = searchParams.get('search') ?? '';
  const eventId = searchParams.get('eventId') ?? '';
  const [searchInput, setSearchInput] = useState(search);

  const eventsQuery = useQuery({
    queryKey: ['events', 'for-experiences-filter'],
    queryFn: () => publicEventsApi.list({ page: 1, pageSize: 50, sortBy: 'publishedAt' }),
  });

  const experiencesQuery = useQuery({
    queryKey: ['experiences', 'public', { page, search, eventId }],
    queryFn: () =>
      experiencesApi.listPublic({
        page,
        pageSize: 12,
        search: search || undefined,
        eventId: eventId || undefined,
      }),
  });

  function updateParams(updates: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(updates)) {
      if (!v) next.delete(k);
      else next.set(k, v);
    }
    if (!('page' in updates)) {
      next.delete('page');
    }
    setSearchParams(next);
  }

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    updateParams({ search: searchInput.trim() || null });
  }

  const data = experiencesQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Community Reflections
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
            Event Experiences &amp; Takeaways
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Moderated stories, learnings, and tips shared by BIT members after attending events.
          </p>
        </div>

        {isAuthenticated ? (
          <div className="flex flex-wrap gap-2">
            <Link
              to="/experiences/mine"
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              My Experiences
            </Link>
            <Link
              to="/experiences/new"
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              Share Experience
            </Link>
          </div>
        ) : null}
      </div>

      {/* Filters */}
      <section className="surface-card grid gap-3 p-4 sm:grid-cols-3">
        <form onSubmit={handleSearch} className="flex gap-2 sm:col-span-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400 dark:text-slate-500" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search title, event name, or takeaways..."
              aria-label="Search published experiences"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-slate-950 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            Search
          </button>
        </form>

        <select
          aria-label="Filter by event"
          value={eventId}
          onChange={(e) => updateParams({ eventId: e.target.value || null })}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        >
          <option value="">All events</option>
          {(eventsQuery.data?.items ?? []).map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.title}
            </option>
          ))}
        </select>
      </section>

      {experiencesQuery.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="h-48 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-900/60" />
          <div className="h-48 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-900/60" />
        </div>
      ) : experiencesQuery.error ? (
        <AlertBanner variant="error">
          {experiencesQuery.error instanceof Error
            ? experiencesQuery.error.message
            : 'Unable to load published experiences.'}
        </AlertBanner>
      ) : !data || data.items.length === 0 ? (
        <div className="surface-card p-10 text-center">
          <BookOpen className="mx-auto h-8 w-8 text-slate-400 dark:text-slate-500" />
          <p className="mt-3 text-base font-medium text-slate-900 dark:text-white">
            No published experiences yet
          </p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Approved event reflections from members will appear here.
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {data.items.map((exp) => (
              <article
                key={exp.id}
                className="surface-card flex flex-col justify-between p-5 transition hover:border-slate-400 dark:hover:border-slate-600"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-200">
                      <Calendar className="h-3.5 w-3.5" />
                      {exp.eventTitle}
                    </span>
                    <span>{formatShortDate(exp.publishedAt ?? exp.createdAt)}</span>
                  </div>

                  <h2 className="mt-2 text-lg font-semibold text-slate-900 dark:text-white">
                    <Link
                      to={`/experiences/${exp.id}`}
                      className="hover:text-slate-600 dark:hover:text-slate-300"
                    >
                      {exp.title}
                    </Link>
                  </h2>

                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    By{' '}
                    <Link
                      to={`/members/${exp.author.id}`}
                      className="font-medium text-slate-700 hover:text-slate-700 hover:underline dark:text-slate-200 dark:hover:text-white"
                    >
                      {exp.author.name}
                    </Link>
                    {exp.author.department ? ` • ${exp.author.department}` : ''}
                  </p>

                  <p className="mt-3 line-clamp-3 text-sm text-slate-600 dark:text-slate-300">
                    {exp.description}
                  </p>

                  {exp.images.length > 0 ? (
                    <div className="mt-3 flex items-center gap-2">
                      <img
                        src={resolveAssetUrl(exp.images[0]!.url)}
                        alt={exp.title}
                        className="h-14 w-20 rounded-md border border-slate-200 object-cover dark:border-slate-700"
                      />
                      <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                        <ImageIcon className="h-3.5 w-3.5" />
                        {exp.images.length} {exp.images.length === 1 ? 'photo' : 'photos'}
                      </span>
                    </div>
                  ) : null}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3 text-xs dark:border-slate-800">
                  <Link
                    to={`/experiences/${exp.id}`}
                    className="font-semibold text-slate-700 hover:underline dark:text-slate-300"
                  >
                    Read Full Experience →
                  </Link>
                  {exp.event?.status === 'PUBLISHED' ? (
                    <Link
                      to={`/events/${exp.event.slug}`}
                      className="text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                    >
                      View Event
                    </Link>
                  ) : null}
                </div>
              </article>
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
