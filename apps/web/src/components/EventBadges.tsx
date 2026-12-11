import type { EventMode, EventStatus } from '@bit-event-hub/shared';

const EVENT_STATUS_CLASSES: Record<EventStatus, string> = {
  PUBLISHED: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300',
  DRAFT: 'border-amber-500/30 bg-amber-500/15 text-amber-300',
  ARCHIVED: 'border-slate-600 bg-slate-800 text-slate-300',
};

const MODE_CLASSES: Record<EventMode, string> = {
  ONLINE: 'border-sky-500/30 bg-sky-500/15 text-sky-300',
  OFFLINE: 'border-purple-500/30 bg-purple-500/15 text-purple-300',
  HYBRID: 'border-teal-500/30 bg-teal-500/15 text-teal-300',
};

export function EventStatusBadge({ status }: { status: EventStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${EVENT_STATUS_CLASSES[status]}`}
    >
      {status}
    </span>
  );
}

export function EventModeBadge({ mode }: { mode: EventMode }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${MODE_CLASSES[mode]}`}
    >
      {mode}
    </span>
  );
}
