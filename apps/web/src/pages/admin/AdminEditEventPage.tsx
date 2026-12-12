import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertBanner } from '../../components/AlertBanner';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { EventStatusBadge } from '../../components/EventBadges';
import { EventForm } from '../../components/admin/EventForm';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { ApiClientError } from '../../services/apiClient';
import { webEnv } from '../../services/env';
import { adminEventsApi } from '../../services/eventsApi';

export function AdminEditEventPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [banner, setBanner] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [serverFieldErrors, setServerFieldErrors] = useState<Record<string, string>>({});
  const [confirmType, setConfirmType] = useState<'archive' | 'delete' | null>(null);

  const detailQuery = useQuery({
    queryKey: ['admin', 'events', 'detail', id],
    queryFn: () => adminEventsApi.detail(id),
    enabled: Boolean(id),
  });

  const categoriesQuery = useQuery({
    queryKey: ['admin', 'events', 'categories'],
    queryFn: () => adminEventsApi.categories(),
  });

  const event = detailQuery.data?.event;
  useDocumentTitle(event ? `Edit: ${event.title}` : `Edit Event — ${webEnv.appName}`);

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['admin', 'events'] });
    await queryClient.invalidateQueries({ queryKey: ['events'] });
  };

  const updateMutation = useMutation({
    mutationFn: (input: Parameters<typeof adminEventsApi.update>[1]) =>
      adminEventsApi.update(id, input),
    onSuccess: async (res) => {
      setBanner({ type: 'success', message: res.message });
      await invalidate();
    },
    onError: (err) => {
      if (err instanceof ApiClientError) {
        setBanner({ type: 'error', message: err.message });
        if (err.details) {
          const fields: Record<string, string> = {};
          for (const d of err.details) {
            if (d.field) fields[d.field] = d.message;
          }
          setServerFieldErrors(fields);
        }
      } else {
        setBanner({ type: 'error', message: 'Failed to update event.' });
      }
    },
  });

  const statusMutation = useMutation({
    mutationFn: async (action: 'publish' | 'unpublish' | 'archive' | 'restore' | 'delete') => {
      switch (action) {
        case 'publish':
          return adminEventsApi.publish(id);
        case 'unpublish':
          return adminEventsApi.unpublish(id);
        case 'archive':
          return adminEventsApi.archive(id);
        case 'restore':
          return adminEventsApi.restore(id);
        case 'delete':
          return adminEventsApi.remove(id);
      }
    },
    onSuccess: async (res, action) => {
      setConfirmType(null);
      await invalidate();
      if (action === 'delete') {
        navigate('/admin/events', { replace: true });
        return;
      }
      setBanner({ type: 'success', message: res.message });
    },
    onError: (err) => {
      setConfirmType(null);
      setBanner({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Status update failed.',
      });
    },
  });

  if (detailQuery.isLoading || categoriesQuery.isLoading) {
    return (
      <p className="py-10 text-center text-sm text-slate-600 dark:text-slate-400">
        Loading event...
      </p>
    );
  }

  if (detailQuery.error || !event) {
    return (
      <div className="space-y-4">
        <Link
          to="/admin/events"
          className="inline-flex items-center gap-1 text-sm text-slate-700 dark:text-slate-300"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Manage Events
        </Link>
        <AlertBanner variant="error">
          {detailQuery.error instanceof Error ? detailQuery.error.message : 'Event not found.'}
        </AlertBanner>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            to="/admin/events"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Manage Events
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{event.title}</h1>
            <EventStatusBadge status={event.status} />
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Slug: /{event.slug}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {event.status === 'PUBLISHED' ? (
            <Link
              to={`/events/${event.slug}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              View Public Page
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          ) : null}

          {event.status === 'DRAFT' ? (
            <button
              type="button"
              disabled={statusMutation.isPending}
              onClick={() => statusMutation.mutate('publish')}
              className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              Publish Event
            </button>
          ) : null}

          {event.status === 'PUBLISHED' ? (
            <button
              type="button"
              disabled={statusMutation.isPending}
              onClick={() => statusMutation.mutate('unpublish')}
              className="rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25"
            >
              Unpublish to Draft
            </button>
          ) : null}

          {event.status !== 'ARCHIVED' ? (
            <button
              type="button"
              disabled={statusMutation.isPending}
              onClick={() => setConfirmType('archive')}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Archive
            </button>
          ) : (
            <button
              type="button"
              disabled={statusMutation.isPending}
              onClick={() => statusMutation.mutate('restore')}
              className="rounded-lg bg-slate-950 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
            >
              Restore to Draft
            </button>
          )}

          {event.status !== 'PUBLISHED' ? (
            <button
              type="button"
              disabled={statusMutation.isPending}
              onClick={() => setConfirmType('delete')}
              className="rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25"
            >
              Delete
            </button>
          ) : null}
        </div>
      </div>

      {banner ? <AlertBanner variant={banner.type}>{banner.message}</AlertBanner> : null}

      <EventForm
        key={`${event.id}-${event.updatedAt}`}
        mode="edit"
        categories={categoriesQuery.data?.items ?? []}
        initialEvent={event}
        isSubmitting={updateMutation.isPending}
        serverError={null}
        serverFieldErrors={serverFieldErrors}
        onSubmitEdit={(input) => {
          setBanner(null);
          setServerFieldErrors({});
          updateMutation.mutate(input);
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmType)}
        title={confirmType === 'delete' ? 'Delete Event?' : 'Archive Event?'}
        description={
          confirmType === 'delete'
            ? `Permanently delete "${event.title}"?`
            : `Archive "${event.title}"? It will no longer appear in public discovery.`
        }
        confirmLabel={confirmType === 'delete' ? 'Delete Permanently' : 'Archive Event'}
        variant={confirmType === 'delete' ? 'danger' : 'warning'}
        isPending={statusMutation.isPending}
        onCancel={() => setConfirmType(null)}
        onConfirm={() => {
          if (confirmType) statusMutation.mutate(confirmType);
        }}
      />
    </div>
  );
}
