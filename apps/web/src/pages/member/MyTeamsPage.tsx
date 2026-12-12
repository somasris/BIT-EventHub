import { useQuery } from '@tanstack/react-query';
import { Compass, Plus, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AlertBanner } from '../../components/AlertBanner';
import { TeamStatusBadge } from '../../components/EventBadges';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { webEnv } from '../../services/env';
import { teamsApi } from '../../services/phase5Api';

export function MyTeamsPage() {
  useDocumentTitle(`My Teams — ${webEnv.appName}`);

  const myTeamsQuery = useQuery({
    queryKey: ['member', 'teams', 'mine'],
    queryFn: () => teamsApi.myTeams(),
  });

  const teams = myTeamsQuery.data?.items ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Team Formation
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">My Teams</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Teams you lead or participate in across published BIT Event Hub competitions.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            to="/teams/discover"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Compass className="h-4 w-4 text-slate-700 dark:text-slate-300" />
            Discover Teams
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

      {myTeamsQuery.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="h-40 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-900/60" />
          <div className="h-40 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-900/60" />
        </div>
      ) : myTeamsQuery.error ? (
        <AlertBanner variant="error">
          {myTeamsQuery.error instanceof Error
            ? myTeamsQuery.error.message
            : 'Unable to load your teams.'}
        </AlertBanner>
      ) : teams.length === 0 ? (
        <div className="surface-card p-10 text-center">
          <Users className="mx-auto h-8 w-8 text-slate-400 dark:text-slate-500" />
          <p className="mt-3 text-base font-medium text-slate-900 dark:text-white">
            You are not in any teams yet
          </p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Browse open teams or create your own team for an upcoming hackathon or competition.
          </p>
          <div className="mt-4 flex justify-center gap-3">
            <Link
              to="/teams/discover"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Discover Teams
            </Link>
            <Link
              to="/teams/new"
              className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
            >
              Create Team
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {teams.map((team) => (
            <article key={team.id} className="surface-card flex flex-col justify-between p-5">
              <div>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                      {team.name}
                    </h2>
                    <p className="text-xs text-slate-700 dark:text-slate-200">{team.event.title}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
                      {team.isLeader ? 'LEADER' : 'MEMBER'}
                    </span>
                    <TeamStatusBadge status={team.status} />
                  </div>
                </div>

                <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300 line-clamp-2">
                  {team.description}
                </p>
                <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                  Members: {team.currentMemberCount} / {team.maxMembers} • Open slots:{' '}
                  {team.availablePositions}
                </p>
              </div>

              <div className="mt-4 border-t border-slate-200 pt-3 text-right dark:border-slate-800">
                <Link
                  to={`/teams/${team.id}`}
                  className="inline-flex rounded-lg bg-slate-950 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
                >
                  {team.isLeader ? 'Manage Team' : 'View Team'}
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
