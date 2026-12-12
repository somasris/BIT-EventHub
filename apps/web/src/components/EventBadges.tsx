import type {
  AchievementLevel,
  ContentVisibility,
  EventMode,
  EventStatus,
  EventSuggestionStatus,
  ExperienceModerationStatus,
  ExperienceStatus,
  ParticipationStatus,
  RegistrationDisplayStatus,
  TeamJoinRequestStatus,
  TeamStatus,
} from '@bit-event-hub/shared';

const EVENT_STATUS_CLASSES: Record<EventStatus, string> = {
  PUBLISHED:
    'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300',
  DRAFT:
    'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300',
  ARCHIVED:
    'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300',
};

const MODE_CLASSES: Record<EventMode, string> = {
  ONLINE:
    'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300',
  OFFLINE:
    'border-slate-200 bg-slate-100 text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200',
  HYBRID:
    'border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-500/30 dark:bg-teal-500/15 dark:text-teal-300',
};

const REGISTRATION_STATUS_CONFIG: Record<
  RegistrationDisplayStatus,
  { label: string; className: string }
> = {
  OPEN: {
    label: 'Open',
    className:
      'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300',
  },
  CLOSING_SOON: {
    label: 'Closing Soon',
    className:
      'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300',
  },
  CLOSED: {
    label: 'Closed',
    className:
      'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400',
  },
  UPCOMING: {
    label: 'Opens Soon',
    className:
      'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300',
  },
  UNSPECIFIED: {
    label: 'Dates TBD',
    className:
      'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-400',
  },
};

const SUGGESTION_STATUS_CLASSES: Record<EventSuggestionStatus, string> = {
  PENDING:
    'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300',
  APPROVED:
    'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300',
  REJECTED:
    'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300',
};

const TEAM_STATUS_CLASSES: Record<TeamStatus, string> = {
  OPEN: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300',
  CLOSED:
    'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300',
  DISBANDED:
    'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400',
};

const JOIN_REQUEST_STATUS_CLASSES: Record<TeamJoinRequestStatus, string> = {
  PENDING:
    'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300',
  APPROVED:
    'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300',
  REJECTED:
    'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300',
  WITHDRAWN:
    'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400',
};

const PARTICIPATION_STATUS_CLASSES: Record<ParticipationStatus, string> = {
  INTERESTED:
    'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300',
  REGISTERED:
    'border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300',
  PARTICIPATING:
    'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300',
  COMPLETED:
    'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300',
  WITHDRAWN:
    'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400',
};

const ACHIEVEMENT_LEVEL_CLASSES: Record<AchievementLevel, string> = {
  WINNER:
    'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300',
  RUNNER_UP:
    'border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300',
  FINALIST:
    'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300',
  CERTIFIED:
    'border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-500/30 dark:bg-teal-500/15 dark:text-teal-300',
  HONORABLE_MENTION:
    'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300',
  PARTICIPATION:
    'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
  OTHER:
    'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

const VISIBILITY_CLASSES: Record<ContentVisibility, string> = {
  PUBLIC:
    'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300',
  MEMBER:
    'border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300',
  PRIVATE:
    'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

const EXPERIENCE_STATUS_CLASSES: Record<ExperienceStatus, string> = {
  PUBLISHED:
    'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300',
  DRAFT:
    'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

const EXPERIENCE_MOD_CLASSES: Record<ExperienceModerationStatus, string> = {
  PENDING:
    'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300',
  APPROVED:
    'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300',
  REJECTED:
    'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300',
  REMOVED:
    'border-rose-300 bg-rose-100 text-rose-900 dark:border-rose-500/40 dark:bg-rose-950/50 dark:text-rose-200',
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

export function AchievementLevelBadge({ level }: { level: AchievementLevel }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${ACHIEVEMENT_LEVEL_CLASSES[level]}`}
    >
      {level.replace(/_/g, ' ')}
    </span>
  );
}

export function VisibilityBadge({ visibility }: { visibility: ContentVisibility }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${VISIBILITY_CLASSES[visibility]}`}
    >
      {visibility}
    </span>
  );
}

export function ExperienceStatusBadge({ status }: { status: ExperienceStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${EXPERIENCE_STATUS_CLASSES[status]}`}
    >
      {status}
    </span>
  );
}

export function ExperienceModerationBadge({
  moderationStatus,
}: {
  moderationStatus: ExperienceModerationStatus;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${EXPERIENCE_MOD_CLASSES[moderationStatus]}`}
    >
      {moderationStatus}
    </span>
  );
}
