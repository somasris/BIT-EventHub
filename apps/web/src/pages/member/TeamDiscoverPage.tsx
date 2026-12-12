import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertBanner } from '../../components/AlertBanner';
import { TeamStatusBadge } from '../../components/EventBadges';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { ApiClientError } from '../../services/apiClient';
import { webEnv } from '../../services/env';
import { publicEventsApi } from '../../services/eventsApi';
import { teamsApi } from '../../services/phase5Api';
import { formatYearLabel } from '../../utils/formHelpers';

export function TeamDiscoverPage() {
  useDocumentTitle(`Discover Teams — ${webEnv.appName}`);
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const eventId = searchParams.get('eventId') ?? '';
  const skill = searchParams.get('skill') ?? '';
  const status = (searchParams.get('status') as 'OPEN' | 'CLOSED' | null) ?? '';
  const hasOpenPositions = searchParams.get('hasOpenPositions') === 'true';
  const search = searchParams.get('search') ?? '';
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  const [searchInput, setSearchInput] = useState(search);
  const [skillInput, setSkillInput] = useState(skill);
  const [requestTeamId, setRequestTeamId] = useState<string | null>(null);
  const [requestMessage, setRequestMessage] = useState('');
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const eventsQuery = useQuery({
    queryKey: ['events', 'team-eligible'],
    queryFn: () => publicEventsApi.list({ page: 1, pageSize: 100 }),
  });

  const teamsQuery = useQuery({
    queryKey: [
      'member',
      'teams',
      'discover',
      { eventId, skill, status, hasOpenPositions, search, page },
    ],
    queryFn: () =>
      teamsApi.discover({
        page,
        pageSize: 12,
        ...(eventId ? { eventId } : {}),
        ...(skill ? { skill } : {}),
        ...(status ? { status } : {}),
        ...(hasOpenPositions ? { hasOpenPositions: true } : {}),
        ...(search ? { search } : {}),
      }),
  });

  const joinMutation = useMutation({
    mutationFn: ({ teamId, message }: { teamId: string; message: string }) =>
      teamsApi.submitJoinRequest(teamId, { message: message.trim() || null }),
    onSuccess: async (res) => {
      setRequestTeamId(null);
      setRequestMessage('');
      setBanner({ type: 'success', message: res.message });
      await queryClient.invalidateQueries({ queryKey: ['member', 'teams'] });
    },
    onError: (err) => {
      setBanner({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to send join request.',
      });
    },
  });

  function updateParams(updates: Record<string, string | null>) {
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

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    updateParams({
      search: searchInput.trim() || null,
      skill: skillInput.trim() || null,
    });
  }

  const teamEligibleEvents = (eventsQuery.data?.items ?? []).filter(
    (ev) => ev.participationType !== 'INDIVIDUAL',
  );
  const data = teamsQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Team Formation
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">Discover Teams</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Find teammates for published hackathons, ideathons, and team competitions.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            to="/teams"
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            My Teams
          </Link>
          <Link
            to="/teams/requests"
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Join Requests
          </Link>
          <Link
            to="/teams/new"
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            <Plus className="h-4 w-4" />
            Create Team
          </Link>
        </div>
      </div>

      {banner ? <AlertBanner variant={banner.type}>{banner.message}</AlertBanner> : null}

      {/* Filters */}
      <section className="surface-card space-y-4 p-5">
        <form onSubmit={handleSearchSubmit} className="grid gap-3 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400 dark:text-slate-500" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search teams or events..."
              aria-label="Search teams"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={skillInput}
              onChange={(e) => setSkillInput(e.target.value)}
              placeholder="Required skill (e.g. React)"
              aria-label="Filter by required skill"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
            <button
              type="submit"
              className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
            >
              Filter
            </button>
          </div>
        </form>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label
              htmlFor="team-filter-event"
              className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Event
            </label>
            <select
              id="team-filter-event"
              value={eventId}
              onChange={(e) => updateParams({ eventId: e.target.value || null })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="">All team events</option>
              {teamEligibleEvents.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="team-filter-status"
              className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Team Status
            </label>
            <select
              id="team-filter-status"
              value={status}
              onChange={(e) => updateParams({ status: e.target.value || null })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="">All active teams</option>
              <option value="OPEN">OPEN (Recruiting)</option>
              <option value="CLOSED">CLOSED</option>
            </select>
          </div>

          <div className="flex items-end pb-2">
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={hasOpenPositions}
                onChange={(e) =>
                  updateParams({ hasOpenPositions: e.target.checked ? 'true' : null })
                }
                className="rounded border-slate-300 bg-white accent-slate-900 text-slate-700 dark:border-slate-600 dark:bg-slate-950"
              />
              Only teams with open positions
            </label>
          </div>
        </div>
      </section>

      {/* Results */}
      {teamsQuery.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="h-48 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-900/60" />
          <div className="h-48 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-900/60" />
        </div>
      ) : teamsQuery.error ? (
        <AlertBanner variant="error">
          {teamsQuery.error instanceof Error ? teamsQuery.error.message : 'Unable to load teams.'}
        </AlertBanner>
      ) : !data || data.items.length === 0 ? (
        <div className="surface-card p-10 text-center">
          <Users className="mx-auto h-8 w-8 text-slate-400 dark:text-slate-500" />
          <p className="mt-3 text-base font-medium text-slate-900 dark:text-white">
            No matching teams found
          </p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Adjust your filters or start a new team for a published team event.
          </p>
          <Link
            to="/teams/new"
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            <Plus className="h-4 w-4" />
            Create Team
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.items.map((team) => {
            const pct = Math.min(
              100,
              Math.round((team.currentMemberCount / team.maxMembers) * 100),
            );
            const canRequest =
              !team.isMember &&
              team.status === 'OPEN' &&
              team.availablePositions > 0 &&
              team.myJoinRequestStatus !== 'PENDING';

            return (
              <article key={team.id} className="surface-card flex flex-col justify-between p-5">
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                        <Link
                          to={`/teams/${team.id}`}
                          className="hover:text-slate-600 dark:hover:text-slate-300"
                        >
                          {team.name}
                        </Link>
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-200">
                        {team.event.title}
                      </p>
                    </div>
                    <TeamStatusBadge status={team.status} />
                  </div>

                  <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300 line-clamp-3">
                    {team.description}
                  </p>

                  {team.requiredSkills.length > 0 ? (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {team.requiredSkills.map((sk) => (
                        <span
                          key={sk}
                          className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          {sk}
                        </span>
                      ))}
                    </div>
                  ) : null}

                  <div className="mt-4 space-y-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <div className="flex items-center justify-between">
                      <span>
                        Members: {team.currentMemberCount} / {team.maxMembers}
                      </span>
                      <span className="font-medium text-emerald-700 dark:text-emerald-300">
                        {team.availablePositions} open{' '}
                        {team.availablePositions === 1 ? 'position' : 'positions'}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-slate-900 dark:bg-slate-200"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="pt-1">
                      Leader:{' '}
                      <span className="text-slate-800 dark:text-slate-200">{team.leader.name}</span>
                      {team.leader.department ? ` • ${team.leader.department}` : ''}
                      {team.leader.yearOfStudy
                        ? ` • ${formatYearLabel(team.leader.yearOfStudy)}`
                        : ''}
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                  {requestTeamId === team.id ? (
                    <div className="surface-subtle space-y-2 p-3">
                      <label
                        htmlFor={`join-msg-${team.id}`}
                        className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                      >
                        Introduction message (optional)
                      </label>
                      <textarea
                        id={`join-msg-${team.id}`}
                        rows={2}
                        value={requestMessage}
                        onChange={(e) => setRequestMessage(e.target.value)}
                        placeholder="Share your skills, role preference, or relevant experience..."
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setRequestTeamId(null);
                            setRequestMessage('');
                          }}
                          className="rounded-lg border border-slate-300 px-3 py-1 text-xs text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={joinMutation.isPending}
                          onClick={() =>
                            joinMutation.mutate({ teamId: team.id, message: requestMessage })
                          }
                          className="rounded-lg bg-slate-950 px-3 py-1 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
                        >
                          {joinMutation.isPending ? 'Sending...' : 'Send Request'}
                        </button>
                      </div>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link
                      to={`/teams/${team.id}`}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                    >
                      View Team Details
                    </Link>

                    {team.isMember ? (
                      <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                        {team.isLeader ? 'Team Leader' : 'Member'}
                      </span>
                    ) : team.myJoinRequestStatus === 'PENDING' ? (
                      <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
                        Request Pending
                      </span>
                    ) : canRequest ? (
                      <button
                        type="button"
                        onClick={() => setRequestTeamId(team.id)}
                        className="rounded-lg bg-slate-950 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
                      >
                        Request to Join
                      </button>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
