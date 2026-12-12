import {
  PARTICIPATION_STATUSES,
  createParticipationSchema,
  updateParticipationSchema,
  type ParticipationStatus,
} from '@bit-event-hub/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Save } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AlertBanner } from '../../components/AlertBanner';
import { FormField, INPUT_CLASS } from '../../components/FormField';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { ApiClientError } from '../../services/apiClient';
import { webEnv } from '../../services/env';
import { publicEventsApi } from '../../services/eventsApi';
import { participationApi, teamsApi } from '../../services/phase5Api';
import { fromDatetimeLocalValue, toDatetimeLocalValue } from '../../utils/dateHelpers';

export function ParticipationFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const preselectedEventId = searchParams.get('eventId') ?? '';

  useDocumentTitle(
    isEdit ? `Edit Participation — ${webEnv.appName}` : `Add Participation — ${webEnv.appName}`,
  );

  const detailQuery = useQuery({
    queryKey: ['member', 'participation', 'detail', id],
    queryFn: () => participationApi.detail(id!),
    enabled: isEdit,
  });

  const eventsQuery = useQuery({
    queryKey: ['events', 'participation-options'],
    queryFn: () => publicEventsApi.list({ page: 1, pageSize: 100 }),
    enabled: !isEdit,
  });

  const myTeamsQuery = useQuery({
    queryKey: ['member', 'teams', 'mine'],
    queryFn: () => teamsApi.myTeams(),
  });

  if (isEdit && detailQuery.isLoading) {
    return <div className="h-64 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-900/60" />;
  }

  if (isEdit && (detailQuery.error || !detailQuery.data?.participation)) {
    return (
      <div className="space-y-4">
        <Link to="/participation" className="text-sm text-slate-700 dark:text-slate-300">
          ← Back to My Participation
        </Link>
        <AlertBanner variant="error">Participation record not found.</AlertBanner>
      </div>
    );
  }

  const existing = detailQuery.data?.participation;
  const eventOptions = eventsQuery.data?.items ?? [];
  const defaultEventId = existing?.eventId ?? (preselectedEventId || eventOptions[0]?.id || '');

  return (
    <ParticipationFormInner
      key={existing ? `${existing.id}-${existing.updatedAt}` : `new-${defaultEventId}`}
      isEdit={isEdit}
      recordId={id}
      existing={existing}
      defaultEventId={defaultEventId}
      events={eventOptions}
      teams={myTeamsQuery.data?.items ?? []}
      onSaved={async () => {
        await queryClient.invalidateQueries({ queryKey: ['member', 'participation'] });
        await queryClient.invalidateQueries({ queryKey: ['member', 'dashboard'] });
        navigate('/participation', { replace: true });
      }}
    />
  );
}

function ParticipationFormInner({
  isEdit,
  recordId,
  existing,
  defaultEventId,
  events,
  teams,
  onSaved,
}: {
  isEdit: boolean;
  recordId?: string;
  existing?: NonNullable<Awaited<ReturnType<typeof participationApi.detail>>['participation']>;
  defaultEventId: string;
  events: Awaited<ReturnType<typeof publicEventsApi.list>>['items'];
  teams: Awaited<ReturnType<typeof teamsApi.myTeams>>['items'];
  onSaved: () => Promise<void>;
}) {
  const [eventId, setEventId] = useState(defaultEventId);
  const [participationType, setParticipationType] = useState<'INDIVIDUAL' | 'TEAM'>(
    existing?.participationType === 'TEAM' ? 'TEAM' : 'INDIVIDUAL',
  );
  const [teamId, setTeamId] = useState(existing?.teamId ?? '');
  const [status, setStatus] = useState<ParticipationStatus>(existing?.status ?? 'INTERESTED');
  const [registeredAt, setRegisteredAt] = useState(toDatetimeLocalValue(existing?.registeredAt));
  const [participatedAt, setParticipatedAt] = useState(
    toDatetimeLocalValue(existing?.participatedAt),
  );
  const [outcome, setOutcome] = useState(existing?.outcome ?? '');
  const [proofReference, setProofReference] = useState(existing?.proofReference ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);

  const matchingTeams = teams.filter((t) => !eventId || t.eventId === eventId);

  const createMutation = useMutation({
    mutationFn: participationApi.create,
    onSuccess: onSaved,
    onError: (err) => {
      setServerError(err instanceof ApiClientError ? err.message : 'Unable to save record.');
    },
  });

  const updateMutation = useMutation({
    mutationFn: (payload: Parameters<typeof participationApi.update>[1]) =>
      participationApi.update(recordId!, payload),
    onSuccess: onSaved,
    onError: (err) => {
      setServerError(err instanceof ApiClientError ? err.message : 'Unable to update record.');
    },
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setServerError(null);
    setFieldErrors({});

    const basePayload = {
      participationType,
      teamId: participationType === 'TEAM' ? teamId || null : null,
      status,
      registeredAt: fromDatetimeLocalValue(registeredAt),
      participatedAt: fromDatetimeLocalValue(participatedAt),
      outcome: outcome || null,
      notes: notes || null,
      proofReference: proofReference || null,
    };

    if (isEdit) {
      const parsed = updateParticipationSchema.safeParse(basePayload);
      if (!parsed.success) {
        const next: Record<string, string> = {};
        for (const issue of parsed.error.issues) {
          const key = issue.path[0]?.toString();
          if (key && !next[key]) next[key] = issue.message;
        }
        setFieldErrors(next);
        setServerError('Please review the highlighted fields.');
        return;
      }
      updateMutation.mutate(parsed.data);
      return;
    }

    const parsed = createParticipationSchema.safeParse({
      eventId,
      ...basePayload,
    });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0]?.toString();
        if (key && !next[key]) next[key] = issue.message;
      }
      setFieldErrors(next);
      setServerError('Please review the highlighted fields.');
      return;
    }
    createMutation.mutate(parsed.data);
  }

  const busy = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link
          to="/participation"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to My Participation
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
          {isEdit
            ? `Edit Participation: ${existing?.eventTitle ?? ''}`
            : 'Add Participation Record'}
        </h1>
      </div>

      {serverError ? <AlertBanner variant="error">{serverError}</AlertBanner> : null}

      <form onSubmit={handleSubmit} noValidate className="surface-card space-y-5 p-6">
        {!isEdit ? (
          <FormField id="part-event" label="Published Event" required error={fieldErrors.eventId}>
            <select
              id="part-event"
              value={eventId}
              onChange={(e) => {
                setEventId(e.target.value);
                setTeamId('');
              }}
              className={INPUT_CLASS}
            >
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title}
                </option>
              ))}
            </select>
          </FormField>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id="part-type"
            label="Participation Type"
            error={fieldErrors.participationType}
          >
            <select
              id="part-type"
              value={participationType}
              onChange={(e) => setParticipationType(e.target.value as 'INDIVIDUAL' | 'TEAM')}
              className={INPUT_CLASS}
            >
              <option value="INDIVIDUAL">INDIVIDUAL</option>
              <option value="TEAM">TEAM</option>
            </select>
          </FormField>

          <FormField id="part-status" label="Status" error={fieldErrors.status}>
            <select
              id="part-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ParticipationStatus)}
              className={INPUT_CLASS}
            >
              {PARTICIPATION_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </FormField>
        </div>

        {participationType === 'TEAM' ? (
          <FormField id="part-team" label="Associated Team (optional)" error={fieldErrors.teamId}>
            <select
              id="part-team"
              value={teamId}
              onChange={(e) => setTeamId(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="">No team selected</option>
              {matchingTeams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </FormField>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="part-reg-date" label="Registration Date">
            <input
              id="part-reg-date"
              type="datetime-local"
              value={registeredAt}
              onChange={(e) => setRegisteredAt(e.target.value)}
              className={INPUT_CLASS}
            />
          </FormField>

          <FormField id="part-date" label="Participation Date">
            <input
              id="part-date"
              type="datetime-local"
              value={participatedAt}
              onChange={(e) => setParticipatedAt(e.target.value)}
              className={INPUT_CLASS}
            />
          </FormField>
        </div>

        <FormField
          id="part-outcome"
          label="Outcome or Achievement (optional)"
          error={fieldErrors.outcome}
        >
          <input
            id="part-outcome"
            type="text"
            value={outcome}
            onChange={(e) => setOutcome(e.target.value)}
            placeholder="e.g., Winner, Finalist, Completed 24h Sprint"
            className={INPUT_CLASS}
          />
        </FormField>

        <FormField
          id="part-proof"
          label="Supporting Proof or Certificate Reference (optional)"
          error={fieldErrors.proofReference}
        >
          <input
            id="part-proof"
            type="text"
            value={proofReference}
            onChange={(e) => setProofReference(e.target.value)}
            placeholder="Certificate URL or reference ID"
            className={INPUT_CLASS}
          />
        </FormField>

        <FormField
          id="part-notes"
          label="Private Personal Notes (never exposed to other members)"
          error={fieldErrors.notes}
        >
          <textarea
            id="part-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Personal takeaways, teammates, or preparation notes..."
            className={INPUT_CLASS}
          />
        </FormField>

        <div className="flex justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
          <Link
            to="/participation"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            <Save className="h-4 w-4" />
            {busy ? 'Saving...' : isEdit ? 'Save Changes' : 'Save Participation'}
          </button>
        </div>
      </form>
    </div>
  );
}
