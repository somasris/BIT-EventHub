import {
  PARTICIPATION_STATUSES,
  adminCorrectParticipationSchema,
  type ParticipationDto,
  type ParticipationStatus,
} from '@bit-event-hub/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Search, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertBanner } from '../../components/AlertBanner';
import { ParticipationStatusBadge } from '../../components/EventBadges';
import { FormField, INPUT_CLASS } from '../../components/FormField';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { ApiClientError } from '../../services/apiClient';
import { webEnv } from '../../services/env';
import { adminEventsApi } from '../../services/eventsApi';
import { adminParticipationApi } from '../../services/phase5Api';
import { formatShortDate } from '../../utils/dateHelpers';

export function AdminParticipationRecordsPage() {
  useDocumentTitle(`Participation Records — ${webEnv.appName}`);
  const queryClient = useQueryClient();

  const [eventId, setEventId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [statusFilter, setStatusFilter] = useState<ParticipationStatus | ''>('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [editingRecord, setEditingRecord] = useState<ParticipationDto | null>(null);
  const [editStatus, setEditStatus] = useState<ParticipationStatus>('REGISTERED');
  const [editOutcome, setEditOutcome] = useState('');
  const [editReason, setEditReason] = useState('');
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const categoriesQuery = useQuery({
    queryKey: ['admin', 'events', 'categories'],
    queryFn: () => adminEventsApi.categories(),
  });

  const eventsQuery = useQuery({
    queryKey: ['admin', 'events', 'filter-options'],
    queryFn: () => adminEventsApi.list({ page: 1, pageSize: 100 }),
  });

  const recordsQuery = useQuery({
    queryKey: [
      'admin',
      'participation',
      'records',
      { eventId, categoryId, status: statusFilter, search, page },
    ],
    queryFn: () =>
      adminParticipationApi.list({
        page,
        pageSize: 15,
        ...(eventId ? { eventId } : {}),
        ...(categoryId ? { categoryId } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(search ? { search } : {}),
      }),
  });

  const correctMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Parameters<typeof adminParticipationApi.correct>[1];
    }) => adminParticipationApi.correct(id, payload),
    onSuccess: async (res) => {
      setEditingRecord(null);
      setEditReason('');
      setBanner({ type: 'success', message: res.message });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'participation'] });
    },
    onError: (err) => {
      setBanner({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to save correction.',
      });
    },
  });

  function openCorrection(rec: ParticipationDto) {
    setEditingRecord(rec);
    setEditStatus(rec.status);
    setEditOutcome(rec.outcome ?? '');
    setEditReason('');
  }

  function handleSaveCorrection(e: FormEvent) {
    e.preventDefault();
    if (!editingRecord) return;
    const parsed = adminCorrectParticipationSchema.safeParse({
      status: editStatus,
      outcome: editOutcome || null,
      correctionReason: editReason,
    });
    if (!parsed.success) {
      setBanner({
        type: 'error',
        message: parsed.error.issues[0]?.message ?? 'Please provide a valid audit reason.',
      });
      return;
    }
    correctMutation.mutate({ id: editingRecord.id, payload: parsed.data });
  }

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  }

  const data = recordsQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            to="/admin/participation"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Participation Overview
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            Participation Records
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Inspect member participation records across events. Personal notes remain private. Any
            administrative correction is logged to the audit trail and notifies the member.
          </p>
        </div>
      </div>

      {banner ? <AlertBanner variant={banner.type}>{banner.message}</AlertBanner> : null}

      {/* Filters */}
      <section className="surface-card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <form onSubmit={handleSearch} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400 dark:text-slate-500" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search member or event..."
              aria-label="Search participation records"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-slate-950 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            Go
          </button>
        </form>

        <select
          aria-label="Filter by event"
          value={eventId}
          onChange={(e) => {
            setEventId(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        >
          <option value="">All events</option>
          {(eventsQuery.data?.items ?? []).map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.title}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by category"
          value={categoryId}
          onChange={(e) => {
            setCategoryId(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        >
          <option value="">All categories</option>
          {(categoriesQuery.data?.items ?? []).map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter((e.target.value as ParticipationStatus) || '');
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        >
          <option value="">All statuses</option>
          {PARTICIPATION_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </section>

      {editingRecord ? (
        <form
          onSubmit={handleSaveCorrection}
          className="space-y-4 rounded-xl border border-amber-300 bg-amber-50/70 p-5 dark:border-amber-500/40 dark:bg-amber-950/15"
        >
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-amber-800 dark:text-amber-200">
              <ShieldCheck className="h-4 w-4" />
              Audited Correction: {editingRecord.user?.name} — {editingRecord.eventTitle}
            </h2>
            <button
              type="button"
              onClick={() => setEditingRecord(null)}
              className="text-xs text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            >
              Cancel
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField id="corr-status" label="Status">
              <select
                id="corr-status"
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as ParticipationStatus)}
                className={INPUT_CLASS}
              >
                {PARTICIPATION_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField id="corr-outcome" label="Outcome">
              <input
                id="corr-outcome"
                type="text"
                value={editOutcome}
                onChange={(e) => setEditOutcome(e.target.value)}
                className={INPUT_CLASS}
              />
            </FormField>
          </div>
          <FormField id="corr-reason" label="Audit Reason (required)" required>
            <input
              id="corr-reason"
              type="text"
              value={editReason}
              onChange={(e) => setEditReason(e.target.value)}
              placeholder="Explain why an administrative correction is needed..."
              className={INPUT_CLASS}
            />
          </FormField>
          <button
            type="submit"
            disabled={correctMutation.isPending}
            className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
          >
            {correctMutation.isPending ? 'Saving...' : 'Apply Audited Correction'}
          </button>
        </form>
      ) : null}

      {recordsQuery.isLoading ? (
        <div className="h-40 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-900/60" />
      ) : recordsQuery.error ? (
        <AlertBanner variant="error">
          {recordsQuery.error instanceof Error
            ? recordsQuery.error.message
            : 'Unable to load records.'}
        </AlertBanner>
      ) : !data || data.items.length === 0 ? (
        <div className="surface-card p-10 text-center text-sm text-slate-600 dark:text-slate-400">
          No participation records match the current filters.
        </div>
      ) : (
        <div className="surface-card overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm dark:divide-slate-800">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 dark:bg-slate-900 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">Type / Team</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Outcome</th>
                <th className="px-4 py-3">Updated</th>
                <th className="px-4 py-3 text-right">Audit Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
              {data.items.map((rec) => (
                <tr key={rec.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/80">
                  <td className="px-4 py-3 text-xs">
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {rec.user?.name ?? 'Member'}
                    </p>
                    {rec.user?.email ? (
                      <p className="text-slate-500 dark:text-slate-400">{rec.user.email}</p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <p className="font-medium text-slate-900 dark:text-white">{rec.eventTitle}</p>
                    <p className="text-slate-500 dark:text-slate-400">
                      {rec.categoryName ?? 'Uncategorized'}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                    {rec.participationType}
                    {rec.team ? ` (${rec.team.name})` : ''}
                  </td>
                  <td className="px-4 py-3">
                    <ParticipationStatusBadge status={rec.status} />
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                    {rec.outcome ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                    {formatShortDate(rec.updatedAt)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openCorrection(rec)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      Correct
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
