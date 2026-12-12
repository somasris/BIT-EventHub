import { EXPERIENCE_MODERATION_STATUSES, EXPERIENCE_STATUSES } from '@bit-event-hub/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Eye, Search, ShieldAlert, Trash2, XCircle } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertBanner } from '../../components/AlertBanner';
import { ExperienceModerationBadge, ExperienceStatusBadge } from '../../components/EventBadges';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { webEnv } from '../../services/env';
import { adminExperiencesApi, resolveAssetUrl } from '../../services/phase6Api';
import { formatDateTimeDisplay } from '../../utils/dateHelpers';

export function AdminExperiencesPage() {
  useDocumentTitle(`Moderate Experiences — ${webEnv.appName}`);
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('PUBLISHED');
  const [moderationStatus, setModerationStatus] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [actionTarget, setActionTarget] = useState<{
    id: string;
    title: string;
    kind: 'reject' | 'remove';
  } | null>(null);
  const [reasonInput, setReasonInput] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  const listQuery = useQuery({
    queryKey: ['admin', 'experiences', { page, status, moderationStatus, search }],
    queryFn: () =>
      adminExperiencesApi.list({
        page,
        pageSize: 15,
        status: (status || undefined) as never,
        moderationStatus: (moderationStatus || undefined) as never,
        search: search || undefined,
      }),
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) => adminExperiencesApi.approve(id, { note: null }),
    onSuccess: (res) => {
      setFeedback({ type: 'success', message: res.message });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'experiences'] });
      void queryClient.invalidateQueries({ queryKey: ['experiences'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to approve experience.',
      });
    },
  });

  const moderateMutation = useMutation({
    mutationFn: async ({
      id,
      kind,
      reason,
    }: {
      id: string;
      kind: 'reject' | 'remove';
      reason: string;
    }) => {
      if (kind === 'reject') {
        return adminExperiencesApi.reject(id, { note: reason.trim() || null });
      }
      return adminExperiencesApi.remove(id, { reason: reason.trim() });
    },
    onSuccess: (res) => {
      setFeedback({ type: 'success', message: res.message });
      setActionTarget(null);
      setReasonInput('');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'experiences'] });
      void queryClient.invalidateQueries({ queryKey: ['experiences'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to update moderation status.',
      });
    },
  });

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  const data = listQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Content Governance
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
            Experience Moderation
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Review member-submitted experiences, approve worthy posts for public display, or
            reject/remove inappropriate content.
          </p>
        </div>
        <Link
          to="/admin/analytics"
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          View Analytics Dashboard
        </Link>
      </div>

      {feedback ? <AlertBanner variant={feedback.type}>{feedback.message}</AlertBanner> : null}

      {/* Filters */}
      <section className="surface-card grid gap-3 p-4 sm:grid-cols-4">
        <form onSubmit={handleSearch} className="flex gap-2 sm:col-span-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400 dark:text-slate-500" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search title, event, or content..."
              aria-label="Search experiences for moderation"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-slate-950 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            Search
          </button>
        </form>

        <select
          aria-label="Filter by post state"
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
          aria-label="Filter by moderation state"
          value={moderationStatus}
          onChange={(e) => {
            setPage(1);
            setModerationStatus(e.target.value);
          }}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        >
          <option value="">All moderation states</option>
          {EXPERIENCE_MODERATION_STATUSES.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </section>

      {actionTarget ? (
        <section className="space-y-3 rounded-xl border border-rose-200 bg-rose-50/70 p-5 dark:border-rose-500/40 dark:bg-rose-950/20">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-rose-900 dark:text-rose-200">
              <ShieldAlert className="h-4 w-4" />
              {actionTarget.kind === 'reject' ? 'Reject Experience' : 'Remove Experience'}:{' '}
              {actionTarget.title}
            </h2>
            <button
              type="button"
              onClick={() => {
                setActionTarget(null);
                setReasonInput('');
              }}
              className="text-xs text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            >
              Cancel
            </button>
          </div>
          <textarea
            rows={2}
            value={reasonInput}
            onChange={(e) => setReasonInput(e.target.value)}
            placeholder={
              actionTarget.kind === 'remove'
                ? 'Required: provide the policy or content moderation reason...'
                : 'Optional feedback explaining why revision is needed...'
            }
            aria-label="Moderation reason"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={moderateMutation.isPending}
              onClick={() =>
                moderateMutation.mutate({
                  id: actionTarget.id,
                  kind: actionTarget.kind,
                  reason: reasonInput,
                })
              }
              className="rounded-lg bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
            >
              {moderateMutation.isPending
                ? 'Submitting...'
                : actionTarget.kind === 'reject'
                  ? 'Confirm Rejection'
                  : 'Confirm Removal'}
            </button>
          </div>
        </section>
      ) : null}

      {listQuery.isLoading ? (
        <div className="space-y-3">
          <div className="h-28 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-900/60" />
          <div className="h-28 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-900/60" />
        </div>
      ) : listQuery.error ? (
        <AlertBanner variant="error">
          {listQuery.error instanceof Error ? listQuery.error.message : 'Unable to load queue.'}
        </AlertBanner>
      ) : !data || data.items.length === 0 ? (
        <div className="surface-card p-10 text-center text-sm text-slate-600 dark:text-slate-400">
          No experience posts match the selected moderation filters.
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
                    <ExperienceModerationBadge moderationStatus={exp.moderationStatus} />
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Author: {exp.author.name} • Event: {exp.eventTitle} • Submitted{' '}
                    {formatDateTimeDisplay(exp.createdAt)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to={`/experiences/${exp.id}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    View
                  </Link>
                  {exp.status === 'PUBLISHED' && exp.moderationStatus !== 'APPROVED' ? (
                    <button
                      type="button"
                      disabled={approveMutation.isPending}
                      onClick={() => approveMutation.mutate(exp.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Approve
                    </button>
                  ) : null}
                  {exp.moderationStatus !== 'REJECTED' && exp.moderationStatus !== 'REMOVED' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setActionTarget({ id: exp.id, title: exp.title, kind: 'reject' });
                        setReasonInput('');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200 dark:hover:bg-amber-500/20"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </button>
                  ) : null}
                  {exp.moderationStatus !== 'REMOVED' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setActionTarget({ id: exp.id, title: exp.title, kind: 'remove' });
                        setReasonInput('');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200 dark:hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  ) : null}
                </div>
              </div>

              <p className="whitespace-pre-line text-sm text-slate-700 dark:text-slate-300">
                {exp.description}
              </p>

              {exp.images.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {exp.images.map((img) => (
                    <a
                      key={img.id}
                      href={resolveAssetUrl(img.url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="overflow-hidden rounded border border-slate-200 dark:border-slate-700"
                    >
                      <img
                        src={resolveAssetUrl(img.url)}
                        alt={img.originalFilename}
                        className="h-14 w-20 object-cover"
                      />
                    </a>
                  ))}
                </div>
              ) : null}

              {exp.moderationNote ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Latest moderation note: {exp.moderationNote}
                </p>
              ) : null}
            </article>
          ))}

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
        </div>
      )}
    </div>
  );
}
