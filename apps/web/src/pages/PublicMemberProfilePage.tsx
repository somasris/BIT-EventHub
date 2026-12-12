import { useQuery } from '@tanstack/react-query';
import { Award, BookOpen, ExternalLink, FileText, GraduationCap } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { AlertBanner } from '../components/AlertBanner';
import { AchievementLevelBadge, VisibilityBadge } from '../components/EventBadges';
import { useAuth } from '../features/auth/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { webEnv } from '../services/env';
import { achievementsApi, resolveAssetUrl } from '../services/phase6Api';
import { formatShortDate } from '../utils/dateHelpers';
import { formatAchievementCategory, formatYearLabel } from '../utils/formHelpers';

export function PublicMemberProfilePage() {
  const { id = '' } = useParams();
  const { user } = useAuth();

  const showcaseQuery = useQuery({
    queryKey: ['members', 'showcase', id, user?.id ?? 'anon'],
    queryFn: () => achievementsApi.publicShowcase(id),
    enabled: Boolean(id),
  });

  const profile = showcaseQuery.data?.profile;
  useDocumentTitle(`${profile?.name ?? 'Member Showcase'} — ${webEnv.appName}`);

  if (showcaseQuery.isLoading) {
    return <div className="h-64 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-900/60" />;
  }

  if (showcaseQuery.error || !profile) {
    return (
      <AlertBanner variant="error">
        {showcaseQuery.error instanceof Error
          ? showcaseQuery.error.message
          : 'Member showcase profile not found.'}
      </AlertBanner>
    );
  }

  const isOwnShowcase = user?.id === profile.id;

  return (
    <div className="space-y-6">
      <section className="surface-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              BIT Member Profile
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
              {profile.name}
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
              <GraduationCap className="h-4 w-4 text-slate-700 dark:text-slate-300" />
              {profile.department ?? 'Department N/A'}
              {profile.yearOfStudy ? ` • ${formatYearLabel(profile.yearOfStudy)}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isOwnShowcase ? (
              <Link
                to="/achievements"
                className="rounded-lg bg-slate-950 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
              >
                Manage My Achievements
              </Link>
            ) : null}
          </div>
        </div>

        {profile.bio ? (
          <p className="mt-4 text-sm text-slate-700 dark:text-slate-300">{profile.bio}</p>
        ) : null}

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {profile.skills.length > 0 ? (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Skills
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {profile.skills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-md border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          {profile.interests.length > 0 ? (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Event Interests
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {profile.interests.map((interest) => (
                  <span
                    key={interest}
                    className="rounded-md border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    {interest}
                  </span>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {/* Achievements */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900 dark:text-white">
            <Award className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            Achievements ({profile.stats.visibleAchievementsCount})
          </h2>
        </div>

        {profile.achievements.length === 0 ? (
          <div className="surface-card p-6 text-sm text-slate-600 dark:text-slate-400">
            No visible achievements shared yet.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {profile.achievements.map((ach) => (
              <article key={ach.id} className="surface-card space-y-2.5 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-md border border-slate-300 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    {formatAchievementCategory(ach.category)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <AchievementLevelBadge level={ach.level} />
                    <VisibilityBadge visibility={ach.visibility} />
                  </div>
                </div>

                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  {ach.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {ach.eventName}
                  {ach.organizer ? ` • ${ach.organizer}` : ''} •{' '}
                  {formatShortDate(ach.achievementDate)}
                </p>

                {ach.description ? (
                  <p className="text-sm text-slate-600 dark:text-slate-300">{ach.description}</p>
                ) : null}

                <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                  {ach.proofFile ? (
                    <a
                      href={resolveAssetUrl(ach.proofFile.url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-slate-700 hover:underline dark:text-slate-300"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      View Certificate / Proof
                    </a>
                  ) : null}
                  {ach.proofReference ? (
                    <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                      <ExternalLink className="h-3.5 w-3.5" />
                      Ref: {ach.proofReference}
                    </span>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Published Experiences */}
      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900 dark:text-white">
          <BookOpen className="h-5 w-5 text-slate-700 dark:text-slate-300" />
          Shared Experiences ({profile.stats.publishedExperiencesCount})
        </h2>

        {profile.experiences.length === 0 ? (
          <div className="surface-card p-6 text-sm text-slate-600 dark:text-slate-400">
            No published event experiences yet.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {profile.experiences.map((exp) => (
              <article key={exp.id} className="surface-card space-y-2 p-5">
                <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  {exp.eventTitle}
                </p>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  <Link
                    to={`/experiences/${exp.id}`}
                    className="hover:text-slate-600 dark:hover:text-slate-300"
                  >
                    {exp.title}
                  </Link>
                </h3>
                <p className="line-clamp-3 text-sm text-slate-600 dark:text-slate-300">
                  {exp.description}
                </p>
                <Link
                  to={`/experiences/${exp.id}`}
                  className="inline-block text-xs font-semibold text-slate-700 hover:underline dark:text-slate-300"
                >
                  Read More →
                </Link>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
