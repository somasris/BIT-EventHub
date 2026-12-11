import { useApiHealth } from '../features/health/useApiHealth';
import { webEnv } from '../services/env';

export function ApiStatusCard() {
  const { data, error, isLoading, isFetching, refetch } = useApiHealth();

  return (
    <section
      aria-labelledby="api-status-heading"
      className="rounded-xl border border-slate-800 bg-slate-900/70 p-6 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 id="api-status-heading" className="text-lg font-semibold text-white">
            API Connectivity Check
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Target endpoint: <code className="text-slate-200">{webEnv.apiBaseUrl}/health</code>
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className="rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-sm font-medium text-slate-100 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isFetching ? 'Checking...' : 'Re-check Connection'}
        </button>
      </div>

      <div className="mt-5 rounded-lg border border-slate-800 bg-slate-950/70 p-4">
        {isLoading ? (
          <p className="text-sm text-slate-300">Connecting to backend API...</p>
        ) : error ? (
          <div className="space-y-1">
            <p className="text-sm font-medium text-rose-400">API Unreachable</p>
            <p className="text-xs text-slate-400">
              {error instanceof Error ? error.message : 'Unable to reach backend API.'}
            </p>
          </div>
        ) : data ? (
          <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-xs uppercase tracking-wider text-slate-400">API Status</dt>
              <dd className="mt-1 font-medium text-emerald-400">{data.status.toUpperCase()}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-slate-400">Environment</dt>
              <dd className="mt-1 font-medium text-slate-200">{data.environment}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-slate-400">Database</dt>
              <dd className="mt-1 font-medium text-slate-200">{data.database.status}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-slate-400">Service Version</dt>
              <dd className="mt-1 font-medium text-slate-200">{data.version}</dd>
            </div>
          </dl>
        ) : null}
      </div>
    </section>
  );
}
