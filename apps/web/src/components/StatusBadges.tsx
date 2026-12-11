import type { AccountStatus, AuthRole } from '@bit-event-hub/shared';

const STATUS_STYLES: Record<AccountStatus, string> = {
  ACTIVE: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300',
  PENDING_APPROVAL: 'border-amber-500/30 bg-amber-500/15 text-amber-300',
  REJECTED: 'border-rose-500/30 bg-rose-500/15 text-rose-300',
  SUSPENDED: 'border-orange-500/30 bg-orange-500/15 text-orange-300',
};

const STATUS_LABELS: Record<AccountStatus, string> = {
  ACTIVE: 'Active',
  PENDING_APPROVAL: 'Pending Approval',
  REJECTED: 'Rejected',
  SUSPENDED: 'Suspended',
};

export function AccountStatusBadge({ status }: { status: AccountStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}

export function RoleBadge({ role }: { role: AuthRole }) {
  const cls =
    role === 'ADMIN'
      ? 'border-indigo-500/30 bg-indigo-500/15 text-indigo-300'
      : 'border-slate-700 bg-slate-800 text-slate-300';

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${cls}`}
    >
      {role}
    </span>
  );
}
