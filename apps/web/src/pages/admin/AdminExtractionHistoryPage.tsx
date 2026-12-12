import {
  EXTRACTION_SOURCE_TYPES,
  EXTRACTION_STATUSES,
  type ExtractionSourceType,
  type ExtractionStatus,
} from '@bit-event-hub/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, RefreshCw, Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertBanner } from '../../components/AlertBanner';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { ApiClientError } from '../../services/apiClient';
import { webEnv } from '../../services/env';
import { extractionApi } from '../../services/extractionApi';
import { formatDateTimeDisplay } from '../../utils/dateHelpers';

export function AdminExtractionHistoryPage() {
  useDocumentTitle(`Extraction History — ${webEnv.appName}`);
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const searchParam = searchParams.get('search') ?? '';
  const sourceTypeParam = searchParams.get('sourceType') as ExtractionSourceType | null;
  const statusParam = searchParams.get('status') as ExtractionStatus | null;
  const pageParam = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  const [searchInput, setSearchInput] = useState(searchParam);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const historyQuery = useQuery({
    queryKey: [
      'admin',
      'extractions',
      'history',
      { search: searchParam, sourceType: sourceTypeParam, status: statusParam, page: pageParam },
    ],
    queryFn: () =>
      extractionApi.history({
        page: pageParam,
        pageSize: 15,
        ...(searchParam ? { search: searchParam } : {}),
        ...(sourceTypeParam ? { sourceType: sourceTypeParam } : {}),
        ...(statusParam ? { status: statusParam } : {}),
      }),
  });

  const retryMutation = useMutation({
    mutationFn: (id: string) => extractionApi.retry(id),
    onSuccess: async (res) => {
      setBanner({
        type: res.extraction.status === 'FAILED' ? 'error' : 'success',
        message:
          res.extraction.status === 'FAILED'
            ? res.extraction.errorMessage || 'Retry failed.'
            : 'Extraction retried successfully.',
      });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'extractions'] });
    },
    onError: (err) => {
      setBanner({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Retry failed.',
      });
    },
  });

  function updateFilters(updates: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(updates)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    if (!('page' in updates)) {
      next.set('page', '1');
    }
    setSearchParams(next);
  }

  function handleSearchSubmit(event: FormEvent) {
    event.preventDefault();
    updateFilters({ search: searchInput.trim() || null });
  }

  const data = historyQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Extraction History</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Track submitted sources, review extracted drafts, and retry failed extraction jobs.
          </p>
        </div>

        <Link
          to="/admin/extractions"
          className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
        >
          <Plus className="h-4 w-4" />
          New Extraction
        </Link>
      </div>

      {banner ? <AlertBanner variant={banner.type}>{banner.message}</AlertBanner> : null}

      <section className="surface-card space-y-4 p-5">
        <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400 dark:text-slate-500" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search filename, URL, or label..."
              aria-label="Search extraction history"
              className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>

          <select
            aria-label="Filter by source type"
            value={sourceTypeParam ?? ''}
            onChange={(e) => updateFilters({ sourceType: e.target.value || null })}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value="">All source types</option>
            {EXTRACTION_SOURCE_TYPES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by extraction status"
            value={statusParam ?? ''}
            onChange={(e) => updateFilters({ status: e.target.value || null })}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value="">All statuses</option>
            {EXTRACTION_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <button
            type="submit"
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-sm text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Filter
          </button>
        </form>

        {historyQuery.isLoading ? (
          <p className="py-8 text-center text-sm text-slate-600 dark:text-slate-400">
            Loading extraction history...
          </p>
        ) : historyQuery.error ? (
          <AlertBanner variant="error">Unable to load extraction history.</AlertBanner>
        ) : !data || data.items.length === 0 ? (
          <div className="surface-subtle py-10 text-center text-sm text-slate-600 dark:text-slate-400">
            No extraction jobs match the current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <tr>
                  <th className="py-3 pr-4">Source</th>
                  <th className="py-3 pr-4">Submitted</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 pr-4">Draft / Error</th>
                  <th className="py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                {data.items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                    <td className="py-3 pr-4">
                      <p className="font-medium text-slate-900 dark:text-white">
                        {item.source.sourceType}
                      </p>
                      <p className="max-w-xs truncate text-xs text-slate-500 dark:text-slate-400">
                        {item.source.originalFilename ||
                          item.source.submittedUrl ||
                          item.source.sourceLabel ||
                          'Text input'}
                      </p>
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-300">
                      {formatDateTimeDisplay(item.createdAt)}
                    </td>
                    <td className="py-3 pr-4">
                      <span className="rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                        {item.status}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-xs">
                      {item.draftEvent ? (
                        <Link
                          to={`/admin/events/${item.draftEvent.id}/edit`}
                          className="text-slate-700 hover:underline dark:text-slate-300"
                        >
                          {item.draftEvent.title} ({item.draftEvent.status})
                        </Link>
                      ) : item.errorMessage ? (
                        <span className="text-rose-700 dark:text-rose-300">
                          {item.errorMessage}
                        </span>
                      ) : (
                        <span className="text-slate-500 dark:text-slate-400">
                          {item.extractedData?.title ?? 'Ready for review'}
                        </span>
                      )}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        {item.status === 'FAILED' ? (
                          <button
                            type="button"
                            disabled={retryMutation.isPending}
                            onClick={() => retryMutation.mutate(item.id)}
                            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-200/80 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                          >
                            <RefreshCw className="h-3 w-3" />
                            Retry
                          </button>
                        ) : null}
                        <Link
                          to={`/admin/extractions/${item.id}`}
                          className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                        >
                          Review
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {data && data.pagination.totalPages > 1 ? (
          <div className="flex items-center justify-between border-t border-slate-200 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
            <span>
              Page {data.pagination.page} of {data.pagination.totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={data.pagination.page <= 1}
                onClick={() => updateFilters({ page: String(data.pagination.page - 1) })}
                className="rounded border border-slate-300 bg-white px-2.5 py-1 text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={data.pagination.page >= data.pagination.totalPages}
                onClick={() => updateFilters({ page: String(data.pagination.page + 1) })}
                className="rounded border border-slate-300 bg-white px-2.5 py-1 text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Next
              </button>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
