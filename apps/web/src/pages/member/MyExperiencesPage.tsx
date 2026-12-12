import { EXPERIENCE_MODERATION_STATUSES, EXPERIENCE_STATUSES } from '@bit-event-hub/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Edit3, Eye, Plus, Search, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertBanner } from '../../components/AlertBanner';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { ExperienceModerationBadge, ExperienceStatusBadge } from '../../components/EventBadges';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { webEnv } from '../../services/env';
import { experiencesApi } from '../../services/phase6Api';
import { formatShortDate } from '../../utils/dateHelpers';

export function MyExperiencesPage() {
  useDocumentTitle(`My Experiences — ${webEnv.appName}`);
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [moderationStatus, setModerationStatus] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  const query = useQuery({
    queryKey: ['member', 'experiences', { page, status, moderationStatus, search }],
    queryFn: () =>
      experiencesApi.listMine({
        page,
        pageSize: 12,
        status: (status || undefined) as never,
        moderationStatus: (moderationStatus || undefined) as never,
        search: search || undefined,
      }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => experiencesApi.remove(id),
    onSuccess: (res) => {
      setFeedback({ type: 'success', message: res.message });
      setDeleteId(null);
      void queryClient.invalidateQueries({ queryKey: ['member', 'experiences'] });
      void queryClient.invalidateQueries({ queryKey: ['experiences'] });
      void queryClient.invalidateQueries({ queryKey: ['member', 'dashboard'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to delete experience.',
      });
      setDeleteId(null);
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
            Community Reflections
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">My Experiences</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Manage draft and published event stories. Published submissions appear publicly after
            moderator approval.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            to="/experiences"
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Browse Approved Experiences
          </Link>
          <Link
            to="/experiences/new"
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            <Plus className="h-4 w-4" />
            Write Experience
          </Link>
        </div>
      </div>

      {feedback ? <AlertBanner variant={feedback.type}>{feedback.message}</AlertBanner> : null}

      <section className="surface-card grid gap-3 p-4 sm:grid-cols-4">
        <form onSubmit={handleSearch} className="flex gap-2 sm:col-span-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400 dark:text-slate-500" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search your posts..."
              aria-label="Search my experiences"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-slate-950 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            Filter
          </button>
        </form>

        <select
          aria-label="Filter by post status"
          value={status}
          onChange={(e) => {
            setPage(1);
            setStatus(e.target.value);
          }}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        >
          <option value="">All post states</option>
          {EXPERIENCE_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by moderation status"
          value={moderationStatus}
          onChange={(e) => {
            setPage(1);
            setModerationStatus(e.target.value);
          }}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        >
          <option value="">All review states</option>
          {EXPERIENCE_MODERATION_STATUSES.map((m) => (
            <option key={m} value={m}>
              {m}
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
          {query.error instanceof Error ? query.error.message : 'Unable to load your experiences.'}
        </AlertBanner>
      ) : !data || data.items.length === 0 ? (
        <div className="surface-card p-10 text-center">
          <BookOpen className="mx-auto h-8 w-8 text-slate-400 dark:text-slate-500" />
          <p className="mt-3 text-base font-medium text-slate-900 dark:text-white">
            No experience posts yet
          </p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Share what you learned, challenges solved, and tips for future participants.
          </p>
          <Link
            to="/experiences/new"
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            <Plus className="h-4 w-4" />
            Write Your First Experience
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {data.items.map((exp) => (
            <article key={exp.id} className="surface-card space-y-3 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                      {exp.title}
                    </h2>
                    <ExperienceStatusBadge status={exp.status} />
                    {exp.status === 'PUBLISHED' || exp.moderationStatus !== 'PENDING' ? (
                      <ExperienceModerationBadge moderationStatus={exp.moderationStatus} />
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Event: {exp.eventTitle} • Updated {formatShortDate(exp.updatedAt)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to={`/experiences/${exp.id}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview
                  </Link>
                  <Link
                    to={`/experiences/${exp.id}/edit`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </Link>
                  <button
                    type="button"
                    onClick={() => setDeleteId(exp.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200 dark:hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </div>

              <p className="line-clamp-2 text-sm text-slate-600 dark:text-slate-300">
                {exp.description}
              </p>

              {exp.moderationNote ? (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-950/25 dark:text-amber-200">
                  Moderator feedback: {exp.moderationNote}
                </div>
              ) : null}
            </article>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete Experience Post"
        description="Are you sure you want to delete this experience post and its uploaded photos?"
        confirmLabel="Delete Post"
        variant="danger"
        isPending={deleteMutation.isPending}
        onCancel={() => setDeleteId(null)}
        onConfirm={() => {
          if (deleteId) deleteMutation.mutate(deleteId);
        }}
      />
    </div>
  );
}
