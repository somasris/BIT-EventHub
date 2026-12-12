import { PARTICIPATION_STATUSES, type ParticipationStatus } from '@bit-event-hub/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, Edit2, Plus, Search, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertBanner } from '../../components/AlertBanner';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { ParticipationStatusBadge } from '../../components/EventBadges';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { ApiClientError } from '../../services/apiClient';
import { webEnv } from '../../services/env';
import { publicEventsApi } from '../../services/eventsApi';
import { participationApi } from '../../services/phase5Api';
import { formatShortDate } from '../../utils/dateHelpers';

export function MyParticipationPage() {
  useDocumentTitle(`My Participation — ${webEnv.appName}`);
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<ParticipationStatus | ''>('');
  const [categoryId, setCategoryId] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  const categoriesQuery = useQuery({
    queryKey: ['events', 'categories'],
    queryFn: () => publicEventsApi.categories(),
  });

  const listQuery = useQuery({
    queryKey: ['member', 'participation', { status: statusFilter, categoryId, search, page }],
    queryFn: () =>
      participationApi.list({
        page,
        pageSize: 12,
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(categoryId ? { categoryId } : {}),
        ...(search ? { search } : {}),
      }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => participationApi.remove(id),
    onSuccess: async (res) => {
      setDeleteTarget(null);
      setFeedback({ type: 'success', message: res.message });
      await queryClient.invalidateQueries({ queryKey: ['member', 'participation'] });
      await queryClient.invalidateQueries({ queryKey: ['member', 'dashboard'] });
    },
    onError: (err) => {
      setDeleteTarget(null);
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to delete record.',
      });
    },
  });

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  }

  const data = listQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
            Personal Tracker
          </p>
          <h1 className="mt-1 text-2xl font-bold text-white">My Participation</h1>
          <p className="mt-1 text-sm text-slate-400">
            Maintain your personal log of events, teams, registration dates, and outcomes. Records
            here are personal logs and do not substitute for official event verification.
          </p>
        </div>

        <Link
          to="/participation/new"
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400"
        >
          <Plus className="h-4 w-4" />
          Add Participation Record
        </Link>
      </div>

      {feedback ? <AlertBanner variant={feedback.type}>{feedback.message}</AlertBanner> : null}

      {/* Filters */}
      <section className="grid gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:grid-cols-4">
        <form onSubmit={handleSearch} className="flex gap-2 sm:col-span-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search event title or outcome..."
              aria-label="Search participation records"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-indigo-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-400"
          >
            Search
          </button>
        </form>

        <div>
          <select
            aria-label="Filter by participation status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter((e.target.value as ParticipationStatus) || '');
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
          >
            <option value="">All statuses</option>
            {PARTICIPATION_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div>
          <select
            aria-label="Filter by event category"
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
          >
            <option value="">All categories</option>
            {(categoriesQuery.data?.items ?? []).map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>
      </section>

      {listQuery.isLoading ? (
        <div className="space-y-3">
          <div className="h-28 animate-pulse rounded-2xl bg-slate-900/60" />
          <div className="h-28 animate-pulse rounded-2xl bg-slate-900/60" />
        </div>
      ) : listQuery.error ? (
        <AlertBanner variant="error">
          {listQuery.error instanceof Error
            ? listQuery.error.message
            : 'Unable to load participation records.'}
        </AlertBanner>
      ) : !data || data.items.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-10 text-center">
          <Award className="mx-auto h-8 w-8 text-slate-500" />
          <p className="mt-3 text-base font-medium text-white">No participation records yet</p>
          <p className="mt-1 text-sm text-slate-400">
            Track events you are interested in, registered for, or completed.
          </p>
          <Link
            to="/participation/new"
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400"
          >
            <Plus className="h-4 w-4" />
            Add Participation Record
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {data.items.map((rec) => (
            <article
              key={rec.id}
              className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold text-white">
                      {rec.event && rec.event.status === 'PUBLISHED' ? (
                        <Link to={`/events/${rec.event.slug}`} className="hover:text-indigo-300">
                          {rec.eventTitle}
                        </Link>
                      ) : (
                        rec.eventTitle
                      )}
                    </h2>
                    <ParticipationStatusBadge status={rec.status} />
                    <span className="rounded bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
                      {rec.participationType}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    {rec.categoryName ?? 'Uncategorized'}
                    {rec.team ? ` • Team: ${rec.team.name}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    to={`/participation/${rec.id}/edit`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                    Edit
                  </Link>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget({ id: rec.id, title: rec.eventTitle })}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </div>

              <div className="grid gap-2 text-xs text-slate-300 sm:grid-cols-3">
                <p>Registered: {formatShortDate(rec.registeredAt)}</p>
                <p>Participated: {formatShortDate(rec.participatedAt)}</p>
                <p>Outcome: {rec.outcome ?? 'Not specified'}</p>
              </div>

              {rec.notes ? (
                <p className="rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs text-slate-300">
                  Private Notes: {rec.notes}
                </p>
              ) : null}

              {rec.proofReference ? (
                <p className="text-xs text-indigo-300">Proof / Reference: {rec.proofReference}</p>
              ) : null}
            </article>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Participation Record?"
        description={`Remove your participation record for "${deleteTarget?.title ?? ''}"?`}
        confirmLabel="Delete Record"
        variant="danger"
        isPending={deleteMutation.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        }}
      />
    </div>
  );
}
