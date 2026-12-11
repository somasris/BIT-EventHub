import { getEventRegistrationStatus, type EventDto } from '@bit-event-hub/shared';
import { ArrowUpRight, Calendar, Clock, ExternalLink, Sparkles, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatShortDate } from '../utils/dateHelpers';
import { formatYearLabel } from '../utils/formHelpers';
import { BookmarkButton } from './BookmarkButton';
import { EventModeBadge, RegistrationStatusBadge } from './EventBadges';

export function EventCard({ event }: { event: EventDto }) {
  const eligibilityText =
    event.eligibleYears.length > 0
      ? event.eligibleYears.map(formatYearLabel).join(', ')
      : 'All years';
  const registrationStatus = getEventRegistrationStatus(event);

  return (
    <article className="flex h-full flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-5 transition hover:border-indigo-500/40 hover:bg-slate-900">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-xs font-medium text-indigo-300">
            {event.category.name}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {event.featured ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-300">
                <Sparkles className="h-3 w-3" />
                Featured
              </span>
            ) : null}
            <RegistrationStatusBadge status={registrationStatus} />
            <EventModeBadge mode={event.mode} />
          </div>
        </div>

        <h3 className="mt-3 text-lg font-semibold text-white">
          <Link to={`/events/${event.slug}`} className="hover:text-indigo-300">
            {event.title}
          </Link>
        </h3>
        <p className="mt-1 text-xs font-medium text-slate-400">By {event.organiser}</p>
        <p className="mt-2.5 line-clamp-3 text-sm text-slate-300">{event.shortDescription}</p>
      </div>

      <div className="mt-5 space-y-3 border-t border-slate-800/90 pt-4">
        <dl className="grid grid-cols-2 gap-2 text-xs text-slate-400">
          <div className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span className="truncate" title="Registration deadline">
              Reg: {formatShortDate(event.registrationDeadline)}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-indigo-400" />
            <span className="truncate" title="Event start">
              Starts: {formatShortDate(event.eventStartDate)}
            </span>
          </div>
          <div className="col-span-2 flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            <span className="truncate">
              {event.participationType} • {eligibilityText}
              {event.difficultyLevel ? ` • ${event.difficultyLevel}` : ''}
            </span>
          </div>
        </dl>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/events/${event.slug}`}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-100 transition hover:border-indigo-500 hover:bg-indigo-500 hover:text-white"
          >
            View Details
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
          {event.registrationUrl ? (
            <a
              href={event.registrationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-3 py-2 text-xs font-semibold text-indigo-200 transition hover:bg-indigo-500/25"
            >
              Register
              <ExternalLink className="h-3 w-3" />
            </a>
          ) : null}
          <BookmarkButton eventId={event.id} eventTitle={event.title} variant="compact" />
        </div>
      </div>
    </article>
  );
}

export function EventCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="animate-pulse rounded-2xl border border-slate-800 bg-slate-900/50 p-5 space-y-4"
    >
      <div className="flex justify-between">
        <div className="h-5 w-24 rounded bg-slate-800" />
        <div className="h-5 w-16 rounded-full bg-slate-800" />
      </div>
      <div className="space-y-2">
        <div className="h-5 w-3/4 rounded bg-slate-800" />
        <div className="h-3 w-1/3 rounded bg-slate-800" />
        <div className="h-12 w-full rounded bg-slate-800" />
      </div>
      <div className="h-9 w-full rounded-lg bg-slate-800" />
    </div>
  );
}
