import { getEventRegistrationStatus, type EventDto } from '@bit-event-hub/shared';
import { ArrowUpRight, Calendar, Clock, ExternalLink, Sparkles, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatShortDate } from '../utils/dateHelpers';
import { formatYearLabel } from '../utils/formHelpers';
import { toSafeExternalHref } from '../utils/urlHelpers';
import { BookmarkButton } from './BookmarkButton';
import { EventModeBadge, RegistrationStatusBadge } from './EventBadges';

export function EventCard({ event }: { event: EventDto }) {
  const eligibilityText =
    event.eligibleYears.length > 0
      ? event.eligibleYears.map(formatYearLabel).join(', ')
      : 'All years';
  const registrationStatus = getEventRegistrationStatus(event);

  return (
    <article className="surface-card flex h-full flex-col justify-between p-5 transition hover:border-slate-400 dark:hover:border-slate-600">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-md border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
            {event.category.name}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {event.featured ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
                <Sparkles className="h-3 w-3" />
                Featured
              </span>
            ) : null}
            <RegistrationStatusBadge status={registrationStatus} />
            <EventModeBadge mode={event.mode} />
          </div>
        </div>

        <h3 className="mt-3 text-base font-semibold leading-snug text-slate-900 dark:text-white">
          <Link
            to={`/events/${event.slug}`}
            className="hover:text-slate-600 dark:hover:text-slate-300"
          >
            {event.title}
          </Link>
        </h3>
        <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
          By {event.organiser}
        </p>
        <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {event.shortDescription}
        </p>
      </div>

      <div className="mt-5 space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800/90">
        <dl className="grid grid-cols-2 gap-2 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
            <span className="truncate" title="Registration deadline">
              Reg: {formatShortDate(event.registrationDeadline)}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
            <span className="truncate" title="Event start">
              Starts: {formatShortDate(event.eventStartDate)}
            </span>
          </div>
          <div className="col-span-2 flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span className="truncate">
              {event.participationType} • {eligibilityText}
              {event.difficultyLevel ? ` • ${event.difficultyLevel}` : ''}
            </span>
          </div>
        </dl>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/events/${event.slug}`}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition hover:border-slate-950 hover:bg-slate-950 hover:text-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-slate-100 dark:hover:bg-slate-100 dark:hover:text-slate-950"
          >
            View Details
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
          {(() => {
            const safeRegUrl = toSafeExternalHref(event.registrationUrl);
            return safeRegUrl ? (
              <a
                href={safeRegUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-950 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
              >
                Register
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : null;
          })()}
          <BookmarkButton eventId={event.id} eventTitle={event.title} variant="compact" />
        </div>
      </div>
    </article>
  );
}

export function EventCardSkeleton() {
  return (
    <div aria-hidden="true" className="surface-card animate-pulse space-y-4 p-5">
      <div className="flex justify-between">
        <div className="h-5 w-24 rounded bg-slate-200 dark:bg-slate-800" />
        <div className="h-5 w-16 rounded-full bg-slate-200 dark:bg-slate-800" />
      </div>
      <div className="space-y-2">
        <div className="h-5 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
        <div className="h-3 w-1/3 rounded bg-slate-200 dark:bg-slate-800" />
        <div className="h-12 w-full rounded bg-slate-200 dark:bg-slate-800" />
      </div>
      <div className="h-9 w-full rounded-lg bg-slate-200 dark:bg-slate-800" />
    </div>
  );
}
