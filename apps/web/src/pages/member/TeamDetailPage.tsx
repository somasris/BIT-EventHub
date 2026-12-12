import { updateTeamSchema, type TeamDto } from '@bit-event-hub/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CheckCircle2,
  Crown,
  Lock,
  LogOut,
  MailPlus,
  Save,
  Trash2,
  UserMinus,
  XCircle,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertBanner } from '../../components/AlertBanner';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { JoinRequestStatusBadge, TeamStatusBadge } from '../../components/EventBadges';
import { FormField, INPUT_CLASS } from '../../components/FormField';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { ApiClientError } from '../../services/apiClient';
import { webEnv } from '../../services/env';
import { teamsApi } from '../../services/phase5Api';
import { formatDateTimeDisplay } from '../../utils/dateHelpers';
import { formatYearLabel, parseCommaTags } from '../../utils/formHelpers';

function TeamManagementPanel({
  team,
  onSuccess,
  onError,
}: {
  team: TeamDto;
  onSuccess: (msg: string) => Promise<void>;
  onError: (msg: string) => void;
}) {
  const navigate = useNavigate();
  const [name, setName] = useState(team.name);
  const [description, setDescription] = useState(team.description);
  const [skillsInput, setSkillsInput] = useState(team.requiredSkills.join(', '));
  const [maxMembers, setMaxMembers] = useState(String(team.maxMembers));
  const [collaborationNote, setCollaborationNote] = useState(team.collaborationNote ?? '');
  const [status, setStatus] = useState<'OPEN' | 'CLOSED'>(
    team.status === 'CLOSED' ? 'CLOSED' : 'OPEN',
  );
  const [inviteEmail, setInviteEmail] = useState('');
  const [rejectTargetId, setRejectTargetId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [confirmDisband, setConfirmDisband] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<{ userId: string; name: string } | null>(null);
  const [transferTarget, setTransferTarget] = useState<{ userId: string; name: string } | null>(
    null,
  );

  const requestsQuery = useQuery({
    queryKey: ['member', 'teams', team.id, 'join-requests'],
    queryFn: () => teamsApi.listJoinRequests(team.id),
  });

  const updateMutation = useMutation({
    mutationFn: (payload: Parameters<typeof teamsApi.update>[1]) =>
      teamsApi.update(team.id, payload),
    onSuccess: (res) => onSuccess(res.message),
    onError: (err) => onError(err instanceof ApiClientError ? err.message : 'Update failed.'),
  });

  const approveMutation = useMutation({
    mutationFn: (requestId: string) => teamsApi.approveJoinRequest(team.id, requestId),
    onSuccess: (res) => onSuccess(res.message),
    onError: (err) => onError(err instanceof ApiClientError ? err.message : 'Approval failed.'),
  });

  const rejectMutation = useMutation({
    mutationFn: ({ requestId, reason }: { requestId: string; reason: string }) =>
      teamsApi.rejectJoinRequest(team.id, requestId, { reason: reason.trim() || null }),
    onSuccess: async (res) => {
      setRejectTargetId(null);
      setRejectReason('');
      await onSuccess(res.message);
    },
    onError: (err) => onError(err instanceof ApiClientError ? err.message : 'Rejection failed.'),
  });

  const removeMemberMutation = useMutation({
    mutationFn: (memberUserId: string) => teamsApi.removeMember(team.id, memberUserId),
    onSuccess: async (res) => {
      setRemoveTarget(null);
      await onSuccess(res.message);
    },
    onError: (err) => {
      setRemoveTarget(null);
      onError(err instanceof ApiClientError ? err.message : 'Failed to remove member.');
    },
  });

  const transferMutation = useMutation({
    mutationFn: (newLeaderUserId: string) =>
      teamsApi.transferLeadership(team.id, { newLeaderUserId }),
    onSuccess: async (res) => {
      setTransferTarget(null);
      await onSuccess(res.message);
    },
    onError: (err) => {
      setTransferTarget(null);
      onError(err instanceof ApiClientError ? err.message : 'Failed to transfer leadership.');
    },
  });

  const disbandMutation = useMutation({
    mutationFn: () => teamsApi.disband(team.id),
    onSuccess: () => {
      setConfirmDisband(false);
      navigate('/teams', { replace: true });
    },
    onError: (err) => {
      setConfirmDisband(false);
      onError(err instanceof ApiClientError ? err.message : 'Failed to disband team.');
    },
  });

  const inviteMutation = useMutation({
    mutationFn: (email: string) => teamsApi.invite(team.id, { email }),
    onSuccess: async (res) => {
      setInviteEmail('');
      await onSuccess(res.message);
    },
    onError: (err) => onError(err instanceof ApiClientError ? err.message : 'Invitation failed.'),
  });

  function handleSaveTeam(e: FormEvent) {
    e.preventDefault();
    const parsed = updateTeamSchema.safeParse({
      name,
      description,
      requiredSkills: parseCommaTags(skillsInput),
      maxMembers: Number(maxMembers),
      collaborationNote: collaborationNote || null,
      status,
    });
    if (!parsed.success) {
      onError(parsed.error.issues[0]?.message ?? 'Invalid team settings.');
      return;
    }
    updateMutation.mutate(parsed.data);
  }

  const requests = requestsQuery.data?.items ?? [];
  const pendingRequests = requests.filter((r) => r.status === 'PENDING');
  const otherMembers = (team.members ?? []).filter((m) => m.userId !== team.leaderId);

  return (
    <div className="space-y-6">
      {/* Incoming Join Requests */}
      <section className="surface-card space-y-4 p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Incoming Join Requests ({pendingRequests.length} pending)
          </h2>
        </div>

        {requestsQuery.isLoading ? (
          <div className="h-20 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
        ) : requests.length === 0 ? (
          <p className="text-sm text-slate-600 dark:text-slate-400">
            No join requests received yet.
          </p>
        ) : (
          <div className="space-y-3">
            {requests.map((req) => (
              <div key={req.id} className="surface-subtle space-y-2 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {req.applicant.name}
                      </p>
                      <JoinRequestStatusBadge status={req.status} />
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {req.applicant.department ?? 'Department N/A'}
                      {req.applicant.yearOfStudy
                        ? ` • ${formatYearLabel(req.applicant.yearOfStudy)}`
                        : ''}
                      {req.applicant.skills.length > 0
                        ? ` • Skills: ${req.applicant.skills.join(', ')}`
                        : ''}
                    </p>
                    {req.message ? (
                      <p className="mt-1.5 text-sm text-slate-700 dark:text-slate-300">
                        “{req.message}”
                      </p>
                    ) : null}
                  </div>

                  {req.status === 'PENDING' ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={approveMutation.isPending}
                        onClick={() => approveMutation.mutate(req.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => setRejectTargetId(req.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </div>
                  ) : null}
                </div>

                {rejectTargetId === req.id ? (
                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-2 dark:border-slate-800">
                    <input
                      type="text"
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Optional note for applicant..."
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setRejectTargetId(null);
                        setRejectReason('');
                      }}
                      className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={rejectMutation.isPending}
                      onClick={() =>
                        rejectMutation.mutate({ requestId: req.id, reason: rejectReason })
                      }
                      className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-semibold text-white hover:bg-rose-500"
                    >
                      Confirm Reject
                    </button>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Leader Member Controls */}
      {otherMembers.length > 0 ? (
        <section className="surface-card space-y-3 p-6">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Manage Teammates
          </h2>
          <div className="space-y-2">
            {otherMembers.map((m) => (
              <div
                key={m.id}
                className="surface-subtle flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm"
              >
                <div>
                  <span className="font-medium text-slate-900 dark:text-white">{m.name}</span>
                  <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">
                    {m.department ?? ''}{' '}
                    {m.yearOfStudy ? `• ${formatYearLabel(m.yearOfStudy)}` : ''}
                  </span>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setTransferTarget({ userId: m.userId, name: m.name })}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs text-amber-800 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200 dark:hover:bg-amber-500/20"
                  >
                    <Crown className="h-3.5 w-3.5" />
                    Make Leader
                  </button>
                  <button
                    type="button"
                    onClick={() => setRemoveTarget({ userId: m.userId, name: m.name })}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1 text-xs text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200 dark:hover:bg-rose-500/20"
                  >
                    <UserMinus className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Invite & Edit Team */}
      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={handleSaveTeam} className="surface-card space-y-4 p-6">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Edit Team &amp; Recruitment
          </h2>

          <FormField id="edit-team-name" label="Team Name" required>
            <input
              id="edit-team-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={INPUT_CLASS}
            />
          </FormField>

          <FormField id="edit-team-desc" label="Description" required>
            <textarea
              id="edit-team-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={INPUT_CLASS}
            />
          </FormField>

          <div className="grid gap-3 sm:grid-cols-2">
            <FormField id="edit-team-max" label="Max Members">
              <input
                id="edit-team-max"
                type="number"
                min={team.currentMemberCount}
                max={team.event.maximumTeamSize ?? 20}
                value={maxMembers}
                onChange={(e) => setMaxMembers(e.target.value)}
                className={INPUT_CLASS}
              />
            </FormField>
            <FormField id="edit-team-status" label="Recruitment Status">
              <select
                id="edit-team-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as 'OPEN' | 'CLOSED')}
                className={INPUT_CLASS}
              >
                <option value="OPEN">OPEN</option>
                <option value="CLOSED">CLOSED</option>
              </select>
            </FormField>
          </div>

          <FormField id="edit-team-skills" label="Required Skills">
            <input
              id="edit-team-skills"
              type="text"
              value={skillsInput}
              onChange={(e) => setSkillsInput(e.target.value)}
              className={INPUT_CLASS}
            />
          </FormField>

          <FormField id="edit-team-collab" label="Private Collaboration Message">
            <textarea
              id="edit-team-collab"
              rows={2}
              value={collaborationNote}
              onChange={(e) => setCollaborationNote(e.target.value)}
              className={INPUT_CLASS}
            />
          </FormField>

          <button
            type="submit"
            disabled={updateMutation.isPending}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            <Save className="h-3.5 w-3.5" />
            {updateMutation.isPending ? 'Saving...' : 'Save Team Changes'}
          </button>
        </form>

        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (inviteEmail.trim()) inviteMutation.mutate(inviteEmail.trim());
            }}
            className="surface-card space-y-3 p-6"
          >
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
              <MailPlus className="h-4 w-4 text-slate-700 dark:text-slate-300" />
              Invite a BIT Member
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Send an in-app team invitation notification by institutional email.
            </p>
            <div className="flex gap-2">
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="teammate@bit.edu"
                className={INPUT_CLASS}
              />
              <button
                type="submit"
                disabled={inviteMutation.isPending}
                className="shrink-0 rounded-lg bg-slate-950 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
              >
                Invite
              </button>
            </div>
          </form>

          <section className="space-y-3 rounded-xl border border-rose-200 bg-rose-50 p-6 dark:border-rose-500/30 dark:bg-rose-950/15">
            <h2 className="text-base font-semibold text-rose-800 dark:text-rose-200">
              Danger Zone
            </h2>
            <p className="text-xs text-rose-700 dark:text-slate-300">
              Disbanding permanently closes this team and notifies current members.
            </p>
            <button
              type="button"
              onClick={() => setConfirmDisband(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/50 bg-rose-600/80 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Disband Team
            </button>
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDisband}
        title="Disband Team?"
        description={`Are you sure you want to disband "${team.name}"? All pending join requests will be closed.`}
        confirmLabel="Disband Team"
        variant="danger"
        isPending={disbandMutation.isPending}
        onCancel={() => setConfirmDisband(false)}
        onConfirm={() => disbandMutation.mutate()}
      />

      <ConfirmDialog
        open={Boolean(removeTarget)}
        title="Remove Team Member?"
        description={`Remove ${removeTarget?.name ?? ''} from "${team.name}"?`}
        confirmLabel="Remove Member"
        variant="danger"
        isPending={removeMemberMutation.isPending}
        onCancel={() => setRemoveTarget(null)}
        onConfirm={() => {
          if (removeTarget) removeMemberMutation.mutate(removeTarget.userId);
        }}
      />

      <ConfirmDialog
        open={Boolean(transferTarget)}
        title="Transfer Team Leadership?"
        description={`Make ${transferTarget?.name ?? ''} the new leader of "${team.name}"? You will become a regular team member.`}
        confirmLabel="Transfer Leadership"
        isPending={transferMutation.isPending}
        onCancel={() => setTransferTarget(null)}
        onConfirm={() => {
          if (transferTarget) transferMutation.mutate(transferTarget.userId);
        }}
      />
    </div>
  );
}

export function TeamDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [banner, setBanner] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [joinMessage, setJoinMessage] = useState('');
  const [confirmLeave, setConfirmLeave] = useState(false);

  const detailQuery = useQuery({
    queryKey: ['member', 'teams', 'detail', id],
    queryFn: () => teamsApi.detail(id),
    enabled: Boolean(id),
  });

  const team = detailQuery.data?.team;
  useDocumentTitle(team ? `${team.name} — ${webEnv.appName}` : `Team Details — ${webEnv.appName}`);

  const refresh = async (msg: string) => {
    setBanner({ type: 'success', message: msg });
    await queryClient.invalidateQueries({ queryKey: ['member', 'teams'] });
  };

  const joinMutation = useMutation({
    mutationFn: () => teamsApi.submitJoinRequest(id, { message: joinMessage.trim() || null }),
    onSuccess: async (res) => {
      setJoinMessage('');
      await refresh(res.message);
    },
    onError: (err) => {
      setBanner({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to send join request.',
      });
    },
  });

  const leaveMutation = useMutation({
    mutationFn: () => teamsApi.leave(id),
    onSuccess: async () => {
      setConfirmLeave(false);
      await queryClient.invalidateQueries({ queryKey: ['member', 'teams'] });
      navigate('/teams', { replace: true });
    },
    onError: (err) => {
      setConfirmLeave(false);
      setBanner({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to leave team.',
      });
    },
  });

  if (detailQuery.isLoading) {
    return <div className="h-64 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-900/60" />;
  }

  if (detailQuery.error || !team) {
    return (
      <div className="space-y-4">
        <Link
          to="/teams/discover"
          className="inline-flex items-center gap-1.5 text-sm text-slate-700 dark:text-slate-300"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Team Discovery
        </Link>
        <AlertBanner variant="error">
          {detailQuery.error instanceof Error ? detailQuery.error.message : 'Team not found.'}
        </AlertBanner>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/teams/discover"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Team Discovery
        </Link>

        {team.isMember && !team.isLeader ? (
          <button
            type="button"
            onClick={() => setConfirmLeave(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-200 dark:hover:bg-rose-500/20"
          >
            <LogOut className="h-3.5 w-3.5" />
            Leave Team
          </button>
        ) : null}
      </div>

      {banner ? <AlertBanner variant={banner.type}>{banner.message}</AlertBanner> : null}

      {/* Header */}
      <section className="surface-card space-y-4 p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{team.name}</h1>
              <TeamStatusBadge status={team.status} />
            </div>
            <p className="mt-1 text-sm text-slate-700 dark:text-slate-200">
              Event:{' '}
              <Link to={`/events/${team.event.slug}`} className="hover:underline">
                {team.event.title}
              </Link>
            </p>
          </div>
          <div className="text-right text-xs text-slate-600 dark:text-slate-300">
            <p className="font-semibold text-slate-900 dark:text-white">
              {team.currentMemberCount} / {team.maxMembers} Members
            </p>
            <p className="text-emerald-700 dark:text-emerald-300">
              {team.availablePositions} open positions
            </p>
          </div>
        </div>

        <p className="text-sm text-slate-600 dark:text-slate-300">{team.description}</p>

        {team.requiredSkills.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {team.requiredSkills.map((sk) => (
              <span
                key={sk}
                className="rounded-md border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {sk}
              </span>
            ))}
          </div>
        ) : null}

        {team.isMember && team.collaborationNote ? (
          <div className="rounded-xl border border-slate-300 bg-slate-100 p-4 text-sm dark:border-slate-700 dark:bg-slate-800/80">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-800 dark:text-slate-200">
              <Lock className="h-3.5 w-3.5" />
              Team Collaboration Note (Members Only)
            </p>
            <p className="mt-1 text-slate-700 dark:text-slate-200">{team.collaborationNote}</p>
          </div>
        ) : null}
      </section>

      {/* Roster */}
      <section className="surface-card space-y-3 p-6">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Team Roster</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {(team.members ?? []).map((m) => (
            <div key={m.id} className="surface-subtle flex items-center justify-between p-3.5">
              <div>
                <p className="font-medium text-slate-900 dark:text-white">{m.name}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {m.department ?? 'Department N/A'}
                  {m.yearOfStudy ? ` • ${formatYearLabel(m.yearOfStudy)}` : ''}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-500">
                  Joined {formatDateTimeDisplay(m.joinedAt)}
                </p>
              </div>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                  m.role === 'LEADER'
                    ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300'
                    : 'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {m.role}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Non-member Join Request box */}
      {!team.isMember ? (
        <section className="surface-card space-y-3 p-6">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Interested in Joining?
          </h2>
          {team.myJoinRequestStatus === 'PENDING' ? (
            <AlertBanner variant="info">
              Your join request is currently <strong>PENDING</strong> review by the team leader.
            </AlertBanner>
          ) : team.status !== 'OPEN' || team.availablePositions <= 0 ? (
            <p className="text-sm text-slate-600 dark:text-slate-400">
              This team is not currently accepting new join requests.
            </p>
          ) : (
            <div className="space-y-3">
              <FormField id="detail-join-msg" label="Introduction Message (optional)">
                <textarea
                  id="detail-join-msg"
                  rows={2}
                  value={joinMessage}
                  onChange={(e) => setJoinMessage(e.target.value)}
                  placeholder="Tell the team leader about your skills and how you can contribute..."
                  className={INPUT_CLASS}
                />
              </FormField>
              <button
                type="button"
                disabled={joinMutation.isPending}
                onClick={() => joinMutation.mutate()}
                className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
              >
                {joinMutation.isPending ? 'Sending...' : 'Request to Join Team'}
              </button>
            </div>
          )}
        </section>
      ) : null}

      {/* Leader Controls */}
      {team.isLeader ? (
        <TeamManagementPanel
          key={team.id + team.updatedAt}
          team={team}
          onSuccess={refresh}
          onError={(msg) => setBanner({ type: 'error', message: msg })}
        />
      ) : null}

      <ConfirmDialog
        open={confirmLeave}
        title="Leave Team?"
        description={`Are you sure you want to leave "${team.name}"?`}
        confirmLabel="Leave Team"
        variant="danger"
        isPending={leaveMutation.isPending}
        onCancel={() => setConfirmLeave(false)}
        onConfirm={() => leaveMutation.mutate()}
      />
    </div>
  );
}
