import { getEventRegistrationStatus } from '@bit-event-hub/shared';
import { Bookmark, Calendar, Clock, Compass, ExternalLink, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertBanner } from '../../components/AlertBanner';
import { EventModeBadge, RegistrationStatusBadge } from '../../components/EventBadges';
import { useSavedEvents } from '../../features/member/useSavedEvents';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { webEnv } from '../../services/env';
import { formatDateTimeDisplay } from '../../utils/dateHelpers';

export function SavedEventsPage() {
  useDocumentTitle(`Saved Events — ${webEnv.appName}`);
  const { savedEvents, isLoading, error, unsaveMutation, isMutatingEvent } = useSavedEvents();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  async function handleRemove(eventId: string, title: string) {
    setFeedback(null);
    try {
      await unsaveMutation.mutateAsync(eventId);
      setFeedback({ type: 'success', message: `Removed "${title}" from saved events.` });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to remove saved event.',
      });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
            Member Bookmarks
          </p>
          <h1 className="mt-1 text-2xl font-bold text-white">Saved Events</h1>
          <p className="mt-1 text-sm text-slate-400">
            Track bookmarked events, important registration deadlines, and official portal links.
          </p>
        </div>
        <Link
          to="/events"
          className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700"
        >
          <Compass className="h-4 w-4 text-indigo-400" />
          Explore More Events
        </Link>
      </div>

      {feedback ? (
        <AlertBanner variant={feedback.type === 'success' ? 'success' : 'error'}>
          {feedback.message}
        </AlertBanner>
      ) : null}

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="h-44 animate-pulse rounded-2xl bg-slate-900/60" />
          <div className="h-44 animate-pulse rounded-2xl bg-slate-900/60" />
        </div>
      ) : error ? (
        <AlertBanner variant="error" title="Unable to load saved events">
          {error instanceof Error ? error.message : 'Failed to fetch saved events.'}
        </AlertBanner>
      ) : savedEvents.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-10 text-center">
          <Bookmark className="mx-auto h-8 w-8 text-slate-500" />
          <h2 className="mt-3 text-lg font-semibold text-white">No saved events yet</h2>
          <p className="mt-1 text-sm text-slate-400">
            Bookmark published hackathons, workshops, and competitions to keep track of their
            deadlines here.
          </p>
          <Link
            to="/events"
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400"
          >
            Browse Events
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {savedEvents.map((item) => {
            const ev = item.event;
            const regStatus = getEventRegistrationStatus(ev);
            const busy = isMutatingEvent(ev.id);

            return (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-5"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-xs font-medium text-indigo-300">
                      {ev.category.name}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {item.isAvailable ? (
                        <RegistrationStatusBadge status={regStatus} />
                      ) : (
                        <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-200">
                          {ev.status === 'ARCHIVED' ? 'Archived' : 'Unpublished'}
                        </span>
                      )}
                      <EventModeBadge mode={ev.mode} />
                    </div>
                  </div>

                  <h2 className="mt-3 text-lg font-semibold text-white">
                    {item.isAvailable ? (
                      <Link to={`/events/${ev.slug}`} className="hover:text-indigo-300">
                        {ev.title}
                      </Link>
                    ) : (
                      <span>{ev.title}</span>
                    )}
                  </h2>
                  <p className="mt-1 text-xs text-slate-400">By {ev.organiser}</p>

                  {!item.isAvailable ? (
                    <p className="mt-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                      This event is currently {ev.status.toLowerCase()} and is no longer listed in
                      public discovery.
                    </p>
                  ) : null}

                  <dl className="mt-4 space-y-1.5 text-xs text-slate-300">
                    <div className="flex items-center gap-2">
                      <Clock className="h-3.5 w-3.5 text-amber-400" />
                      <span>
                        Registration Deadline: {formatDateTimeDisplay(ev.registrationDeadline)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Calendar className="h-3.5 w-3.5 text-indigo-400" />
                      <span>Event Starts: {formatDateTimeDisplay(ev.eventStartDate)}</span>
                    </div>
                    {ev.eventEndDate ? (
                      <div className="flex items-center gap-2">
                        <Calendar className="h-3.5 w-3.5 text-emerald-400" />
                        <span>Event Ends: {formatDateTimeDisplay(ev.eventEndDate)}</span>
                      </div>
                    ) : null}
                  </dl>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-4">
                  <div className="flex flex-wrap items-center gap-2">
                    {item.isAvailable ? (
                      <Link
                        to={`/events/${ev.slug}`}
                        className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-indigo-500 hover:border-indigo-500 hover:text-white"
                      >
                        View Details
                      </Link>
                    ) : null}
                    {item.isAvailable && ev.registrationUrl ? (
                      <a
                        href={ev.registrationUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-400"
                      >
                        Register
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleRemove(ev.id, ev.title)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/20 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {busy ? 'Removing...' : 'Remove'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
