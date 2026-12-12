import {
  YEAR_OF_STUDY_OPTIONS,
  adminUpdateMemberSchema,
  type AdminUpdateMemberInput,
  type AuthRole,
  type AuthUserDto,
} from '@bit-event-hub/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertBanner } from '../../components/AlertBanner';
import { FormField, INPUT_CLASS } from '../../components/FormField';
import { AccountStatusBadge, RoleBadge } from '../../components/StatusBadges';
import { useAuth } from '../../features/auth/useAuth';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { ApiClientError } from '../../services/apiClient';
import { adminMembersApi } from '../../services/authApi';
import { webEnv } from '../../services/env';
import { formatYearLabel, parseCommaTags } from '../../utils/formHelpers';

function MemberEditForm({
  member,
  isSaving,
  onSave,
}: {
  member: AuthUserDto;
  isSaving: boolean;
  onSave: (payload: AdminUpdateMemberInput) => void;
}) {
  const [name, setName] = useState(member.name);
  const [department, setDepartment] = useState(member.profile?.department ?? '');
  const [yearOfStudy, setYearOfStudy] = useState(String(member.profile?.yearOfStudy ?? 1));
  const [bio, setBio] = useState(member.profile?.bio ?? '');
  const [skillsInput, setSkillsInput] = useState((member.profile?.skills ?? []).join(', '));
  const [interestsInput, setInterestsInput] = useState(
    (member.profile?.interests ?? []).join(', '),
  );
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  function handleSaveDetails(event: FormEvent) {
    event.preventDefault();
    setFormErrors({});

    const parsed = adminUpdateMemberSchema.safeParse({
      name,
      department,
      yearOfStudy: Number(yearOfStudy),
      bio: bio.trim(),
      skills: parseCommaTags(skillsInput),
      interests: parseCommaTags(interestsInput),
    });

    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? '');
        if (key && !errs[key]) errs[key] = issue.message;
      }
      setFormErrors(errs);
      return;
    }

    onSave(parsed.data);
  }

  return (
    <form onSubmit={handleSaveDetails} className="mt-4 space-y-4" noValidate>
      <FormField id="detail-name" label="Full name" error={formErrors.name} required>
        <input
          id="detail-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={INPUT_CLASS}
        />
      </FormField>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="detail-dept" label="Department" error={formErrors.department} required>
          <input
            id="detail-dept"
            type="text"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className={INPUT_CLASS}
          />
        </FormField>

        <FormField id="detail-year" label="Year of study" error={formErrors.yearOfStudy}>
          <select
            id="detail-year"
            value={yearOfStudy}
            onChange={(e) => setYearOfStudy(e.target.value)}
            className={INPUT_CLASS}
          >
            {YEAR_OF_STUDY_OPTIONS.map((yr) => (
              <option key={yr} value={yr}>
                {formatYearLabel(yr)}
              </option>
            ))}
          </select>
        </FormField>
      </div>

      <FormField id="detail-bio" label="Bio" error={formErrors.bio}>
        <textarea
          id="detail-bio"
          rows={3}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          className={INPUT_CLASS}
        />
      </FormField>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="detail-skills" label="Skills (comma-separated)">
          <input
            id="detail-skills"
            type="text"
            value={skillsInput}
            onChange={(e) => setSkillsInput(e.target.value)}
            className={INPUT_CLASS}
          />
        </FormField>
        <FormField id="detail-interests" label="Interests (comma-separated)">
          <input
            id="detail-interests"
            type="text"
            value={interestsInput}
            onChange={(e) => setInterestsInput(e.target.value)}
            className={INPUT_CLASS}
          />
        </FormField>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={isSaving}
          className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
        >
          {isSaving ? 'Saving...' : 'Save Changes'}
        </button>
      </div>
    </form>
  );
}

export function AdminMemberDetailPage() {
  const { id = '' } = useParams();
  const { user: currentAdmin } = useAuth();
  const queryClient = useQueryClient();

  const detailQuery = useQuery({
    queryKey: ['admin', 'members', 'detail', id],
    queryFn: () => adminMembersApi.detail(id),
    enabled: Boolean(id),
  });

  const member = detailQuery.data?.member;
  useDocumentTitle(member ? `${member.name} — Member Detail` : `Member Detail — ${webEnv.appName}`);

  const [reasonInput, setReasonInput] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['admin', 'members'] });
  };

  const updateMutation = useMutation({
    mutationFn: (payload: AdminUpdateMemberInput) => adminMembersApi.update(id, payload),
    onSuccess: async (res) => {
      setFeedback({ type: 'success', message: res.message });
      await refresh();
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Update failed.',
      });
    },
  });

  const lifecycleMutation = useMutation({
    mutationFn: async (action: 'approve' | 'reject' | 'suspend' | 'reactivate') => {
      const reason = reasonInput.trim() || undefined;
      switch (action) {
        case 'approve':
          return adminMembersApi.approve(id);
        case 'reject':
          return adminMembersApi.reject(id, reason);
        case 'suspend':
          return adminMembersApi.suspend(id, reason);
        case 'reactivate':
          return adminMembersApi.reactivate(id);
      }
    },
    onSuccess: async (res) => {
      setReasonInput('');
      setFeedback({ type: 'success', message: res.message });
      await refresh();
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Status action failed.',
      });
    },
  });

  const roleMutation = useMutation({
    mutationFn: (role: AuthRole) => adminMembersApi.updateRole(id, role),
    onSuccess: async (res) => {
      setFeedback({ type: 'success', message: res.message });
      await refresh();
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Role update failed.',
      });
    },
  });

  if (detailQuery.isLoading) {
    return (
      <p className="py-10 text-center text-sm text-slate-600 dark:text-slate-400">
        Loading member record...
      </p>
    );
  }

  if (detailQuery.error || !member) {
    return (
      <div className="space-y-4">
        <Link
          to="/admin/members"
          className="inline-flex items-center gap-1 text-sm text-slate-700 dark:text-slate-300"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Members
        </Link>
        <AlertBanner variant="error">
          {detailQuery.error instanceof Error ? detailQuery.error.message : 'Member not found.'}
        </AlertBanner>
      </div>
    );
  }

  const isSelf = currentAdmin?.id === member.id;
  const auditLogs = detailQuery.data?.auditLogs ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to="/admin/members"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Member Directory
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{member.name}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">{member.email}</p>
        </div>

        <div className="flex items-center gap-2">
          <RoleBadge role={member.role} />
          <AccountStatusBadge status={member.status} />
        </div>
      </div>

      {feedback ? <AlertBanner variant={feedback.type}>{feedback.message}</AlertBanner> : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="surface-card p-6 lg:col-span-2">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Edit Member Information
          </h2>
          <MemberEditForm
            key={`${member.id}-${member.updatedAt}`}
            member={member}
            isSaving={updateMutation.isPending}
            onSave={(payload) => {
              setFeedback(null);
              updateMutation.mutate(payload);
            }}
          />
        </section>

        <aside className="space-y-4">
          <section className="surface-card space-y-4 p-6">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Account Governance
            </h2>

            <div className="space-y-2">
              <label
                htmlFor="governance-reason"
                className="block text-xs text-slate-600 dark:text-slate-400"
              >
                Optional reason (for reject / suspend)
              </label>
              <input
                id="governance-reason"
                type="text"
                value={reasonInput}
                onChange={(e) => setReasonInput(e.target.value)}
                placeholder="Reason for status decision..."
                className={INPUT_CLASS}
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {(member.status === 'PENDING_APPROVAL' || member.status === 'REJECTED') && (
                <button
                  type="button"
                  onClick={() => lifecycleMutation.mutate('approve')}
                  disabled={lifecycleMutation.isPending}
                  className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  Approve &amp; Activate
                </button>
              )}

              {member.status === 'PENDING_APPROVAL' && (
                <button
                  type="button"
                  onClick={() => lifecycleMutation.mutate('reject')}
                  disabled={lifecycleMutation.isPending}
                  className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25"
                >
                  Reject Registration
                </button>
              )}

              {member.status === 'ACTIVE' && !isSelf && (
                <button
                  type="button"
                  onClick={() => lifecycleMutation.mutate('suspend')}
                  disabled={lifecycleMutation.isPending}
                  className="rounded-lg border border-orange-500/40 bg-orange-500/15 px-3 py-1.5 text-xs font-semibold text-orange-200 hover:bg-orange-500/25"
                >
                  Suspend Account
                </button>
              )}

              {member.status === 'SUSPENDED' && (
                <button
                  type="button"
                  onClick={() => lifecycleMutation.mutate('reactivate')}
                  disabled={lifecycleMutation.isPending}
                  className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  Reactivate Account
                </button>
              )}
            </div>

            <div className="space-y-2 border-t border-slate-200 pt-4 dark:border-slate-800">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Role Assignment
              </p>
              {isSelf ? (
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  You cannot modify your own role or suspend yourself.
                </p>
              ) : member.status !== 'ACTIVE' ? (
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Only ACTIVE accounts can have their role modified.
                </p>
              ) : member.role === 'MEMBER' ? (
                <button
                  type="button"
                  onClick={() => roleMutation.mutate('ADMIN')}
                  disabled={roleMutation.isPending}
                  className="rounded-lg border border-slate-300 bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-200/80 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  Promote to ADMIN
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => roleMutation.mutate('MEMBER')}
                  disabled={roleMutation.isPending}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Revoke ADMIN Role (Set MEMBER)
                </button>
              )}
            </div>
          </section>

          <section className="surface-card p-6">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Audit Trail</h2>
            {auditLogs.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                No audit records recorded yet.
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5 text-xs">
                {auditLogs.map((log) => (
                  <li key={log.id} className="surface-subtle p-2.5">
                    <p className="font-semibold text-slate-800 dark:text-slate-200">{log.action}</p>
                    <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                      By: {log.actorName ?? 'System'} • {new Date(log.createdAt).toLocaleString()}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
