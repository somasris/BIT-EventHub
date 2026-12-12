import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Calendar, Clock, Compass, Search, Sparkles } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertBanner } from '../components/AlertBanner';
import { ApiStatusCard } from '../components/ApiStatusCard';
import { EventCard, EventCardSkeleton } from '../components/EventCard';
import { useAuth } from '../features/auth/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { webEnv } from '../services/env';
import { publicEventsApi } from '../services/eventsApi';

export function HomePage() {
  useDocumentTitle(`${webEnv.appName} — Discover Technical Events`);
  const navigate = useNavigate();
  const { isAuthenticated, isAdmin } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');

  const featuredQuery = useQuery({
    queryKey: ['events', 'featured'],
    queryFn: () => publicEventsApi.featured(),
  });

  const upcomingQuery = useQuery({
    queryKey: ['events', 'home-upcoming'],
    queryFn: () =>
      publicEventsApi.list({
        timeline: 'UPCOMING',
        sortBy: 'eventStartDate',
        sortOrder: 'asc',
        page: 1,
        pageSize: 6,
      }),
  });

  const closingSoonQuery = useQuery({
    queryKey: ['events', 'home-closing-soon'],
    queryFn: () =>
      publicEventsApi.list({
        timeline: 'CLOSING_SOON',
        sortBy: 'registrationDeadline',
        sortOrder: 'asc',
        page: 1,
        pageSize: 3,
      }),
  });

  const categoriesQuery = useQuery({
    queryKey: ['events', 'categories'],
    queryFn: () => publicEventsApi.categories(),
  });

  function handleHeroSearch(event: FormEvent) {
    event.preventDefault();
    const trimmed = searchTerm.trim();
    navigate(trimmed ? `/events?search=${encodeURIComponent(trimmed)}` : '/events');
  }

  return (
    <div className="space-y-12">
      {/* Hero Section */}
      <section className="surface-card p-7 sm:p-10">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-blue-700 dark:text-blue-400">
            {webEnv.appName} • Verified Technical Opportunities
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
            Discover Hackathons, Workshops &amp; Technical Competitions
          </h1>
          <p className="mt-3 text-base text-slate-600 dark:text-slate-300">
            Browse verified college and national technical events without logging in. Sign in as an
            approved BIT member to access your portal.
          </p>

          <form
            onSubmit={handleHeroSearch}
            className="mt-6 flex flex-col gap-3 sm:flex-row"
            role="search"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400 dark:text-slate-500" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search hackathons, workshops, or organisers..."
                aria-label="Search published events"
                className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950/90 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-blue-500 dark:focus:ring-blue-500/25"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              Search Events
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-5 flex flex-wrap items-center gap-3 text-sm">
            <Link
              to="/events"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 font-medium text-slate-800 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <Compass className="h-4 w-4 text-blue-700 dark:text-blue-400" />
              Browse All Events
            </Link>
            {isAuthenticated ? (
              <>
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Member Dashboard
                </Link>
                {isAdmin ? (
                  <Link
                    to="/admin/events"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 font-medium text-blue-800 hover:bg-blue-100 dark:border-blue-500/40 dark:bg-blue-500/15 dark:text-blue-200 dark:hover:bg-blue-500/25"
                  >
                    Manage Events
                  </Link>
                ) : null}
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-2 py-1 font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                >
                  Member Sign In
                </Link>
                <Link
                  to="/register"
                  className="px-2 py-1 font-medium text-blue-700 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
                >
                  Register Account
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Featured Events */}
      <section aria-labelledby="featured-events-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            <h2
              id="featured-events-heading"
              className="text-xl font-bold text-slate-900 dark:text-white"
            >
              Featured Events
            </h2>
          </div>
          <Link
            to="/events"
            className="text-sm font-medium text-blue-700 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
          >
            Explore all →
          </Link>
        </div>

        {featuredQuery.isLoading ? (
          <div className="grid gap-4 md:grid-cols-3">
            <EventCardSkeleton />
            <EventCardSkeleton />
            <EventCardSkeleton />
          </div>
        ) : featuredQuery.error ? (
          <AlertBanner variant="error">Unable to load featured events.</AlertBanner>
        ) : (featuredQuery.data?.items.length ?? 0) === 0 ? (
          <div className="surface-card p-6 text-sm text-slate-600 dark:text-slate-400">
            No featured events are currently highlighted.{' '}
            <Link to="/events" className="text-blue-700 hover:underline dark:text-blue-400">
              Browse all published events
            </Link>
            .
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            {featuredQuery.data!.items.slice(0, 3).map((ev) => (
              <EventCard key={ev.id} event={ev} />
            ))}
          </div>
        )}
      </section>

      {/* Closing Soon */}
      <section aria-labelledby="closing-soon-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-rose-600 dark:text-rose-400" />
            <h2
              id="closing-soon-heading"
              className="text-xl font-bold text-slate-900 dark:text-white"
            >
              Closing Soon
            </h2>
          </div>
          <Link
            to="/events?timeline=CLOSING_SOON"
            className="text-sm font-medium text-blue-700 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
          >
            View all closing soon →
          </Link>
        </div>

        {closingSoonQuery.isLoading ? (
          <div className="grid gap-4 md:grid-cols-3">
            <EventCardSkeleton />
            <EventCardSkeleton />
          </div>
        ) : (closingSoonQuery.data?.items.length ?? 0) === 0 ? (
          <div className="surface-card p-6 text-sm text-slate-600 dark:text-slate-400">
            No registration deadlines closing within the next 7 days.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            {closingSoonQuery.data!.items.map((ev) => (
              <EventCard key={ev.id} event={ev} />
            ))}
          </div>
        )}
      </section>

      {/* Upcoming Events */}
      <section aria-labelledby="upcoming-events-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-blue-700 dark:text-blue-400" />
            <h2
              id="upcoming-events-heading"
              className="text-xl font-bold text-slate-900 dark:text-white"
            >
              Upcoming Events
            </h2>
          </div>
          <Link
            to="/events?timeline=UPCOMING"
            className="text-sm font-medium text-blue-700 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
          >
            See all upcoming →
          </Link>
        </div>

        {upcomingQuery.isLoading ? (
          <div className="grid gap-4 md:grid-cols-3">
            <EventCardSkeleton />
            <EventCardSkeleton />
            <EventCardSkeleton />
          </div>
        ) : (upcomingQuery.data?.items.length ?? 0) === 0 ? (
          <div className="surface-card p-6 text-sm text-slate-600 dark:text-slate-400">
            No upcoming published events listed right now. Check back soon or explore all
            categories.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            {upcomingQuery.data!.items.map((ev) => (
              <EventCard key={ev.id} event={ev} />
            ))}
          </div>
        )}
      </section>

      {/* Event Categories */}
      <section aria-labelledby="categories-heading" className="space-y-4">
        <h2 id="categories-heading" className="text-xl font-bold text-slate-900 dark:text-white">
          Explore by Category
        </h2>

        {categoriesQuery.isLoading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="h-20 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-900/60"
              />
            ))}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {(categoriesQuery.data?.items ?? []).map((cat) => (
              <Link
                key={cat.id}
                to={`/events?category=${encodeURIComponent(cat.slug)}`}
                className="surface-card p-4 transition hover:border-blue-300 dark:hover:border-blue-500/40"
              >
                <p className="font-semibold text-slate-900 dark:text-white">{cat.name}</p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {cat.eventCount ?? 0} published {(cat.eventCount ?? 0) === 1 ? 'event' : 'events'}
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>

      <ApiStatusCard />
    </div>
  );
}
