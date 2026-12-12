import type { NotificationDto } from '@bit-event-hub/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Check, CheckCheck, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../features/auth/useAuth';
import { notificationsApi } from '../services/phase5Api';
import { formatDateTimeDisplay } from '../utils/dateHelpers';

export function NotificationBell() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  const unreadQuery = useQuery({
    queryKey: ['member', 'notifications', 'unread-count'],
    queryFn: () => notificationsApi.unreadCount(),
    enabled: isAuthenticated,
    retry: false,
    staleTime: 30_000,
  });

  const listQuery = useQuery({
    queryKey: ['member', 'notifications', 'dropdown'],
    queryFn: () => notificationsApi.list({ page: 1, pageSize: 8 }),
    enabled: isAuthenticated && open,
    retry: false,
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

  if (!isAuthenticated) {
    return null;
  }

  const unreadCount = unreadQuery.data?.unreadCount ?? 0;
  const items = listQuery.data?.items ?? [];

  async function handleNavigate(item: NotificationDto) {
    if (!item.isRead) {
      await markReadMutation.mutateAsync(item.id);
    }
    setOpen(false);
    if (item.actionUrl) {
      navigate(item.actionUrl);
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
        aria-expanded={open}
        className="relative inline-flex items-center justify-center rounded-lg border border-slate-700 bg-slate-800/80 p-2 text-slate-200 transition hover:bg-slate-700"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 ? (
          <span
            data-testid="notification-unread-badge"
            className="absolute -right-1.5 -top-1.5 inline-flex min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="region"
          aria-label="Recent notifications"
          className="absolute right-0 z-30 mt-2 w-80 sm:w-96 rounded-2xl border border-slate-700 bg-slate-900 p-4 shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
            <h2 className="text-sm font-semibold text-white">
              Notifications {unreadCount > 0 ? `(${unreadCount})` : ''}
            </h2>
            {unreadCount > 0 ? (
              <button
                type="button"
                disabled={markAllMutation.isPending}
                onClick={() => markAllMutation.mutate()}
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-400 hover:underline disabled:opacity-50"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            ) : null}
          </div>

          <div className="mt-3 max-h-80 space-y-2 overflow-y-auto">
            {listQuery.isLoading ? (
              <div className="space-y-2">
                <div className="h-14 animate-pulse rounded-lg bg-slate-800" />
                <div className="h-14 animate-pulse rounded-lg bg-slate-800" />
              </div>
            ) : items.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                You are all caught up — no notifications right now.
              </p>
            ) : (
              items.map((item) => (
                <div
                  key={item.id}
                  className={`rounded-xl border p-3 text-xs transition ${
                    item.isRead
                      ? 'border-slate-800 bg-slate-950/50 text-slate-300'
                      : 'border-indigo-500/40 bg-indigo-950/25 text-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => void handleNavigate(item)}
                      className="text-left hover:text-indigo-300"
                    >
                      <p className="font-semibold">{item.title}</p>
                      <p className="mt-0.5 text-slate-300">{item.message}</p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        {formatDateTimeDisplay(item.createdAt)}
                      </p>
                    </button>

                    <div className="flex shrink-0 items-center gap-1">
                      {!item.isRead ? (
                        <button
                          type="button"
                          onClick={() => markReadMutation.mutate(item.id)}
                          aria-label={`Mark "${item.title}" as read`}
                          className="rounded p-1 text-indigo-300 hover:bg-slate-800"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => deleteMutation.mutate(item.id)}
                        aria-label={`Dismiss "${item.title}"`}
                        className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="mt-3 border-t border-slate-800 pt-2.5 text-center">
            <Link
              to="/notifications"
              onClick={() => setOpen(false)}
              className="text-xs font-semibold text-indigo-400 hover:underline"
            >
              Open Notification Center →
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
