import {
  ACCOUNT_STATUSES,
  AUTH_ROLES,
  YEAR_OF_STUDY_OPTIONS,
  adminCreateMemberSchema,
  type AccountStatus,
  type AuthRole,
} from '@bit-event-hub/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Clock, Plus, Search, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertBanner } from '../../components/AlertBanner';
import { FormField, INPUT_CLASS } from '../../components/FormField';
import { AccountStatusBadge, RoleBadge } from '../../components/StatusBadges';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { ApiClientError } from '../../services/apiClient';
import { adminMembersApi, type AdminCreateMemberResponse } from '../../services/authApi';
import { webEnv } from '../../services/env';
import { formatYearLabel, parseCommaTags } from '../../utils/formHelpers';

export function AdminMembersPage() {
  useDocumentTitle(`Member Management — ${webEnv.appName}`);
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const statusParam = searchParams.get('status') as AccountStatus | null;
  const roleParam = searchParams.get('role') as AuthRole | null;
  const searchParam = searchParams.get('search') ?? '';
  const pageParam = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  const [searchInput, setSearchInput] = useState(searchParam);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [actionBanner, setActionBanner] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [createdNotice, setCreatedNotice] = useState<AdminCreateMemberResponse | null>(null);
  const [rejectTargetId, setRejectTargetId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Create member form state
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newDepartment, setNewDepartment] = useState('');
  const [newYear, setNewYear] = useState('1');
  const [newRole, setNewRole] = useState<AuthRole>('MEMBER');
  const [newBio, setNewBio] = useState('');
  const [newSkills, setNewSkills] = useState('');
  const [newInterests, setNewInterests] = useState('');
  const [activateImmediately, setActivateImmediately] = useState(true);
  const [credentialMode, setCredentialMode] = useState<
    'TEMPORARY_PASSWORD' | 'PASSWORD_SETUP_LINK'
  >('TEMPORARY_PASSWORD');
  const [createErrors, setCreateErrors] = useState<Record<string, string>>({});

  const membersQuery = useQuery({
    queryKey: [
      'admin',
      'members',
      { page: pageParam, search: searchParam, status: statusParam, role: roleParam },
    ],
    queryFn: () =>
      adminMembersApi.list({
        page: pageParam,
        pageSize: 15,
        ...(searchParam ? { search: searchParam } : {}),
        ...(statusParam ? { status: statusParam } : {}),
        ...(roleParam ? { role: roleParam } : {}),
      }),
  });

  const invalidateMembers = async () => {
    await queryClient.invalidateQueries({ queryKey: ['admin', 'members'] });
  };

  const approveMutation = useMutation({
    mutationFn: (id: string) => adminMembersApi.approve(id),
    onSuccess: async (res) => {
      setActionBanner({ type: 'success', message: `${res.member.name} approved and activated.` });
      await invalidateMembers();
    },
    onError: (err) => {
      setActionBanner({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Approval failed.',
      });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      adminMembersApi.reject(id, reason),
    onSuccess: async (res) => {
      setRejectTargetId(null);
      setRejectReason('');
      setActionBanner({ type: 'success', message: `${res.member.name} registration rejected.` });
      await invalidateMembers();
    },
    onError: (err) => {
      setActionBanner({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Rejection failed.',
      });
    },
  });

  const createMutation = useMutation({
    mutationFn: adminMembersApi.create,
    onSuccess: async (res) => {
      setCreatedNotice(res);
      setShowCreateForm(false);
      setNewName('');
      setNewEmail('');
      setNewDepartment('');
      setNewBio('');
      setNewSkills('');
      setNewInterests('');
      setCreateErrors({});
      await invalidateMembers();
    },
    onError: (err) => {
      setActionBanner({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Failed to create member.',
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

  function handleCreateSubmit(event: FormEvent) {
    event.preventDefault();
    setCreateErrors({});
    setActionBanner(null);

    const parsed = adminCreateMemberSchema.safeParse({
      name: newName,
      email: newEmail,
      department: newDepartment,
      yearOfStudy: Number(newYear),
      role: newRole,
      bio: newBio,
      skills: parseCommaTags(newSkills),
      interests: parseCommaTags(newInterests),
      activateImmediately,
      credentialMode,
    });

    if (!parsed.success) {
      const nextErr: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? '');
        if (key && !nextErr[key]) nextErr[key] = issue.message;
      }
      setCreateErrors(nextErr);
      return;
    }

    createMutation.mutate(parsed.data);
  }

  const data = membersQuery.data;
  const counts = data?.counts;
  const pendingMembers = (data?.items ?? []).filter((m) => m.status === 'PENDING_APPROVAL');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Member Management</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Approve registrations, create accounts, manage statuses, and assign administrator roles.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowCreateForm((prev) => !prev);
            setCreatedNotice(null);
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
        >
          <Plus className="h-4 w-4" />
          {showCreateForm ? 'Close Create Form' : 'Create Member'}
        </button>
      </div>

      {actionBanner ? (
        <AlertBanner variant={actionBanner.type}>{actionBanner.message}</AlertBanner>
      ) : null}

      {createdNotice ? (
        <AlertBanner variant="success" title={`Account created for ${createdNotice.member.name}`}>
          <p>
            Email: <strong>{createdNotice.member.email}</strong> • Status:{' '}
            <strong>{createdNotice.member.status}</strong> • Role:{' '}
            <strong>{createdNotice.member.role}</strong>
          </p>
          {createdNotice.temporaryPassword ? (
            <p className="mt-2 rounded bg-emerald-50 px-3 py-2 font-mono text-xs text-emerald-800 dark:bg-slate-950/70 dark:text-emerald-200">
              One-time temporary password (copy now, shown once):{' '}
              <strong>{createdNotice.temporaryPassword}</strong>
            </p>
          ) : null}
          {createdNotice.emailDelivery ? (
            <p className="mt-1 text-xs">
              Setup link delivery: {createdNotice.emailDelivery.mode} (
              {createdNotice.emailDelivery.delivered
                ? 'sent'
                : 'not delivered — SMTP not configured'}
              )
            </p>
          ) : null}
        </AlertBanner>
      ) : null}

      {showCreateForm ? (
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-700 dark:bg-slate-900/80 dark:shadow-none">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Create Member Account
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Admin-created accounts enforce mandatory password update on first sign-in.
          </p>

          <form onSubmit={handleCreateSubmit} className="mt-5 space-y-4" noValidate>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <FormField id="create-name" label="Full name" error={createErrors.name} required>
                <input
                  id="create-name"
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className={INPUT_CLASS}
                />
              </FormField>

              <FormField id="create-email" label="Email" error={createErrors.email} required>
                <input
                  id="create-email"
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className={INPUT_CLASS}
                />
              </FormField>

              <FormField
                id="create-dept"
                label="Department"
                error={createErrors.department}
                required
              >
                <input
                  id="create-dept"
                  type="text"
                  value={newDepartment}
                  onChange={(e) => setNewDepartment(e.target.value)}
                  className={INPUT_CLASS}
                />
              </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <FormField id="create-year" label="Year of study" error={createErrors.yearOfStudy}>
                <select
                  id="create-year"
                  value={newYear}
                  onChange={(e) => setNewYear(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {YEAR_OF_STUDY_OPTIONS.map((yr) => (
                    <option key={yr} value={yr}>
                      {formatYearLabel(yr)}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField id="create-role" label="Initial role" error={createErrors.role}>
                <select
                  id="create-role"
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as AuthRole)}
                  className={INPUT_CLASS}
                >
                  {AUTH_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField id="create-cred" label="Credential setup">
                <select
                  id="create-cred"
                  value={credentialMode}
                  onChange={(e) =>
                    setCredentialMode(
                      e.target.value as 'TEMPORARY_PASSWORD' | 'PASSWORD_SETUP_LINK',
                    )
                  }
                  className={INPUT_CLASS}
                >
                  <option value="TEMPORARY_PASSWORD">Generate Temporary Password</option>
                  <option value="PASSWORD_SETUP_LINK">Generate Password Setup Link</option>
                </select>
              </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="create-skills" label="Skills (comma-separated)">
                <input
                  id="create-skills"
                  type="text"
                  value={newSkills}
                  onChange={(e) => setNewSkills(e.target.value)}
                  className={INPUT_CLASS}
                />
              </FormField>

              <FormField id="create-interests" label="Interests (comma-separated)">
                <input
                  id="create-interests"
                  type="text"
                  value={newInterests}
                  onChange={(e) => setNewInterests(e.target.value)}
                  className={INPUT_CLASS}
                />
              </FormField>
            </div>

            <FormField id="create-bio" label="Bio">
              <input
                id="create-bio"
                type="text"
                value={newBio}
                onChange={(e) => setNewBio(e.target.value)}
                className={INPUT_CLASS}
              />
            </FormField>

            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={activateImmediately}
                onChange={(e) => setActivateImmediately(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 bg-white accent-slate-900 text-slate-700 dark:border-slate-600 dark:bg-slate-900"
              />
              Activate account immediately (uncheck to leave as Pending Approval)
            </label>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createMutation.isPending}
                className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
              >
                {createMutation.isPending ? 'Creating...' : 'Create Account'}
              </button>
            </div>
          </form>
        </section>
      ) : null}

      {counts && counts.PENDING_APPROVAL > 0 && statusParam !== 'PENDING_APPROVAL' ? (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-300 bg-amber-50 px-5 py-3.5 dark:border-amber-500/30 dark:bg-amber-500/10">
          <div className="flex items-center gap-2.5 text-sm text-amber-800 dark:text-amber-200">
            <Clock className="h-4 w-4 shrink-0" />
            <span>
              <strong>{counts.PENDING_APPROVAL}</strong> registration(s) awaiting admin approval.
            </span>
          </div>
          <button
            type="button"
            onClick={() => updateFilters({ status: 'PENDING_APPROVAL' })}
            className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-500/20 dark:text-amber-100 dark:hover:bg-amber-500/30"
          >
            Review Pending Queue
          </button>
        </section>
      ) : null}

      {statusParam === 'PENDING_APPROVAL' && pendingMembers.length > 0 ? (
        <section className="space-y-3 rounded-xl border border-amber-300 bg-white p-5 shadow-xs dark:border-amber-500/30 dark:bg-slate-900/70 dark:shadow-none">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
            Pending Approval Queue
          </h2>
          <div className="space-y-3">
            {pendingMembers.map((member) => (
              <div
                key={member.id}
                className="surface-subtle flex flex-wrap items-center justify-between gap-4 p-4"
              >
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">{member.name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {member.email} •{' '}
                    {member.profile
                      ? `${member.profile.department} (${formatYearLabel(member.profile.yearOfStudy)})`
                      : 'No profile details'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => approveMutation.mutate(member.id)}
                    disabled={approveMutation.isPending}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => setRejectTargetId(member.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25"
                  >
                    <X className="h-3.5 w-3.5" />
                    Reject
                  </button>
                  <Link
                    to={`/admin/members/${member.id}`}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    Inspect
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {rejectTargetId ? (
        <section className="space-y-3 rounded-xl border border-rose-200 bg-rose-50 p-4 dark:border-rose-500/30 dark:bg-slate-900">
          <p className="text-sm font-semibold text-rose-800 dark:text-rose-200">
            Reject Pending Registration
          </p>
          <input
            type="text"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Optional rejection reason..."
            className={INPUT_CLASS}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setRejectTargetId(null);
                setRejectReason('');
              }}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() =>
                rejectMutation.mutate({
                  id: rejectTargetId,
                  reason: rejectReason.trim() || undefined,
                })
              }
              disabled={rejectMutation.isPending}
              className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
            >
              Confirm Reject
            </button>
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
            {ACCOUNT_STATUSES.map((st) => (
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
                {st.replace('_', ' ')} ({counts?.[st] ?? 0})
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
                placeholder="Search name or email..."
                aria-label="Search members by name or email"
                className="rounded-lg border border-slate-300 bg-white py-1.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-slate-300"
              />
            </div>

            <select
              aria-label="Filter by role"
              value={roleParam ?? ''}
              onChange={(e) => updateFilters({ role: e.target.value || null })}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="">All roles</option>
              {AUTH_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>

            <button
              type="submit"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Filter
            </button>
          </form>
        </div>

        {membersQuery.isLoading ? (
          <p className="py-8 text-center text-sm text-slate-600 dark:text-slate-400">
            Loading members...
          </p>
        ) : membersQuery.error ? (
          <AlertBanner variant="error">
            {membersQuery.error instanceof Error
              ? membersQuery.error.message
              : 'Unable to load members.'}
          </AlertBanner>
        ) : !data || data.items.length === 0 ? (
          <div className="surface-subtle py-10 text-center text-sm text-slate-600 dark:text-slate-400">
            No member accounts match the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <tr>
                  <th className="py-3 pr-4">Member</th>
                  <th className="py-3 pr-4">Department &amp; Year</th>
                  <th className="py-3 pr-4">Role</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                {data.items.map((member) => (
                  <tr key={member.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                    <td className="py-3 pr-4">
                      <p className="font-medium text-slate-900 dark:text-white">{member.name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{member.email}</p>
                    </td>
                    <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">
                      {member.profile
                        ? `${member.profile.department} • ${formatYearLabel(member.profile.yearOfStudy)}`
                        : '—'}
                    </td>
                    <td className="py-3 pr-4">
                      <RoleBadge role={member.role} />
                    </td>
                    <td className="py-3 pr-4">
                      <AccountStatusBadge status={member.status} />
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        {member.status === 'PENDING_APPROVAL' ? (
                          <button
                            type="button"
                            onClick={() => approveMutation.mutate(member.id)}
                            className="rounded bg-emerald-600/90 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-500"
                          >
                            Approve
                          </button>
                        ) : null}
                        <Link
                          to={`/admin/members/${member.id}`}
                          className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                        >
                          Details
                        </Link>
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
    </div>
  );
}
