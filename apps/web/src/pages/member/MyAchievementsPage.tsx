import {
  ACHIEVEMENT_CATEGORIES,
  ACHIEVEMENT_LEVELS,
  CONTENT_VISIBILITIES,
} from '@bit-event-hub/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  Edit3,
  ExternalLink,
  FileText,
  Plus,
  Search,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertBanner } from '../../components/AlertBanner';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { AchievementLevelBadge, VisibilityBadge } from '../../components/EventBadges';
import { useAuth } from '../../features/auth/useAuth';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { webEnv } from '../../services/env';
import { achievementsApi, resolveAssetUrl } from '../../services/phase6Api';
import { formatShortDate } from '../../utils/dateHelpers';
import { formatAchievementCategory, formatAchievementLevel } from '../../utils/formHelpers';

export function MyAchievementsPage() {
  useDocumentTitle(`My Achievements — ${webEnv.appName}`);
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [category, setCategory] = useState('');
  const [level, setLevel] = useState('');
  const [visibility, setVisibility] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  const query = useQuery({
    queryKey: ['member', 'achievements', { page, category, level, visibility, search }],
    queryFn: () =>
      achievementsApi.listMine({
        page,
        pageSize: 12,
        category: (category || undefined) as never,
        level: (level || undefined) as never,
        visibility: (visibility || undefined) as never,
        search: search || undefined,
      }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => achievementsApi.remove(id),
    onSuccess: (res) => {
      setFeedback({ type: 'success', message: res.message });
      setDeleteTargetId(null);
      void queryClient.invalidateQueries({ queryKey: ['member', 'achievements'] });
      void queryClient.invalidateQueries({ queryKey: ['member', 'dashboard'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to delete achievement.',
      });
      setDeleteTargetId(null);
    },
  });

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  const data = query.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Portfolio &amp; Recognition
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
            My Achievements
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Track awards, certifications, competition placements, and verified proofs with flexible
            visibility.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {user ? (
            <Link
              to={`/members/${user.id}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <UserCheck className="h-3.5 w-3.5 text-slate-700 dark:text-slate-300" />
              View Public Profile
            </Link>
          ) : null}
          <Link
            to="/achievements/new"
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            <Plus className="h-4 w-4" />
            Add Achievement
          </Link>
        </div>
      </div>

      {feedback ? <AlertBanner variant={feedback.type}>{feedback.message}</AlertBanner> : null}

      {/* Filters */}
      <section className="surface-card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <form onSubmit={handleSearch} className="flex gap-2 lg:col-span-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400 dark:text-slate-500" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search title, event, or organizer..."
              aria-label="Search achievements"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-slate-950 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            Go
          </button>
        </form>

        <select
          aria-label="Filter by category"
          value={category}
          onChange={(e) => {
            setPage(1);
            setCategory(e.target.value);
          }}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        >
          <option value="">All categories</option>
          {ACHIEVEMENT_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {formatAchievementCategory(c)}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by level"
          value={level}
          onChange={(e) => {
            setPage(1);
            setLevel(e.target.value);
          }}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        >
          <option value="">All levels</option>
          {ACHIEVEMENT_LEVELS.map((l) => (
            <option key={l} value={l}>
              {formatAchievementLevel(l)}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by visibility"
          value={visibility}
          onChange={(e) => {
            setPage(1);
            setVisibility(e.target.value);
          }}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        >
          <option value="">All visibilities</option>
          {CONTENT_VISIBILITIES.map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>
      </section>

      {query.isLoading ? (
        <div className="space-y-3">
          <div className="h-28 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-900/60" />
          <div className="h-28 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-900/60" />
        </div>
      ) : query.error ? (
        <AlertBanner variant="error">
          {query.error instanceof Error ? query.error.message : 'Unable to load achievements.'}
        </AlertBanner>
      ) : !data || data.items.length === 0 ? (
        <div className="surface-card p-10 text-center">
          <Award className="mx-auto h-8 w-8 text-slate-400 dark:text-slate-500" />
          <p className="mt-3 text-base font-medium text-slate-900 dark:text-white">
            No achievements recorded yet
          </p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Log your hackathon wins, symposium papers, certifications, and competition milestones.
          </p>
          <Link
            to="/achievements/new"
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            <Plus className="h-4 w-4" />
            Add First Achievement
          </Link>
        </div>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {data.items.map((ach) => (
              <article key={ach.id} className="surface-card flex flex-col justify-between p-5">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-md border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {formatAchievementCategory(ach.category)}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <AchievementLevelBadge level={ach.level} />
                      <VisibilityBadge visibility={ach.visibility} />
                    </div>
                  </div>

                  <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                    {ach.title}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {ach.eventName}
                    {ach.organizer ? ` • ${ach.organizer}` : ''} •{' '}
                    {formatShortDate(ach.achievementDate)}
                  </p>

                  {ach.description ? (
                    <p className="text-sm text-slate-600 dark:text-slate-300">{ach.description}</p>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    {ach.event ? (
                      <Link
                        to={`/events/${ach.event.slug}`}
                        className="font-medium text-slate-700 hover:underline dark:text-slate-300"
                      >
                        Linked Event: {ach.event.title}
                      </Link>
                    ) : null}
                    {ach.proofFile ? (
                      <a
                        href={resolveAssetUrl(ach.proofFile.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-emerald-700 hover:underline dark:text-emerald-300"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        Certificate ({ach.proofFile.originalFilename})
                      </a>
                    ) : null}
                    {ach.proofReference ? (
                      <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                        <ExternalLink className="h-3.5 w-3.5" />
                        {ach.proofReference}
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                  <Link
                    to={`/achievements/${ach.id}/edit`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </Link>
                  <button
                    type="button"
                    onClick={() => setDeleteTargetId(ach.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200 dark:hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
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
                  onClick={() => setPage((p) => p - 1)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={data.pagination.page >= data.pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Next
                </button>
              </div>
            </div>
          ) : null}
        </>
      )}

      <ConfirmDialog
        open={Boolean(deleteTargetId)}
        title="Delete Achievement"
        description="Are you sure you want to permanently remove this achievement and any uploaded proof file?"
        confirmLabel="Delete Achievement"
        variant="danger"
        isPending={deleteMutation.isPending}
        onCancel={() => setDeleteTargetId(null)}
        onConfirm={() => {
          if (deleteTargetId) deleteMutation.mutate(deleteTargetId);
        }}
      />
    </div>
  );
}
