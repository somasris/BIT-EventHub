import type {
  EventMode,
  EventStatus,
  EventSuggestionStatus,
  ParticipationStatus,
  RegistrationDisplayStatus,
  TeamJoinRequestStatus,
  TeamStatus,
} from '@bit-event-hub/shared';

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

const REGISTRATION_STATUS_CONFIG: Record<
  RegistrationDisplayStatus,
  { label: string; className: string }
> = {
  OPEN: {
    label: 'Open',
    className: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300',
  },
  CLOSING_SOON: {
    label: 'Closing Soon',
    className: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  },
  CLOSED: {
    label: 'Closed',
    className: 'border-slate-700 bg-slate-800 text-slate-400',
  },
  UPCOMING: {
    label: 'Opens Soon',
    className: 'border-sky-500/30 bg-sky-500/15 text-sky-300',
  },
  UNSPECIFIED: {
    label: 'Dates TBD',
    className: 'border-slate-700 bg-slate-800/80 text-slate-400',
  },
};

const SUGGESTION_STATUS_CLASSES: Record<EventSuggestionStatus, string> = {
  PENDING: 'border-amber-500/30 bg-amber-500/15 text-amber-300',
  APPROVED: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300',
  REJECTED: 'border-rose-500/30 bg-rose-500/15 text-rose-300',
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

export function RegistrationStatusBadge({ status }: { status: RegistrationDisplayStatus }) {
  const cfg = REGISTRATION_STATUS_CONFIG[status];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${cfg.className}`}
    >
      {cfg.label}
    </span>
  );
}

export function SuggestionStatusBadge({ status }: { status: EventSuggestionStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${SUGGESTION_STATUS_CLASSES[status]}`}
    >
      {status}
    </span>
  );
}

const TEAM_STATUS_CLASSES: Record<TeamStatus, string> = {
  OPEN: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300',
  CLOSED: 'border-amber-500/30 bg-amber-500/15 text-amber-300',
  DISBANDED: 'border-slate-700 bg-slate-800 text-slate-400',
};

const JOIN_REQUEST_STATUS_CLASSES: Record<TeamJoinRequestStatus, string> = {
  PENDING: 'border-amber-500/30 bg-amber-500/15 text-amber-300',
  APPROVED: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300',
  REJECTED: 'border-rose-500/30 bg-rose-500/15 text-rose-300',
  WITHDRAWN: 'border-slate-700 bg-slate-800 text-slate-400',
};

const PARTICIPATION_STATUS_CLASSES: Record<ParticipationStatus, string> = {
  INTERESTED: 'border-sky-500/30 bg-sky-500/15 text-sky-300',
  REGISTERED: 'border-indigo-500/30 bg-indigo-500/15 text-indigo-300',
  PARTICIPATING: 'border-amber-500/30 bg-amber-500/15 text-amber-300',
  COMPLETED: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300',
  WITHDRAWN: 'border-slate-700 bg-slate-800 text-slate-400',
};

export function TeamStatusBadge({ status }: { status: TeamStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${TEAM_STATUS_CLASSES[status]}`}
    >
      {status}
    </span>
  );
}

export function JoinRequestStatusBadge({ status }: { status: TeamJoinRequestStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${JOIN_REQUEST_STATUS_CLASSES[status]}`}
    >
      {status}
    </span>
  );
}

export function ParticipationStatusBadge({ status }: { status: ParticipationStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${PARTICIPATION_STATUS_CLASSES[status]}`}
    >
      {status}
    </span>
  );
}
