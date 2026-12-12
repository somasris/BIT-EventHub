import { getEventRegistrationStatus } from '@bit-event-hub/shared';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Calendar,
  Clock,
  ExternalLink,
  FileCheck,
  Globe,
  MapPin,
  MessageSquarePlus,
  Sparkles,
  Users,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { AlertBanner } from '../components/AlertBanner';
import { BookmarkButton } from '../components/BookmarkButton';
import { EventModeBadge, RegistrationStatusBadge } from '../components/EventBadges';
import { useAuth } from '../features/auth/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { webEnv } from '../services/env';
import { publicEventsApi } from '../services/eventsApi';
import { experiencesApi } from '../services/phase6Api';
import { toSafeExternalHref } from '../utils/urlHelpers';
import { formatDateTimeDisplay, formatShortDate } from '../utils/dateHelpers';
import { formatYearLabel } from '../utils/formHelpers';

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 border-b border-slate-200 pb-2.5 last:border-b-0 last:pb-0 dark:border-slate-800/80">
      <dt className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
        {label}
      </dt>
      <dd className="text-sm font-medium text-slate-900 dark:text-slate-100">{value}</dd>
    </div>
  );
}

export function EventDetailPage() {
  const { slug = '' } = useParams();
  const { isAuthenticated } = useAuth();

  const detailQuery = useQuery({
    queryKey: ['events', 'detail', slug],
    queryFn: () => publicEventsApi.bySlug(slug),
    enabled: Boolean(slug),
    retry: false,
  });

  const event = detailQuery.data?.event;
  useDocumentTitle(
    event ? `${event.title} — ${webEnv.appName}` : `Event Details — ${webEnv.appName}`,
  );

  const experiencesQuery = useQuery({
    queryKey: ['experiences', 'by-event', event?.id],
    queryFn: () => experiencesApi.listPublic({ eventId: event!.id, page: 1, pageSize: 6 }),
    enabled: Boolean(event?.id),
    retry: false,
  });

  if (detailQuery.isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-40 animate-pulse rounded bg-slate-200 dark:bg-slate-900" />
        <div className="h-64 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-900/70" />
      </div>
    );
  }

  if (detailQuery.error || !event) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 py-8">
        <Link
          to="/events"
          className="inline-flex items-center gap-1.5 text-sm text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Explore Events
        </Link>
        <AlertBanner variant="error" title="Event Not Found">
          {detailQuery.error instanceof Error
            ? detailQuery.error.message
            : 'This event does not exist or is not currently published.'}
        </AlertBanner>
      </div>
    );
  }

  const eligibleYearsText =
    event.eligibleYears.length > 0
      ? event.eligibleYears.map(formatYearLabel).join(', ')
      : 'Not specified';

  const eligibleDeptsText =
    event.eligibleDepartments.length > 0 ? event.eligibleDepartments.join(', ') : 'Not specified';

  const teamSizeText =
    event.participationType === 'INDIVIDUAL'
      ? 'Individual only'
      : event.minimumTeamSize || event.maximumTeamSize
        ? `${event.minimumTeamSize ?? '?'} – ${event.maximumTeamSize ?? '?'} members`
        : 'Not specified';

  const certificateText =
    event.certificateAvailable === true
      ? 'Yes, certificates provided'
      : event.certificateAvailable === false
        ? 'No'
        : 'Not specified';

  return (
    <div className="space-y-6">
      <Link
        to="/events"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Explore Events
      </Link>

      {/* Header Banner */}
      <section className="surface-card p-7">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
            {event.category.name}
          </span>
          <RegistrationStatusBadge status={getEventRegistrationStatus(event)} />
          <EventModeBadge mode={event.mode} />
          {event.featured ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
              <Sparkles className="h-3 w-3" />
              Featured
            </span>
          ) : null}
        </div>

        <h1 className="mt-3 text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
          {event.title}
        </h1>
        <p className="mt-1.5 text-sm font-medium text-slate-600 dark:text-slate-300">
          Organised by {event.organiser}
        </p>
        <p className="mt-3 max-w-3xl text-base text-slate-600 dark:text-slate-300">
          {event.shortDescription}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          {(() => {
            const safeOfficialReg = toSafeExternalHref(
              event.officialRegistrationUrl ?? event.registrationUrl,
            );
            return safeOfficialReg ? (
              <a
                href={safeOfficialReg}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
              >
                Register on Official Portal
                <ExternalLink className="h-4 w-4" />
              </a>
            ) : (
              <span className="rounded-lg border border-slate-200 bg-slate-100 px-4 py-2 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                Registration link: Not specified
              </span>
            );
          })()}

          {(() => {
            const safeProofUrl = toSafeExternalHref(event.collegeProofSubmissionUrl);
            return safeProofUrl ? (
              <a
                href={safeProofUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <FileCheck className="h-4 w-4" />
                Submit College Registration Proof
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ) : null;
          })()}

          {(() => {
            const safeWebsite = toSafeExternalHref(event.officialWebsite);
            return safeWebsite ? (
              <a
                href={safeWebsite}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Globe className="h-4 w-4" />
                Official Website
              </a>
            ) : null;
          })()}

          <BookmarkButton eventId={event.id} eventTitle={event.title} />

          {isAuthenticated ? (
            <>
              <Link
                to={`/participation/new?eventId=${encodeURIComponent(event.id)}`}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Track Participation
              </Link>
              {event.participationType !== 'INDIVIDUAL' ? (
                <Link
                  to={`/teams/discover?eventId=${encodeURIComponent(event.id)}`}
                  className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200 dark:hover:bg-emerald-500/25"
                >
                  <Users className="h-4 w-4" />
                  Find / Form Team
                </Link>
              ) : null}
            </>
          ) : null}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main Content */}
        <div className="space-y-6 lg:col-span-2">
          <section className="surface-card p-6">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              About This Event
            </h2>
            <div className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {event.description}
            </div>
          </section>

          <section className="surface-card p-6">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900 dark:text-white">
              <Users className="h-5 w-5 text-slate-700 dark:text-slate-300" />
              Eligibility &amp; Participation
            </h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <DetailRow label="Participation Type" value={event.participationType} />
              <DetailRow label="Team Size" value={teamSizeText} />
              <DetailRow label="Eligible Years" value={eligibleYearsText} />
              <DetailRow label="Eligible Departments" value={eligibleDeptsText} />
              <DetailRow
                label="Difficulty Level"
                value={event.difficultyLevel ?? 'Not specified'}
              />
              <DetailRow
                label="Eligibility Notes"
                value={event.eligibilityDescription ?? 'Not specified'}
              />
            </dl>
          </section>

          <section className="surface-card p-6">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Registration Instructions &amp; Fee
            </h2>
            <dl className="mt-4 space-y-3">
              <DetailRow
                label="Registration Fee"
                value={event.registrationFee ?? 'Not specified'}
              />
              <DetailRow
                label="Instructions"
                value={event.registrationInstructions ?? 'Not specified'}
              />
              {event.collegeProofSubmissionUrl ? (
                <DetailRow
                  label="College Registration Proof Form"
                  value={event.collegeProofSubmissionUrl}
                />
              ) : null}
            </dl>
          </section>

          {(event.rounds ?? []).length > 0 ? (
            <section className="surface-card space-y-4 p-6">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900 dark:text-white">
                <Clock className="h-5 w-5 text-slate-700 dark:text-slate-300" />
                Event Schedule &amp; Rounds
              </h2>
              <ol className="space-y-3">
                {(event.rounds ?? []).map((round, index) => (
                  <li key={round.id} className="surface-subtle space-y-1.5 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-white dark:bg-slate-100 dark:text-slate-950">
                          Round {round.roundOrder || index + 1}
                        </span>
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                          {round.name}
                        </h3>
                        {round.roundType ? (
                          <span className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                            {round.roundType}
                          </span>
                        ) : null}
                        {round.isFinale ? (
                          <span className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200">
                            Grand Finale
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <div className="grid gap-2 text-xs text-slate-600 sm:grid-cols-2 dark:text-slate-300">
                      <p>
                        <strong>Begins / Round Date:</strong>{' '}
                        {round.roundDate
                          ? round.roundEndDate
                            ? `${formatDateTimeDisplay(round.roundDate)} — ${formatDateTimeDisplay(round.roundEndDate)}`
                            : formatDateTimeDisplay(round.roundDate)
                          : (round.beginsText ?? round.originalDateText ?? 'Not specified')}
                      </p>
                      <p>
                        <strong>Ends / Round Submission Deadline:</strong>{' '}
                        {round.submissionDeadline
                          ? formatDateTimeDisplay(round.submissionDeadline)
                          : (round.endsText ?? 'Not specified')}
                      </p>
                    </div>
                    {round.description ? (
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        {round.description}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          {/* Participant Experiences */}
          <section className="surface-card space-y-4 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900 dark:text-white">
                <BookOpen className="h-5 w-5 text-slate-700 dark:text-slate-300" />
                Participant Experiences
              </h2>
              {isAuthenticated ? (
                <Link
                  to={`/experiences/new?eventId=${event.id}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-200/80 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" />
                  Share Experience
                </Link>
              ) : null}
            </div>

            {experiencesQuery.isLoading ? (
              <div className="h-20 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
            ) : (experiencesQuery.data?.items.length ?? 0) === 0 ? (
              <p className="text-sm text-slate-600 dark:text-slate-400">
                No approved participant experiences shared for this event yet.
              </p>
            ) : (
              <div className="space-y-3">
                {experiencesQuery.data!.items.map((exp) => (
                  <div key={exp.id} className="surface-subtle space-y-1.5 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Link
                        to={`/experiences/${exp.id}`}
                        className="text-sm font-semibold text-slate-900 hover:text-slate-700 dark:text-white dark:hover:text-white"
                      >
                        {exp.title}
                      </Link>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {formatShortDate(exp.publishedAt ?? exp.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      By{' '}
                      <Link
                        to={`/members/${exp.author.id}`}
                        className="font-medium hover:text-slate-700 hover:underline dark:hover:text-white"
                      >
                        {exp.author.name}
                      </Link>
                    </p>
                    <p className="line-clamp-2 text-sm text-slate-600 dark:text-slate-300">
                      {exp.description}
                    </p>
                    <Link
                      to={`/experiences/${exp.id}`}
                      className="inline-block text-xs font-semibold text-slate-700 hover:underline dark:text-slate-300"
                    >
                      Read Full Reflection →
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Sidebar */}
        <aside className="space-y-6">
          <section className="surface-card p-6">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
              <Calendar className="h-4 w-4 text-slate-700 dark:text-slate-300" />
              Important Dates (Local Time)
            </h2>
            <dl className="mt-4 space-y-3">
              <DetailRow
                label="Registration Opens"
                value={formatDateTimeDisplay(event.registrationStartDate)}
              />
              <DetailRow
                label="Registration Deadline"
                value={formatDateTimeDisplay(event.registrationDeadline)}
              />
              <DetailRow label="Event Starts" value={formatDateTimeDisplay(event.eventStartDate)} />
              <DetailRow label="Event Ends" value={formatDateTimeDisplay(event.eventEndDate)} />
              <DetailRow
                label="Submission Deadline"
                value={formatDateTimeDisplay(event.submissionDeadline)}
              />
              <DetailRow
                label="Result Announcement"
                value={formatDateTimeDisplay(event.resultAnnouncementDate)}
              />
            </dl>
          </section>

          <section className="surface-card p-6">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
              <Award className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              Venue &amp; Rewards
            </h2>
            <dl className="mt-4 space-y-3">
              <DetailRow label="Mode" value={event.mode} />
              <div className="flex flex-col gap-0.5 border-b border-slate-200 pb-2.5 dark:border-slate-800/80">
                <dt className="flex items-center gap-1 text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <MapPin className="h-3.5 w-3.5" />
                  Venue
                </dt>
                <dd className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {event.venue ?? 'Not specified'}
                </dd>
              </div>
              <DetailRow label="Prizes" value={event.prizeInformation ?? 'Not specified'} />
              <DetailRow label="Certificates" value={certificateText} />
              <DetailRow
                label="Official Website"
                value={event.officialWebsite ?? 'Not specified'}
              />
            </dl>
          </section>
        </aside>
      </div>
    </div>
  );
}
