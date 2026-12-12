import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AlertBanner } from '../../components/AlertBanner';
import { JoinRequestStatusBadge } from '../../components/EventBadges';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { webEnv } from '../../services/env';
import { teamsApi } from '../../services/phase5Api';
import { formatDateTimeDisplay } from '../../utils/dateHelpers';

export function JoinRequestsPage() {
  useDocumentTitle(`My Join Requests — ${webEnv.appName}`);
  const queryClient = useQueryClient();

  const requestsQuery = useQuery({
    queryKey: ['member', 'teams', 'my-requests'],
    queryFn: () => teamsApi.myRequests(),
  });

  const myTeamsQuery = useQuery({
    queryKey: ['member', 'teams', 'mine'],
    queryFn: () => teamsApi.myTeams(),
  });

  const withdrawMutation = useMutation({
    mutationFn: ({ teamId, requestId }: { teamId: string; requestId: string }) =>
      teamsApi.withdrawJoinRequest(teamId, requestId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['member', 'teams'] });
    },
  });

  const requests = requestsQuery.data?.items ?? [];
  const ledTeams = (myTeamsQuery.data?.items ?? []).filter((t) => t.isLeader);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            to="/teams"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-400 hover:text-indigo-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to My Teams
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-white">Team Join Requests</h1>
          <p className="mt-1 text-sm text-slate-400">
            Track requests you sent to join teams, or jump to teams you lead to review incoming
            applicants.
          </p>
        </div>

        <Link
          to="/teams/discover"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
        >
          <Compass className="h-4 w-4 text-indigo-400" />
          Discover Teams
        </Link>
      </div>

      {ledTeams.length > 0 ? (
        <section className="rounded-2xl border border-indigo-500/30 bg-indigo-950/20 p-5 space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-indigo-200">
            Teams You Lead (Review Incoming Requests)
          </h2>
          <div className="flex flex-wrap gap-2">
            {ledTeams.map((team) => (
              <Link
                key={team.id}
                to={`/teams/${team.id}`}
                className="rounded-lg border border-indigo-500/40 bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:border-indigo-400"
              >
                {team.name} ({team.event.title}) →
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">My Outgoing Requests</h2>
        {requestsQuery.isLoading ? (
          <div className="h-32 animate-pulse rounded-2xl bg-slate-900/60" />
        ) : requestsQuery.error ? (
          <AlertBanner variant="error">
            {requestsQuery.error instanceof Error
              ? requestsQuery.error.message
              : 'Unable to load join requests.'}
          </AlertBanner>
        ) : requests.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-8 text-center text-sm text-slate-400">
            You have not submitted any team join requests yet.
          </div>
        ) : (
          <div className="space-y-3">
            {requests.map((req) => (
              <article
                key={req.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/teams/${req.teamId}`}
                      className="text-base font-semibold text-white hover:text-indigo-300"
                    >
                      {req.team?.name ?? 'Team'}
                    </Link>
                    <JoinRequestStatusBadge status={req.status} />
                  </div>
                  <p className="text-xs text-slate-400">
                    {req.team?.eventTitle ?? 'Event'} • Sent {formatDateTimeDisplay(req.createdAt)}
                  </p>
                  {req.message ? (
                    <p className="text-xs text-slate-300">Message: {req.message}</p>
                  ) : null}
                  {req.decisionNote ? (
                    <p className="text-xs text-rose-300">Decision note: {req.decisionNote}</p>
                  ) : null}
                </div>

                {req.status === 'PENDING' ? (
                  <button
                    type="button"
                    disabled={withdrawMutation.isPending}
                    onClick={() =>
                      withdrawMutation.mutate({ teamId: req.teamId, requestId: req.id })
                    }
                    className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-50"
                  >
                    Withdraw
                  </button>
                ) : null}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
