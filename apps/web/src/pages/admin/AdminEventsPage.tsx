import { EVENT_STATUSES, type EventStatus } from '@bit-event-hub/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, FolderPlus, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertBanner } from '../../components/AlertBanner';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { EventModeBadge, EventStatusBadge } from '../../components/EventBadges';
import { INPUT_CLASS } from '../../components/FormField';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { ApiClientError } from '../../services/apiClient';
import { webEnv } from '../../services/env';
import { adminEventsApi } from '../../services/eventsApi';
import { formatShortDate } from '../../utils/dateHelpers';

type AdminSortBy = 'createdAt' | 'registrationDeadline' | 'eventStartDate' | 'title';

export function AdminEventsPage() {
  useDocumentTitle(`Manage Events — ${webEnv.appName}`);
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const statusParam = searchParams.get('status') as EventStatus | null;
  const categoryIdParam = searchParams.get('categoryId') ?? '';
  const searchParam = searchParams.get('search') ?? '';
  const sortByParam = (searchParams.get('sortBy') as AdminSortBy | null) ?? 'createdAt';
  const sortOrderParam = (searchParams.get('sortOrder') as 'asc' | 'desc' | null) ?? 'desc';
  const pageParam = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  const [searchInput, setSearchInput] = useState(searchParam);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    type: 'archive' | 'delete';
    id: string;
    title: string;
  } | null>(null);

  const [showCategories, setShowCategories] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryDesc, setNewCategoryDesc] = useState('');

  const categoriesQuery = useQuery({
    queryKey: ['admin', 'events', 'categories'],
    queryFn: () => adminEventsApi.categories(),
  });

  const eventsQuery = useQuery({
    queryKey: [
      'admin',
      'events',
      'list',
      {
        page: pageParam,
        search: searchParam,
        categoryId: categoryIdParam,
        status: statusParam,
        sortBy: sortByParam,
        sortOrder: sortOrderParam,
      },
    ],
    queryFn: () =>
      adminEventsApi.list({
        page: pageParam,
        pageSize: 12,
        ...(searchParam ? { search: searchParam } : {}),
        ...(categoryIdParam ? { categoryId: categoryIdParam } : {}),
        ...(statusParam ? { status: statusParam } : {}),
        sortBy: sortByParam,
        sortOrder: sortOrderParam,
      }),
  });

  const invalidateAll = async () => {
    await queryClient.invalidateQueries({ queryKey: ['admin', 'events'] });
    await queryClient.invalidateQueries({ queryKey: ['events'] });
  };

  const lifecycleMutation = useMutation({
    mutationFn: async (action: {
      type: 'publish' | 'unpublish' | 'archive' | 'restore' | 'delete';
      id: string;
    }) => {
      switch (action.type) {
        case 'publish':
          return adminEventsApi.publish(action.id);
        case 'unpublish':
          return adminEventsApi.unpublish(action.id);
        case 'archive':
          return adminEventsApi.archive(action.id);
        case 'restore':
          return adminEventsApi.restore(action.id);
        case 'delete':
          return adminEventsApi.remove(action.id);
      }
    },
    onSuccess: async (res) => {
      setConfirmAction(null);
      setBanner({ type: 'success', message: res.message });
      await invalidateAll();
    },
    onError: (err) => {
      setConfirmAction(null);
      setBanner({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Action failed.',
      });
    },
  });

  const createCategoryMutation = useMutation({
    mutationFn: adminEventsApi.createCategory,
    onSuccess: async (res) => {
      setNewCategoryName('');
      setNewCategoryDesc('');
      setBanner({ type: 'success', message: `Category "${res.category.name}" created.` });
      await invalidateAll();
    },
    onError: (err) => {
      setBanner({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to create category.',
      });
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: adminEventsApi.deleteCategory,
    onSuccess: async (res) => {
      setBanner({ type: 'success', message: res.message });
      await invalidateAll();
    },
    onError: (err) => {
      setBanner({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to delete category.',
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

  function handleAddCategory(event: FormEvent) {
    event.preventDefault();
    if (!newCategoryName.trim()) return;
    createCategoryMutation.mutate({
      name: newCategoryName.trim(),
      description: newCategoryDesc.trim() || null,
    });
  }

  const data = eventsQuery.data;
  const counts = data?.counts;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Manage Events</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Create drafts, publish verified announcements, archive past events, and manage
            categories.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => setShowCategories((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <FolderPlus className="h-4 w-4" />
            {showCategories ? 'Hide Categories' : 'Manage Categories'}
          </button>
          <Link
            to="/admin/events/new"
            className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            <Plus className="h-4 w-4" />
            Create Event
          </Link>
        </div>
      </div>

      {banner ? <AlertBanner variant={banner.type}>{banner.message}</AlertBanner> : null}

      {showCategories ? (
        <section className="surface-card space-y-4 p-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Event Categories
          </h2>

          <form onSubmit={handleAddCategory} className="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="New category name"
              className={INPUT_CLASS}
            />
            <input
              type="text"
              value={newCategoryDesc}
              onChange={(e) => setNewCategoryDesc(e.target.value)}
              placeholder="Short description (optional)"
              className={INPUT_CLASS}
            />
            <button
              type="submit"
              disabled={createCategoryMutation.isPending}
              className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
            >
              Add Category
            </button>
          </form>

          <div className="flex flex-wrap gap-2">
            {(categoriesQuery.data?.items ?? []).map((cat) => (
              <div
                key={cat.id}
                className="surface-subtle inline-flex items-center gap-2 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200"
              >
                <span>
                  {cat.name} ({cat.eventCount ?? 0})
                </span>
                {(cat.eventCount ?? 0) === 0 ? (
                  <button
                    type="button"
                    aria-label={`Delete category ${cat.name}`}
                    onClick={() => deleteCategoryMutation.mutate(cat.id)}
                    className="text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="surface-card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => updateFilters({ status: null })}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                !statusParam
                  ? 'bg-slate-950 text-white dark:bg-slate-100 dark:text-slate-950'
                  : 'border border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              All ({counts?.total ?? 0})
            </button>
            {EVENT_STATUSES.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => updateFilters({ status: st })}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                  statusParam === st
                    ? 'bg-slate-950 text-white dark:bg-slate-100 dark:text-slate-950'
                    : 'border border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {st} ({counts?.[st] ?? 0})
              </button>
            ))}
          </div>

          <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400 dark:text-slate-500" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search event name..."
                aria-label="Search events by name"
                className="rounded-lg border border-slate-300 bg-white py-1.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>

            <select
              aria-label="Filter by category"
              value={categoryIdParam}
              onChange={(e) => updateFilters({ categoryId: e.target.value || null })}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="">All categories</option>
              {(categoriesQuery.data?.items ?? []).map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Sort events"
              value={`${sortByParam}:${sortOrderParam}`}
              onChange={(e) => {
                const [by, ord] = e.target.value.split(':');
                updateFilters({ sortBy: by ?? 'createdAt', sortOrder: ord ?? 'desc' });
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="createdAt:desc">Created (Newest)</option>
              <option value="createdAt:asc">Created (Oldest)</option>
              <option value="registrationDeadline:asc">Deadline (Soonest)</option>
              <option value="registrationDeadline:desc">Deadline (Latest)</option>
            </select>

            <button
              type="submit"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Apply
            </button>
          </form>
        </div>

        {eventsQuery.isLoading ? (
          <p className="py-8 text-center text-sm text-slate-600 dark:text-slate-400">
            Loading events...
          </p>
        ) : eventsQuery.error ? (
          <AlertBanner variant="error">
            {eventsQuery.error instanceof Error
              ? eventsQuery.error.message
              : 'Unable to load events.'}
          </AlertBanner>
        ) : !data || data.items.length === 0 ? (
          <div className="surface-subtle py-10 text-center text-sm text-slate-600 dark:text-slate-400">
            No events found matching the current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <tr>
                  <th className="py-3 pr-4">Event</th>
                  <th className="py-3 pr-4">Category &amp; Mode</th>
                  <th className="py-3 pr-4">Deadline</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                {data.items.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                    <td className="py-3 pr-4">
                      <p className="font-medium text-slate-900 dark:text-white">{ev.title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {ev.organiser} • /{ev.slug}
                      </p>
                    </td>
                    <td className="py-3 pr-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs text-slate-600 dark:text-slate-300">
                          {ev.category.name}
                        </span>
                        <EventModeBadge mode={ev.mode} />
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-300">
                      {formatShortDate(ev.registrationDeadline)}
                    </td>
                    <td className="py-3 pr-4">
                      <EventStatusBadge status={ev.status} />
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <Link
                          to={`/admin/events/${ev.id}/edit`}
                          className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                        >
                          Edit
                        </Link>
                        {ev.status === 'DRAFT' ? (
                          <button
                            type="button"
                            onClick={() => lifecycleMutation.mutate({ type: 'publish', id: ev.id })}
                            className="rounded bg-emerald-600/90 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-500"
                          >
                            Publish
                          </button>
                        ) : null}
                        {ev.status === 'PUBLISHED' ? (
                          <button
                            type="button"
                            onClick={() =>
                              lifecycleMutation.mutate({ type: 'unpublish', id: ev.id })
                            }
                            className="rounded border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25"
                          >
                            Unpublish
                          </button>
                        ) : null}
                        {ev.status !== 'ARCHIVED' ? (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmAction({ type: 'archive', id: ev.id, title: ev.title })
                            }
                            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                          >
                            <Archive className="h-3 w-3" />
                            Archive
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => lifecycleMutation.mutate({ type: 'restore', id: ev.id })}
                            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-200/80 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                          >
                            <RotateCcw className="h-3 w-3" />
                            Restore
                          </button>
                        )}
                        {ev.status !== 'PUBLISHED' ? (
                          <button
                            type="button"
                            aria-label={`Delete ${ev.title}`}
                            onClick={() =>
                              setConfirmAction({ type: 'delete', id: ev.id, title: ev.title })
                            }
                            className="inline-flex items-center gap-1 rounded border border-rose-300 bg-rose-50 px-2 py-1 text-xs text-rose-700 hover:bg-rose-100 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        ) : null}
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
              Page {data.pagination.page} of {data.pagination.totalPages} (
              {data.pagination.totalItems} total)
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

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={confirmAction?.type === 'delete' ? 'Delete Event?' : 'Archive Event?'}
        description={
          confirmAction?.type === 'delete'
            ? `Permanently delete "${confirmAction.title}"? This action cannot be undone.`
            : `Archive "${confirmAction?.title}"? It will be removed from public discovery while remaining in historical admin records.`
        }
        confirmLabel={confirmAction?.type === 'delete' ? 'Delete Permanently' : 'Archive Event'}
        variant={confirmAction?.type === 'delete' ? 'danger' : 'warning'}
        isPending={lifecycleMutation.isPending}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          if (confirmAction) {
            lifecycleMutation.mutate({ type: confirmAction.type, id: confirmAction.id });
          }
        }}
      />
    </div>
  );
}
