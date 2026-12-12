import { createTeamSchema } from '@bit-event-hub/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Users } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertBanner } from '../../components/AlertBanner';
import { FormField, INPUT_CLASS } from '../../components/FormField';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { ApiClientError } from '../../services/apiClient';
import { webEnv } from '../../services/env';
import { publicEventsApi } from '../../services/eventsApi';
import { teamsApi } from '../../services/phase5Api';
import { parseCommaTags } from '../../utils/formHelpers';

export function CreateTeamPage() {
  useDocumentTitle(`Create Team — ${webEnv.appName}`);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const preselectedEventId = searchParams.get('eventId') ?? '';

  const eventsQuery = useQuery({
    queryKey: ['events', 'create-team-options'],
    queryFn: () => publicEventsApi.list({ page: 1, pageSize: 100 }),
  });

  const eligibleEvents = useMemo(
    () => (eventsQuery.data?.items ?? []).filter((e) => e.participationType !== 'INDIVIDUAL'),
    [eventsQuery.data],
  );

  const [eventId, setEventId] = useState(preselectedEventId);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [skillsInput, setSkillsInput] = useState('');
  const [maxMembers, setMaxMembers] = useState('4');
  const [collaborationNote, setCollaborationNote] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);

  const effectiveEventId = eventId || eligibleEvents[0]?.id || '';
  const selectedEvent = eligibleEvents.find((e) => e.id === effectiveEventId);

  const createMutation = useMutation({
    mutationFn: teamsApi.create,
    onSuccess: async (res) => {
      await queryClient.invalidateQueries({ queryKey: ['member', 'teams'] });
      navigate(`/teams/${res.team.id}`, { replace: true });
    },
    onError: (err) => {
      if (err instanceof ApiClientError) {
        setServerError(err.message);
        if (err.details) {
          const next: Record<string, string> = {};
          for (const d of err.details) {
            if (d.field) next[d.field] = d.message;
          }
          setFieldErrors(next);
        }
      } else {
        setServerError('Unable to create team.');
      }
    },
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setServerError(null);
    setFieldErrors({});

    const parsed = createTeamSchema.safeParse({
      eventId: effectiveEventId,
      name,
      description,
      requiredSkills: parseCommaTags(skillsInput),
      maxMembers: Number(maxMembers),
      collaborationNote: collaborationNote || null,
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

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link
          to="/teams/discover"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Team Discovery
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">Create a Team</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Form a team for a published team-based event. Note: creating a team here does not
          automatically register you on the external event portal.
        </p>
      </div>

      {serverError ? <AlertBanner variant="error">{serverError}</AlertBanner> : null}

      {eventsQuery.isLoading ? (
        <div className="h-48 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-900/60" />
      ) : eligibleEvents.length === 0 ? (
        <AlertBanner variant="info" title="No Team Events Available">
          There are currently no published team-based events open for team creation.
        </AlertBanner>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="surface-card space-y-5 p-6">
          <FormField
            id="team-event"
            label="Published Team Event"
            required
            error={fieldErrors.eventId}
          >
            <select
              id="team-event"
              value={effectiveEventId}
              onChange={(e) => setEventId(e.target.value)}
              className={INPUT_CLASS}
            >
              {eligibleEvents.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title} ({ev.participationType})
                </option>
              ))}
            </select>
          </FormField>

          {selectedEvent ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Event team size rules:{' '}
              {selectedEvent.minimumTeamSize || selectedEvent.maximumTeamSize
                ? `${selectedEvent.minimumTeamSize ?? 2} to ${selectedEvent.maximumTeamSize ?? 'unlimited'} members`
                : 'No explicit min/max team bounds specified (2–20 members).'}
            </p>
          ) : null}

          <FormField id="team-name" label="Team Name" required error={fieldErrors.name}>
            <input
              id="team-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Binary Builders"
              className={INPUT_CLASS}
            />
          </FormField>

          <FormField
            id="team-desc"
            label="Short Team Description"
            required
            error={fieldErrors.description}
          >
            <textarea
              id="team-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe your idea, track interest, and what kind of teammates you are looking for..."
              className={INPUT_CLASS}
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              id="team-skills"
              label="Required Skills / Technologies (comma-separated)"
              error={fieldErrors.requiredSkills}
            >
              <input
                id="team-skills"
                type="text"
                value={skillsInput}
                onChange={(e) => setSkillsInput(e.target.value)}
                placeholder="React, Python, UI/UX"
                className={INPUT_CLASS}
              />
            </FormField>

            <FormField
              id="team-capacity"
              label="Total Team Capacity (including you)"
              required
              error={fieldErrors.maxMembers}
            >
              <input
                id="team-capacity"
                type="number"
                min={selectedEvent?.minimumTeamSize ?? 2}
                max={selectedEvent?.maximumTeamSize ?? 20}
                value={maxMembers}
                onChange={(e) => setMaxMembers(e.target.value)}
                className={INPUT_CLASS}
              />
            </FormField>
          </div>

          <FormField
            id="team-collab"
            label="Private Collaboration / Contact Message (visible only to accepted members)"
            error={fieldErrors.collaborationNote}
          >
            <textarea
              id="team-collab"
              rows={2}
              value={collaborationNote}
              onChange={(e) => setCollaborationNote(e.target.value)}
              placeholder="Discord invite, WhatsApp group note, or meeting schedule (hidden from non-members)..."
              className={INPUT_CLASS}
            />
          </FormField>

          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <Link
              to="/teams/discover"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
            >
              <Users className="h-4 w-4" />
              {createMutation.isPending ? 'Creating...' : 'Create Team'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
