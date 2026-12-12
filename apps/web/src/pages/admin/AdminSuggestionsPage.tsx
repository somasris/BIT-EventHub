import type { EventSuggestionStatus } from '@bit-event-hub/shared';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Clock, Eye, Search, XCircle } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertBanner } from '../../components/AlertBanner';
import { EventStatusBadge, SuggestionStatusBadge } from '../../components/EventBadges';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { webEnv } from '../../services/env';
import { adminSuggestionsApi } from '../../services/memberPortalApi';
import { formatShortDate } from '../../utils/dateHelpers';

export function AdminSuggestionsPage() {
  useDocumentTitle(`Event Suggestions — ${webEnv.appName}`);

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<EventSuggestionStatus | ''>('');
  const [page, setPage] = useState(1);

  const listQuery = useQuery({
    queryKey: ['admin', 'suggestions', { search, status: statusFilter, page }],
    queryFn: () =>
      adminSuggestionsApi.list({
        page,
        pageSize: 15,
        ...(search ? { search } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
      }),
  });

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  }

  const data = listQuery.data;
  const counts = data?.counts;

  const statCards = [
    {
      label: 'Total Suggestions',
      value: counts?.total ?? '—',
      icon: Clock,
      accent: 'text-slate-900 dark:text-white',
    },
    {
      label: 'Pending Review',
      value: counts?.PENDING ?? '—',
      icon: Clock,
      accent: 'text-amber-700 dark:text-amber-300',
    },
    {
      label: 'Approved to Draft',
      value: counts?.APPROVED ?? '—',
      icon: CheckCircle2,
      accent: 'text-emerald-700 dark:text-emerald-300',
    },
    {
      label: 'Rejected',
      value: counts?.REJECTED ?? '—',
      icon: XCircle,
      accent: 'text-rose-700 dark:text-rose-300',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Admin Governance
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
            Event Suggestions Management
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Review member-submitted event suggestions, verify details, and convert approved
            suggestions into unpublished event drafts.
          </p>
        </div>

        <Link
          to="/admin/events"
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          Manage Events
        </Link>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="surface-card p-4">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span className="text-xs font-medium uppercase tracking-wider">{card.label}</span>
                <Icon className="h-4 w-4" />
              </div>
              <p className={`mt-2 text-2xl font-bold ${card.accent}`}>
                {listQuery.isLoading ? '…' : card.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Filters */}
      <section className="surface-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <form onSubmit={handleSearch} className="flex flex-1 gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400 dark:text-slate-500" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by title, organiser, or submitter..."
              aria-label="Search suggestions"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            Search
          </button>
        </form>

        <div className="flex items-center gap-2">
          <label htmlFor="admin-sug-status" className="text-xs text-slate-600 dark:text-slate-400">
            Status:
          </label>
          <select
            id="admin-sug-status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter((e.target.value as EventSuggestionStatus) || '');
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value="">All statuses</option>
            <option value="PENDING">PENDING</option>
            <option value="APPROVED">APPROVED</option>
            <option value="REJECTED">REJECTED</option>
          </select>
        </div>
      </section>

      {/* List */}
      {listQuery.isLoading ? (
        <div className="space-y-3">
          <div className="h-20 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-900/60" />
          <div className="h-20 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-900/60" />
        </div>
      ) : listQuery.error ? (
        <AlertBanner variant="error" title="Unable to load suggestions">
          {listQuery.error instanceof Error
            ? listQuery.error.message
            : 'Failed to load event suggestions.'}
        </AlertBanner>
      ) : !data || data.items.length === 0 ? (
        <div className="surface-card p-10 text-center text-sm text-slate-600 dark:text-slate-400">
          No event suggestions match the current filter.
        </div>
      ) : (
        <div className="surface-card overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm dark:divide-slate-800">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 dark:bg-slate-900 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Suggestion</th>
                <th className="px-4 py-3">Submitted By</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Submitted</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
              {data.items.map((sug) => (
                <tr key={sug.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/80">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900 dark:text-white">{sug.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {sug.organiser ?? 'Organiser TBD'}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                    <p className="font-medium text-slate-800 dark:text-slate-200">
                      {sug.submittedBy.name}
                    </p>
                    {sug.submittedBy.email ? (
                      <p className="text-slate-500 dark:text-slate-400">{sug.submittedBy.email}</p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                    {sug.category?.name ?? 'Unspecified'}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col items-start gap-1">
                      <SuggestionStatusBadge status={sug.status} />
                      {sug.approvedEvent ? (
                        <Link
                          to={`/admin/events/${sug.approvedEvent.id}/edit`}
                          className="inline-flex items-center gap-1 text-[11px] text-slate-700 hover:underline dark:text-slate-300"
                        >
                          Draft: <EventStatusBadge status={sug.approvedEvent.status} />
                        </Link>
                      ) : null}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                    {formatShortDate(sug.createdAt)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      to={`/admin/suggestions/${sug.id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-950 hover:bg-slate-950 hover:text-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-slate-100 dark:hover:bg-slate-100 dark:hover:text-slate-950"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Review
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && data.pagination.totalPages > 1 ? (
        <div className="flex items-center justify-between border-t border-slate-200 pt-4 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
          <span>
            Page {data.pagination.page} of {data.pagination.totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={data.pagination.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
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
  );
}
