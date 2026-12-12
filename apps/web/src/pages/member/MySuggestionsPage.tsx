import type { EventSuggestionStatus } from '@bit-event-hub/shared';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink, MessageSquarePlus } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertBanner } from '../../components/AlertBanner';
import { SuggestionStatusBadge } from '../../components/EventBadges';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { webEnv } from '../../services/env';
import { memberPortalApi } from '../../services/memberPortalApi';
import { formatDateTimeDisplay, formatShortDate } from '../../utils/dateHelpers';
import { toSafeExternalHref } from '../../utils/urlHelpers';

export function MySuggestionsPage() {
  useDocumentTitle(`My Event Suggestions — ${webEnv.appName}`);
  const [searchParams, setSearchParams] = useSearchParams();
  const submittedSuccess = searchParams.get('submitted') === '1';

  const [statusFilter, setStatusFilter] = useState<EventSuggestionStatus | ''>('');
  const [page, setPage] = useState(1);

  const listQuery = useQuery({
    queryKey: ['member', 'suggestions', { status: statusFilter, page }],
    queryFn: () =>
      memberPortalApi.listSuggestions({
        page,
        pageSize: 10,
        ...(statusFilter ? { status: statusFilter } : {}),
      }),
  });

  const data = listQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Member Submissions
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
            My Event Suggestions
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Track the review status of technical events you suggested to BIT Event Hub admins.
          </p>
        </div>

        <Link
          to="/suggestions/new"
          className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
        >
          <MessageSquarePlus className="h-4 w-4" />
          Suggest an Event
        </Link>
      </div>

      {submittedSuccess ? (
        <AlertBanner variant="success" title="Suggestion Submitted">
          Your event suggestion has been received with status <strong>PENDING</strong>. Admins will
          review it before creating any event draft.
          <button
            type="button"
            onClick={() => setSearchParams(new URLSearchParams())}
            className="ml-3 text-xs underline"
          >
            Dismiss
          </button>
        </AlertBanner>
      ) : null}

      <div className="surface-card flex flex-wrap items-center gap-3 p-4">
        <label
          htmlFor="my-sug-status"
          className="text-xs font-medium text-slate-600 dark:text-slate-400"
        >
          Filter by status:
        </label>
        <select
          id="my-sug-status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter((e.target.value as EventSuggestionStatus) || '');
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        >
          <option value="">All statuses</option>
          <option value="PENDING">PENDING</option>
          <option value="APPROVED">APPROVED</option>
          <option value="REJECTED">REJECTED</option>
        </select>
      </div>

      {listQuery.isLoading ? (
        <div className="space-y-3">
          <div className="h-28 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-900/60" />
          <div className="h-28 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-900/60" />
        </div>
      ) : listQuery.error ? (
        <AlertBanner variant="error" title="Unable to load suggestions">
          {listQuery.error instanceof Error
            ? listQuery.error.message
            : 'Failed to load your event suggestions.'}
        </AlertBanner>
      ) : !data || data.items.length === 0 ? (
        <div className="surface-card p-10 text-center">
          <p className="text-base font-medium text-slate-900 dark:text-white">
            No event suggestions found
          </p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Have a hackathon, workshop, or competition to share? Submit a suggestion for admin
            review.
          </p>
          <Link
            to="/suggestions/new"
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            <MessageSquarePlus className="h-4 w-4" />
            Submit Your First Suggestion
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {data.items.map((sug) => (
            <article key={sug.id} className="surface-card space-y-3 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                      {sug.title}
                    </h2>
                    <SuggestionStatusBadge status={sug.status} />
                    {sug.category ? (
                      <span className="rounded-md border border-slate-300 bg-slate-100 px-2 py-0.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                        {sug.category.name}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Organiser: {sug.organiser ?? 'Not specified'} • Submitted{' '}
                    {formatShortDate(sug.createdAt)}
                  </p>
                </div>
              </div>

              {sug.description ? (
                <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-3">
                  {sug.description}
                </p>
              ) : null}

              <div className="flex flex-wrap gap-4 text-xs text-slate-500 dark:text-slate-400">
                <span>Reg Deadline: {formatDateTimeDisplay(sug.registrationDeadline)}</span>
                <span>Event Start: {formatDateTimeDisplay(sug.eventStartDate)}</span>
                {(() => {
                  const safeOfficial = toSafeExternalHref(sug.officialUrl);
                  return safeOfficial ? (
                    <a
                      href={safeOfficial}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-slate-700 hover:underline dark:text-slate-300"
                    >
                      Official URL
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : null;
                })()}
                {(() => {
                  const safeReg = toSafeExternalHref(sug.registrationUrl);
                  return safeReg ? (
                    <a
                      href={safeReg}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-slate-700 hover:underline dark:text-slate-300"
                    >
                      Registration URL
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : null;
                })()}
              </div>

              {sug.status === 'REJECTED' ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-950/20 dark:text-rose-200">
                  <strong>Admin Note:</strong>{' '}
                  {sug.adminReason ?? 'Rejected during review without an additional note.'}
                </div>
              ) : null}

              {sug.status === 'APPROVED' && sug.approvedEvent ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950/20 dark:text-emerald-200">
                  Approved — Event status: <strong>{sug.approvedEvent.status}</strong>.{' '}
                  {sug.approvedEvent.status === 'PUBLISHED' ? (
                    <Link
                      to={`/events/${sug.approvedEvent.slug}`}
                      className="font-semibold underline hover:text-emerald-950 dark:hover:text-white"
                    >
                      View Published Event →
                    </Link>
                  ) : (
                    <span>Saved as an admin draft awaiting publication.</span>
                  )}
                </div>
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
      )}
    </div>
  );
}
