import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Check, CheckCheck, ExternalLink, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertBanner } from '../../components/AlertBanner';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { webEnv } from '../../services/env';
import { notificationsApi } from '../../services/phase5Api';
import { formatDateTimeDisplay } from '../../utils/dateHelpers';

export function NotificationsPage() {
  useDocumentTitle(`Notifications — ${webEnv.appName}`);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);

  const listQuery = useQuery({
    queryKey: ['member', 'notifications', 'page', { unreadOnly, page }],
    queryFn: () => notificationsApi.list({ page, pageSize: 15, unreadOnly }),
  });

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['member', 'notifications'] });
  };

  const markReadMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: invalidate,
  });

  const markAllMutation = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.remove(id),
    onSuccess: invalidate,
  });

  const data = listQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
            Member Inbox
          </p>
          <h1 className="mt-1 text-2xl font-bold text-white">Notification Center</h1>
          <p className="mt-1 text-sm text-slate-400">
            Stay updated on event deadlines, team join requests, suggestion reviews, and updates.
          </p>
        </div>

        {(data?.unreadCount ?? 0) > 0 ? (
          <button
            type="button"
            disabled={markAllMutation.isPending}
            onClick={() => markAllMutation.mutate()}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-50"
          >
            <CheckCheck className="h-4 w-4" />
            Mark All Read ({data?.unreadCount})
          </button>
        ) : null}
      </div>

      <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
        <button
          type="button"
          onClick={() => {
            setUnreadOnly(false);
            setPage(1);
          }}
          className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
            !unreadOnly
              ? 'bg-indigo-500 text-white'
              : 'border border-slate-700 bg-slate-800 text-slate-300'
          }`}
        >
          All Notifications
        </button>
        <button
          type="button"
          onClick={() => {
            setUnreadOnly(true);
            setPage(1);
          }}
          className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
            unreadOnly
              ? 'bg-indigo-500 text-white'
              : 'border border-slate-700 bg-slate-800 text-slate-300'
          }`}
        >
          Unread Only
        </button>
      </div>

      {listQuery.isLoading ? (
        <div className="space-y-3">
          <div className="h-20 animate-pulse rounded-xl bg-slate-900/60" />
          <div className="h-20 animate-pulse rounded-xl bg-slate-900/60" />
        </div>
      ) : listQuery.error ? (
        <AlertBanner variant="error">
          {listQuery.error instanceof Error
            ? listQuery.error.message
            : 'Unable to load notifications.'}
        </AlertBanner>
      ) : !data || data.items.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-10 text-center">
          <Bell className="mx-auto h-8 w-8 text-slate-500" />
          <p className="mt-3 text-base font-medium text-white">No notifications to display</p>
          <p className="mt-1 text-sm text-slate-400">
            {unreadOnly
              ? 'You have no unread notifications.'
              : 'Notifications for saved event deadlines, teams, and suggestions will appear here.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {data.items.map((item) => (
            <article
              key={item.id}
              className={`flex flex-wrap items-start justify-between gap-4 rounded-2xl border p-5 ${
                item.isRead
                  ? 'border-slate-800 bg-slate-900/50'
                  : 'border-indigo-500/40 bg-indigo-950/20'
              }`}
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  {!item.isRead ? (
                    <span className="h-2 w-2 rounded-full bg-indigo-400" aria-label="Unread" />
                  ) : null}
                  <h2 className="text-sm font-semibold text-white">{item.title}</h2>
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] uppercase tracking-wider text-slate-400">
                    {item.type.replaceAll('_', ' ')}
                  </span>
                </div>
                <p className="text-sm text-slate-300">{item.message}</p>
                <p className="text-xs text-slate-500">{formatDateTimeDisplay(item.createdAt)}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {item.actionUrl ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (!item.isRead) markReadMutation.mutate(item.id);
                      navigate(item.actionUrl!);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-indigo-500 hover:border-indigo-500"
                  >
                    Open
                    <ExternalLink className="h-3 w-3" />
                  </button>
                ) : null}
                {!item.isRead ? (
                  <button
                    type="button"
                    onClick={() => markReadMutation.mutate(item.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/30 bg-indigo-500/15 px-3 py-1.5 text-xs font-medium text-indigo-200 hover:bg-indigo-500/25"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Mark Read
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => deleteMutation.mutate(item.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Dismiss
                </button>
              </div>
            </article>
          ))}

          {data.pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-slate-800 pt-4 text-xs text-slate-400">
              <span>
                Page {data.pagination.page} of {data.pagination.totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={data.pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-slate-200 disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={data.pagination.page >= data.pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-slate-200 disabled:opacity-40"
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
