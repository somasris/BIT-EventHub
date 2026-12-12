import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Calendar, Edit3, Lightbulb, ShieldAlert, User } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { AlertBanner } from '../components/AlertBanner';
import {
  ExperienceModerationBadge,
  ExperienceStatusBadge,
  ParticipationStatusBadge,
} from '../components/EventBadges';
import { useAuth } from '../features/auth/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { webEnv } from '../services/env';
import { experiencesApi, resolveAssetUrl } from '../services/phase6Api';
import { formatDateTimeDisplay } from '../utils/dateHelpers';
import { formatYearLabel } from '../utils/formHelpers';

export function ExperienceDetailPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();

  const detailQuery = useQuery({
    queryKey: ['experiences', 'detail', id],
    queryFn: () => experiencesApi.detailPublic(id),
    enabled: Boolean(id),
  });

  const exp = detailQuery.data?.experience;
  useDocumentTitle(`${exp?.title ?? 'Experience Detail'} — ${webEnv.appName}`);

  if (detailQuery.isLoading) {
    return <div className="h-64 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-900/60" />;
  }

  if (detailQuery.error || !exp) {
    return (
      <div className="space-y-4">
        <Link
          to="/experiences"
          className="inline-flex items-center gap-1.5 text-sm text-slate-700 dark:text-slate-300"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Experiences
        </Link>
        <AlertBanner variant="error">
          {detailQuery.error instanceof Error
            ? detailQuery.error.message
            : 'Experience post not found.'}
        </AlertBanner>
      </div>
    );
  }

  const isOwner = user?.id === exp.userId;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/experiences"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Experiences
        </Link>

        {isOwner ? (
          <Link
            to={`/experiences/${exp.id}/edit`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Edit3 className="h-3.5 w-3.5" />
            Edit Experience
          </Link>
        ) : null}
      </div>

      <article className="surface-card space-y-6 p-7">
        <div className="space-y-2 border-b border-slate-200 pb-5 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            {exp.event?.status === 'PUBLISHED' ? (
              <Link
                to={`/events/${exp.event.slug}`}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-800 hover:bg-slate-200/80 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Calendar className="h-3.5 w-3.5" />
                {exp.eventTitle}
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <Calendar className="h-3.5 w-3.5" />
                {exp.eventTitle}
              </span>
            )}

            {exp.participation ? (
              <ParticipationStatusBadge status={exp.participation.status} />
            ) : null}
            {isOwner || user?.role === 'ADMIN' ? (
              <>
                <ExperienceStatusBadge status={exp.status} />
                <ExperienceModerationBadge moderationStatus={exp.moderationStatus} />
              </>
            ) : null}
          </div>

          <h1 className="text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
            {exp.title}
          </h1>

          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            <Link
              to={`/members/${exp.author.id}`}
              className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-slate-700 hover:underline dark:text-slate-200 dark:hover:text-white"
            >
              <User className="h-3.5 w-3.5" />
              {exp.author.name}
              {exp.author.department ? ` • ${exp.author.department}` : ''}
              {exp.author.yearOfStudy ? ` (${formatYearLabel(exp.author.yearOfStudy)})` : ''}
            </Link>
            <span>Published: {formatDateTimeDisplay(exp.publishedAt ?? exp.createdAt)}</span>
          </div>
        </div>

        {exp.moderationNote && (isOwner || user?.role === 'ADMIN') ? (
          <AlertBanner variant={exp.moderationStatus === 'APPROVED' ? 'info' : 'warning'}>
            Moderator note: {exp.moderationNote}
          </AlertBanner>
        ) : null}

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Event Experience
          </h2>
          <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            {exp.description}
          </p>
        </section>

        {exp.whatLearned ? (
          <section className="surface-subtle space-y-1.5 p-4">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
              <Lightbulb className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              What Was Learned
            </h2>
            <p className="whitespace-pre-line text-sm text-slate-700 dark:text-slate-300">
              {exp.whatLearned}
            </p>
          </section>
        ) : null}

        {exp.challengesFaced ? (
          <section className="surface-subtle space-y-1.5 p-4">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
              <ShieldAlert className="h-4 w-4 text-rose-600 dark:text-rose-400" />
              Challenges Faced
            </h2>
            <p className="whitespace-pre-line text-sm text-slate-700 dark:text-slate-300">
              {exp.challengesFaced}
            </p>
          </section>
        ) : null}

        {exp.tipsForParticipants ? (
          <section className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-500/30 dark:bg-emerald-950/20">
            <h2 className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
              Tips for Future Participants
            </h2>
            <p className="mt-1 whitespace-pre-line text-sm text-emerald-900/90 dark:text-emerald-100/90">
              {exp.tipsForParticipants}
            </p>
          </section>
        ) : null}

        {exp.images.length > 0 ? (
          <section className="space-y-3">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Photos</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {exp.images.map((img) => (
                <a
                  key={img.id}
                  href={resolveAssetUrl(img.url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50 transition hover:border-slate-400 dark:border-slate-800 dark:bg-slate-950"
                >
                  <img
                    src={resolveAssetUrl(img.url)}
                    alt={img.originalFilename}
                    className="h-52 w-full object-cover"
                  />
                </a>
              ))}
            </div>
          </section>
        ) : null}
      </article>
    </div>
  );
}
