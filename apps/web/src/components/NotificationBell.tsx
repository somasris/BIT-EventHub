import type { NotificationDto } from '@bit-event-hub/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Check, CheckCheck, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../features/auth/useAuth';
import { notificationsApi } from '../services/phase5Api';
import { formatDateTimeDisplay } from '../utils/dateHelpers';

export function NotificationBell() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    }
    function handlePointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [open]);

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
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
        aria-expanded={open}
        className="relative inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-700"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 ? (
          <span
            data-testid="notification-unread-badge"
            className="absolute -right-1.5 -top-1.5 inline-flex min-w-[18px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="region"
          aria-label="Recent notifications"
          className="absolute right-0 z-30 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-4 shadow-xl sm:w-96 dark:border-slate-700 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-2.5 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Notifications {unreadCount > 0 ? `(${unreadCount})` : ''}
            </h2>
            {unreadCount > 0 ? (
              <button
                type="button"
                disabled={markAllMutation.isPending}
                onClick={() => markAllMutation.mutate()}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-950 hover:underline disabled:opacity-50 dark:text-slate-300 dark:hover:text-white"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            ) : null}
          </div>

          <div className="mt-3 max-h-80 space-y-2 overflow-y-auto">
            {listQuery.isLoading ? (
              <div className="space-y-2">
                <div className="h-14 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
                <div className="h-14 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
              </div>
            ) : items.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                You are all caught up — no notifications right now.
              </p>
            ) : (
              items.map((item) => (
                <div
                  key={item.id}
                  className={`rounded-lg border p-3 text-xs transition ${
                    item.isRead
                      ? 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-300'
                      : 'border-slate-300 bg-slate-100/80 text-slate-900 dark:border-slate-700 dark:bg-slate-800/80 dark:text-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => void handleNavigate(item)}
                      className="text-left hover:text-slate-950 dark:hover:text-white"
                    >
                      <p className="font-semibold">{item.title}</p>
                      <p className="mt-0.5 text-slate-600 dark:text-slate-300">{item.message}</p>
                      <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                        {formatDateTimeDisplay(item.createdAt)}
                      </p>
                    </button>

                    <div className="flex shrink-0 items-center gap-1">
                      {!item.isRead ? (
                        <button
                          type="button"
                          onClick={() => markReadMutation.mutate(item.id)}
                          aria-label={`Mark "${item.title}" as read`}
                          className="rounded p-1 text-slate-700 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-700"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => deleteMutation.mutate(item.id)}
                        aria-label={`Dismiss "${item.title}"`}
                        className="rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-rose-600 dark:hover:bg-slate-800 dark:hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="mt-3 border-t border-slate-200 pt-2.5 text-center dark:border-slate-800">
            <Link
              to="/notifications"
              onClick={() => setOpen(false)}
              className="text-xs font-semibold text-slate-800 hover:underline dark:text-slate-200"
            >
              Open Notification Center →
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
